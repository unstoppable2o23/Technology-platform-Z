// ============================================================================
// PHASE 5 — Subscription notification event records
// PHASE 9 (WP-7) — honest EMAIL hooks at the single choke point
// ============================================================================
// Delivery posture (upgraded in Phase 9, honesty never relaxed):
//   1. recordSubscriptionNotification is the SINGLE choke point for payment
//      captured/failed/status-change notifications. It renders the branded
//      subject + text + html snapshot into a SubscriptionNotification row,
//      then attempts ONE real transactional email through
//      sendTransactionalEmail (PAYMENT_SUCCESSFUL → PAYMENT_RECEIPT, every
//      other type → SUBSCRIPTION_ALERT) and writes the HONEST outcome back
//      onto the row (SENT only when a provider really delivered).
//   2. No provider configured → the row stays NO_PROVIDER_CONFIGURED with the
//      documented reason; the commercial mutation that triggered the
//      notification is NEVER blocked by delivery failures (non-blocking).
//   3. Exactly one email attempt per recordSubscriptionNotification call — no
//      double-send by construction.
//
// Nothing in this file pretends an email was delivered.

import { db } from "@/lib/db"
import { getInstitutionBrand, type InstitutionBrand } from "@/lib/tenant/host"
import { sendTransactionalEmail } from "@/lib/crm/transactional"
import {
  DUNNING_REMINDER_GRACE_DAYS,
  SUBSCRIPTION_NOTIFICATION_TYPES,
  type SubscriptionNotificationType,
  isSubscriptionNotificationType,
  PAST_DUE_GRACE_DAYS,
} from "@/lib/billing/constants"

export type NotificationContext = {
  planCode?: string
  planName?: string
  periodEnd?: Date
  trial?: boolean
  amountMinor?: number
  reason?: string | null
  paymentRef?: string | null
  /** PHASE 9 (WP-5): grace day the dunning reminder is for (1..PAST_DUE_GRACE_DAYS-1). */
  graceDay?: number
}

type NotificationTemplate = {
  subject: (brand: InstitutionBrand, ctx: NotificationContext) => string
  body: (brand: InstitutionBrand, ctx: NotificationContext) => string
}

function fmtDate(d?: Date | null): string {
  if (!d) return "—"
  return new Date(d).toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "2-digit" })
}

function fmtAmount(amountMinor?: number, currency?: string): string {
  if (amountMinor === undefined) return "—"
  const cur = currency || "INR"
  return `${cur} ${(amountMinor / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
}

const TEMPLATES: Record<SubscriptionNotificationType, NotificationTemplate> = {
  TRIAL_STARTED: {
    subject: (b, c) => `Your ${b.displayName} trial is live`,
    body: (b, c) =>
      `Hello,\n\nYour ${c.planName ?? "EduCompass"} trial for ${b.displayName} has started and runs until ${fmtDate(c.periodEnd)}.\n\nAll modules included in the plan are available during the trial. If you need help, contact ${b.contactEmail ?? "the platform team"}.\n\n— The ${b.shortName} team`,
  },
  TRIAL_EXPIRY_APPROACHING: {
    subject: (b, c) => `Your ${b.shortName} trial ends ${fmtDate(c.periodEnd)}`,
    body: (b, c) =>
      `Hello,\n\nThis is a reminder that the ${c.planName ?? "EduCompass"} trial for ${b.displayName} ends on ${fmtDate(c.periodEnd)}.\n\nTo keep every module after the trial, arrange a subscription before the end date.\n\n— The ${b.shortName} team`,
  },
  SUBSCRIPTION_ACTIVATED: {
    subject: (b, c) => `${c.planName ?? "Your plan"} is now active for ${b.displayName}`,
    body: (b, c) =>
      `Hello,\n\nThe ${c.planName ?? "EduCompass"} subscription for ${b.displayName} is active. Current billing period ends ${fmtDate(c.periodEnd)}.\n\nThank you for building with EduCompass.\n\n— The ${b.shortName} team`,
  },
  PAYMENT_SUCCESSFUL: {
    subject: (b, c) => `Payment received — ${fmtAmount(c.amountMinor)} for ${b.displayName}`,
    body: (b, c) =>
      `Hello,\n\nWe received your payment of ${fmtAmount(c.amountMinor)} for the ${c.planName ?? "EduCompass"} subscription of ${b.displayName} (reference: ${c.paymentRef ?? "—"}).\n\nThe invoice is available in your billing dashboard.\n\n— The ${b.shortName} team`,
  },
  PAYMENT_FAILED: {
    subject: (b) => `Payment failed for ${b.displayName}`,
    body: (b, c) =>
      `Hello,\n\nA payment of ${fmtAmount(c.amountMinor)} for the ${c.planName ?? "EduCompass"} subscription of ${b.displayName} failed${c.reason ? ` (${c.reason})` : ""}.\n\nPlease review your payment method and retry from the billing dashboard, or contact ${b.contactEmail ?? "the platform team"}.\n\n— The ${b.shortName} team`,
  },
  DUNNING_REMINDER: {
    subject: (b, c) => `Payment reminder (grace day ${c.graceDay ?? "?"}) — ${b.displayName}`,
    body: (b, c) =>
      `Hello,\n\nA renewal payment for the ${c.planName ?? "EduCompass"} subscription of ${b.displayName} failed and the subscription is in its payment grace period. This is the payment reminder for grace day ${c.graceDay ?? "?"} of ${PAST_DUE_GRACE_DAYS}.\n\nPlease complete the payment from the billing dashboard before day ${PAST_DUE_GRACE_DAYS} to keep every module active — after the grace period the subscription expires.\n\nContact ${b.contactEmail ?? "the platform team"} if you need help.\n\n— The ${b.shortName} team`,
  },
  RENEWAL_APPROACHING: {
    subject: (b, c) => `Renewal coming up on ${fmtDate(c.periodEnd)} — ${b.shortName}`,
    body: (b, c) =>
      `Hello,\n\nThe ${c.planName ?? "EduCompass"} subscription for ${b.displayName} renews on ${fmtDate(c.periodEnd)} (${fmtAmount(c.amountMinor)}).\n\nNo action is needed if your payment method is up to date.\n\n— The ${b.shortName} team`,
  },
  SUBSCRIPTION_EXPIRED: {
    subject: (b) => `Your ${b.shortName} subscription has expired`,
    body: (b) =>
      `Hello,\n\nThe EduCompass subscription for ${b.displayName} has expired. Plan entitlements are no longer active — students keep access to their existing data, but subscription-gated modules are restricted until a new plan is assigned.\n\nContact the platform team to renew.\n\n— The ${b.shortName} team`,
  },
  SUBSCRIPTION_SUSPENDED: {
    subject: (b) => `Your ${b.shortName} subscription is suspended`,
    body: (b, c) =>
      `Hello,\n\nThe EduCompass subscription for ${b.displayName} has been suspended${c.reason ? `: ${c.reason}` : "."}\n\nContact the platform team to restore service.\n\n— The ${b.shortName} team`,
  },
  SUBSCRIPTION_CANCELLED: {
    subject: (b) => `Your ${b.shortName} subscription is cancelled`,
    body: (b, c) =>
      `Hello,\n\nThe EduCompass subscription for ${b.displayName} has been cancelled${c.reason ? `: ${c.reason}` : "."} Service continues until the end of the paid period; after that, subscription-gated modules are restricted.\n\n— The ${b.shortName} team`,
  },
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function renderHtml(brand: InstitutionBrand, subject: string, bodyText: string): string {
  // Branded HTML snapshot — same visual language as the Phase 4 email
  // renderer; every dynamic value is escaped (no template injection).
  const footer = brand.footerText || "Powered by EduCompass"
  return [
    `<!doctype html><html><body style="margin:0;padding:24px;background:#f4f6f5;font-family:Arial,Helvetica,sans-serif;">`,
    `<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e0e8e4;">`,
    `<div style="padding:20px 28px;background:${brand.theme.colors.primary};">`,
    brand.logos.main
      ? `<img src="${escapeHtml(brand.logos.main)}" alt="${escapeHtml(brand.displayName)}" style="max-height:44px;display:block;"/>`
      : `<span style="color:#ffffff;font-size:20px;font-weight:bold;">${escapeHtml(brand.displayName)}</span>`,
    `</div>`,
    `<div style="padding:28px;color:#1f2937;font-size:15px;line-height:1.65;">`,
    `<p style="margin:0 0 12px;font-weight:600;">${escapeHtml(subject)}</p>`,
    escapeHtml(bodyText).replace(/\n/g, "<br/>"),
    `</div>`,
    `<div style="padding:16px 28px;background:${brand.theme.colors.secondary};color:#5a6b63;font-size:12px;">`,
    escapeHtml(footer),
    brand.contactEmail
      ? `<br/>Contact: <a href="mailto:${escapeHtml(brand.contactEmail)}" style="color:${brand.theme.colors.primary};">${escapeHtml(brand.contactEmail)}</a>`
      : "",
    `</div>`,
    `</div></body></html>`,
  ].join("")
}

/**
 * Record a notification event for an institution. Renders the branded
 * snapshot NOW (so later branding changes never rewrite history), stores it,
 * then attempts exactly ONE real transactional email (Phase 9 WP-7) and
 * writes the honest delivery outcome onto the row. Never throws — delivery
 * problems must not block the commercial mutation that triggered this.
 */
export async function recordSubscriptionNotification(
  institutionId: string,
  subscriptionId: string | null,
  type: SubscriptionNotificationType | string,
  ctx: NotificationContext = {},
): Promise<void> {
  try {
    if (!isSubscriptionNotificationType(type)) {
      console.error(`[billing] refusing to record unknown notification type: ${type}`)
      return
    }
    const brand = await getInstitutionBrand(institutionId)
    const template = TEMPLATES[type]
    const subject = template.subject(brand, ctx)
    const text = template.body(brand, ctx)

    const profile = await db.billingProfile.findUnique({ where: { institutionId } })
    const recipient =
      profile?.billingEmail ||
      (await db.institution.findUnique({ where: { id: institutionId }, select: { email: true } }))?.email ||
      null

    const row = await db.subscriptionNotification.create({
      data: {
        institutionId,
        subscriptionId,
        type,
        subject,
        text,
        html: renderHtml(brand, subject, text),
        status: "PENDING",
        recipientEmail: recipient,
      },
    })

    // ---- Phase 9 (WP-7): ONE honest email attempt at the choke point -------
    const send = recipient
      ? await sendTransactionalEmail({
          institutionId,
          to: recipient,
          toLabel: `${brand.displayName} billing contact`,
          subject,
          body: text,
          templateKey: type === "PAYMENT_SUCCESSFUL" ? "PAYMENT_RECEIPT" : "SUBSCRIPTION_ALERT",
          audienceType: "STAFF",
        })
      : ({
          ok: false,
          status: "NO_PROVIDER_CONFIGURED",
          provider: null,
          recordId: null,
          note: "No billing recipient email on file — nothing was sent.",
        } as const)

    // Write the honest outcome onto the row. providerMessageId comes from the
    // underlying CommunicationRecord (the TransactionalSendResult type is
    // deliberately untouched — additive-read via recordId instead).
    let providerMessageId: string | null = null
    if (send.recordId) {
      const rec = await db.communicationRecord.findUnique({
        where: { id: send.recordId },
        select: { providerMessageId: true },
      })
      providerMessageId = rec?.providerMessageId ?? null
    }
    await db.subscriptionNotification.update({
      where: { id: row.id },
      data: {
        status: send.status,
        provider: send.provider,
        providerMessageId,
        failureReason: send.ok ? null : send.note,
        sentAt: send.ok ? new Date() : null,
      },
    })
  } catch (e) {
    // Notifications must never block the commercial mutation that triggers
    // them — same non-blocking posture as the audit log writers.
    console.error("[billing] failed to record subscription notification:", e)
  }
}

// ---- Delivery abstraction (future provider plugs in here) -------------------

export type DeliveryResult = {
  delivered: boolean
  reason?: string
}

/**
 * THE delivery seam, kept for Phase 5 callers. Since Phase 9 (WP-7) the REAL
 * send happens inside recordSubscriptionNotification via sendTransactionalEmail
 * (the single choke point), so records are created with their honest final
 * status. This stub stays an honest no-op — by design, so no code path can
 * claim a send that never happened.
 */
export async function deliverNotification(): Promise<DeliveryResult> {
  return {
    delivered: false,
    reason: "NO_PROVIDER_CONFIGURED",
  }
}

// ---- Scheduled reminder scan ------------------------------------------------

/**
 * Scan subscriptions and create the "approaching" notification records:
 *   - trials ending within RENEWAL_REMINDER_DAYS
 *   - active subscriptions renewing within RENEWAL_REMINDER_DAYS
 * Idempotent per subscription + day (a record with the same type for the
 * same subscription within the last 20h is skipped).
 * Returns what was created — for the Super Admin run endpoint / cron.
 */
export async function runRenewalReminderScan() {
  const now = new Date()
  const horizon = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

  const upcoming = await db.institutionSubscription.findMany({
    where: {
      status: { in: ["TRIALING", "ACTIVE"] },
      currentPeriodEnd: { gte: now, lte: horizon },
    },
  })

  let created = 0
  const details: Array<{ institutionId: string; type: string; periodEnd: Date }> = []
  for (const sub of upcoming) {
    const type: SubscriptionNotificationType =
      sub.status === "TRIALING" ? "TRIAL_EXPIRY_APPROACHING" : "RENEWAL_APPROACHING"
    // Idempotency: skip if a reminder of this type exists in the last 20h.
    const recent = await db.subscriptionNotification.findFirst({
      where: {
        subscriptionId: sub.id,
        type,
        createdAt: { gte: new Date(now.getTime() - 20 * 60 * 60 * 1000) },
      },
      select: { id: true },
    })
    if (recent) continue
    await recordSubscriptionNotification(sub.institutionId, sub.id, type, {
      planCode: sub.planCode,
      planName: sub.planName,
      periodEnd: sub.currentPeriodEnd,
      amountMinor: sub.baseAmountMinor,
    })
    created++
    details.push({ institutionId: sub.institutionId, type, periodEnd: sub.currentPeriodEnd })
  }

  return {
    scanned: upcoming.length,
    created,
    horizon,
    details,
    note:
      "Notification records carry the REAL email-delivery outcome (SENT only when a configured provider actually delivered; NO_PROVIDER_CONFIGURED when it did not).",
  }
}

// ---- PHASE 9 (WP-5): dunning payment reminders -------------------------------

/**
 * Dunning reminder scan: for every PAST_DUE subscription, record a payment
 * reminder notification at each grace threshold (days 1, 3, 6 of the
 * PAST_DUE_GRACE_DAYS window).
 *
 * Idempotency — one reminder per (subscription, dunning episode, threshold):
 * the episode starts when the subscription went past due (= its
 * currentPeriodEnd), and the reminder's rendered text embeds the deterministic
 * marker `grace day <N>`; a reminder is skipped when a DUNNING_REMINDER row
 * already exists for this subscription, created after the episode start,
 * whose text contains that marker. Re-running the scan the same day (or any
 * day) therefore never duplicates a reminder for the same threshold.
 *
 * Returns what was created — wire into the Super Admin run endpoint / cron
 * alongside runRenewalReminderScan.
 */
export async function runDunningReminderScan() {
  const now = new Date()
  const pastDue = await db.institutionSubscription.findMany({
    where: { status: "PAST_DUE" },
  })

  let created = 0
  const details: Array<{ institutionId: string; subscriptionId: string; graceDay: number }> = []
  for (const sub of pastDue) {
    const episodeStart = sub.currentPeriodEnd // the moment it went past due
    const daysPastDue = Math.floor((now.getTime() - episodeStart.getTime()) / (24 * 60 * 60 * 1000))
    if (daysPastDue < 0) continue
    for (const threshold of DUNNING_REMINDER_GRACE_DAYS) {
      if (daysPastDue < threshold) continue
      const marker = `grace day ${threshold}`
      const already = await db.subscriptionNotification.findFirst({
        where: {
          subscriptionId: sub.id,
          type: "DUNNING_REMINDER",
          createdAt: { gte: episodeStart },
          text: { contains: marker },
        },
        select: { id: true },
      })
      if (already) continue
      await recordSubscriptionNotification(sub.institutionId, sub.id, "DUNNING_REMINDER", {
        planCode: sub.planCode,
        planName: sub.planName,
        periodEnd: sub.currentPeriodEnd,
        amountMinor: sub.baseAmountMinor,
        graceDay: threshold,
      })
      created++
      details.push({ institutionId: sub.institutionId, subscriptionId: sub.id, graceDay: threshold })
    }
  }

  return {
    scanned: pastDue.length,
    created,
    thresholds: DUNNING_REMINDER_GRACE_DAYS,
    details,
    note:
      `One DUNNING_REMINDER per (subscription, episode, threshold) — the episode anchor is the ` +
      `subscription's currentPeriodEnd and the reminder text embeds the deterministic 'grace day N' marker. ` +
      `Delivery status on each row is the REAL email outcome (never faked).`,
  }
}

export { SUBSCRIPTION_NOTIFICATION_TYPES }
