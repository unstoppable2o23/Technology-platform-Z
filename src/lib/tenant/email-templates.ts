// ============================================================================
// Phase 4 — Institution email template system (configuration + preview)
// ============================================================================
// STATUS: template CONFIGURATION and PREVIEW only.
//
// EduCompass currently has NO transactional email provider integration
// (no SMTP / SES / Resend / Postmark credentials exist in the environment).
// Per the Phase 4 brief, this module therefore implements the template
// configuration and live-preview system and — critically — DOES NOT pretend
// to send emails. No send path exists anywhere in this file on purpose.
//
// Security model:
//   - Subjects/bodies are PLAIN TEXT with {{placeholder}} tokens only.
//     No HTML input is accepted at all — rendering into HTML escapes
//     everything, so template injection / XSS is structurally impossible.
//   - Only allowlisted placeholders are substituted; unknown tokens are
//     rejected on save.
//   - Per-institution overrides are stored as validated JSON in the
//     EXISTING InstitutionSetting KV store (key: emailTemplates). Missing
//     entries fall back to the EduCompass defaults below.
// ============================================================================

import { z } from "zod"
import { db } from "@/lib/db"
import { INSTITUTION_SETTING_KEYS } from "@/lib/tenant/constants"
import { getInstitutionBrand, type InstitutionBrand } from "@/lib/tenant/host"

export const EMAIL_TEMPLATE_KEYS = [
  "welcome",
  "account_activation",
  "password_recovery",
  "student_registration",
  "counselling_appointment",
  "assessment_reminder",
  "institution_announcement",
  "application_reminder",
] as const
export type EmailTemplateKey = (typeof EMAIL_TEMPLATE_KEYS)[number]

export function isEmailTemplateKey(v: unknown): v is EmailTemplateKey {
  return typeof v === "string" && (EMAIL_TEMPLATE_KEYS as readonly string[]).includes(v)
}

/** Placeholders every template may use. */
export const EMAIL_PLACEHOLDERS = [
  "studentName",
  "institutionName",
  "institutionShortName",
  "portalUrl",
  "supportEmail",
  "supportPhone",
  "counsellorName",
  "assessmentName",
  "appointmentDate",
  "deadline",
] as const
export type EmailPlaceholder = (typeof EMAIL_PLACEHOLDERS)[number]

export const EMAIL_PLACEHOLDER_DOCS: Record<EmailPlaceholder, string> = {
  studentName: "The student's full name",
  institutionName: "Institution display name (branding)",
  institutionShortName: "Institution short name (branding)",
  portalUrl: "Branded portal URL of the institution",
  supportEmail: "Institution contact email (branding)",
  supportPhone: "Institution contact phone (branding)",
  counsellorName: "The counsellor's name (appointment templates)",
  assessmentName: "The assessment's name (reminder templates)",
  appointmentDate: "The appointment date/time (appointment templates)",
  deadline: "A date/deadline (announcement & reminder templates)",
}

export type EmailTemplate = {
  key: EmailTemplateKey
  label: string
  description: string
  defaultSubject: string
  defaultBody: string
  availablePlaceholders: EmailPlaceholder[]
}

/** The platform default template catalogue. */
export const DEFAULT_EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    key: "welcome",
    label: "Welcome email",
    description: "Sent to a student when they join the institution portal.",
    defaultSubject: "Welcome to {{institutionName}}, {{studentName}}!",
    defaultBody:
      "Hi {{studentName}},\n\nWelcome to {{institutionName}}! Your guidance portal is ready.\n\nSign in at {{portalUrl}} to explore assessments, career guidance and your learning roadmap.\n\nIf you need help, contact us at {{supportEmail}}.\n\n— The {{institutionShortName}} team",
    availablePlaceholders: ["studentName", "institutionName", "institutionShortName", "portalUrl", "supportEmail"],
  },
  {
    key: "account_activation",
    label: "Account activation",
    description: "Sent when a new account needs activation confirmation.",
    defaultSubject: "Activate your {{institutionName}} account",
    defaultBody:
      "Hi {{studentName}},\n\nYour account for {{institutionName}} is almost ready. Activate it and set your password via the portal:\n\n{{portalUrl}}\n\nNeed help? {{supportEmail}}",
    availablePlaceholders: ["studentName", "institutionName", "portalUrl", "supportEmail"],
  },
  {
    key: "password_recovery",
    label: "Password recovery",
    description: "Sent when a user requests a password reset.",
    defaultSubject: "Reset your {{institutionShortName}} password",
    defaultBody:
      "Hi {{studentName}},\n\nWe received a request to reset your {{institutionShortName}} password. You can set a new one via the portal:\n\n{{portalUrl}}\n\nIf this wasn't you, please contact {{supportEmail}}.",
    availablePlaceholders: ["studentName", "institutionShortName", "portalUrl", "supportEmail"],
  },
  {
    key: "student_registration",
    label: "Student registration",
    description: "Confirms a student's registration with the institution.",
    defaultSubject: "You are registered with {{institutionName}}",
    defaultBody:
      "Hi {{studentName}},\n\nYour registration with {{institutionName}} is confirmed. Your counsellor {{counsellorName}} will reach out to schedule your first session.\n\nPortal: {{portalUrl}}",
    availablePlaceholders: ["studentName", "institutionName", "counsellorName", "portalUrl"],
  },
  {
    key: "counselling_appointment",
    label: "Counselling appointment",
    description: "Sent when a counselling session is booked.",
    defaultSubject: "Your counselling appointment — {{appointmentDate}}",
    defaultBody:
      "Hi {{studentName}},\n\nYour counselling appointment with {{counsellorName}} is confirmed for {{appointmentDate}}.\n\nJoin from the portal: {{portalUrl}}\n\nNeed to reschedule? Contact {{supportEmail}}.",
    availablePlaceholders: ["studentName", "counsellorName", "appointmentDate", "portalUrl", "supportEmail"],
  },
  {
    key: "assessment_reminder",
    label: "Assessment reminder",
    description: "Reminds a student to complete an assigned assessment.",
    defaultSubject: "Reminder: complete {{assessmentName}}",
    defaultBody:
      "Hi {{studentName}},\n\nThis is a reminder to complete your {{assessmentName}} assessment on the {{institutionShortName}} portal. Please finish it by {{deadline}}.\n\n{{portalUrl}}",
    availablePlaceholders: ["studentName", "assessmentName", "deadline", "institutionShortName", "portalUrl"],
  },
  {
    key: "institution_announcement",
    label: "Institution announcement",
    description: "General announcement to institution members.",
    defaultSubject: "Announcement from {{institutionName}}",
    defaultBody:
      "Hi {{studentName}},\n\n{{institutionName}} has an announcement for you. Please review it in the portal by {{deadline}}.\n\n{{portalUrl}}",
    availablePlaceholders: ["studentName", "institutionName", "deadline", "portalUrl"],
  },
  {
    key: "application_reminder",
    label: "Application reminder",
    description: "Reminds a student about an upcoming application deadline.",
    defaultSubject: "Application deadline approaching — {{deadline}}",
    defaultBody:
      "Hi {{studentName}},\n\nA reminder that your application deadline is {{deadline}}. Check your progress and documents on the portal.\n\n{{portalUrl}}\n\nQuestions? {{supportEmail}}",
    availablePlaceholders: ["studentName", "deadline", "portalUrl", "supportEmail"],
  },
]

// ---- Per-institution overrides -------------------------------------------------

const templateOverrideSchema = z.object({
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(8000),
  footerOverride: z
    .union([z.string().trim().max(300), z.literal(""), z.null()])
    .transform((v) => v || null),
  enabled: z.boolean().default(true),
})

export const emailTemplatesConfigSchema = z
  .object(
    Object.fromEntries(
      EMAIL_TEMPLATE_KEYS.map((k) => [k, templateOverrideSchema.optional()]),
    ) as Record<EmailTemplateKey, ReturnType<typeof templateOverrideSchema.optional>>,
  )
  .strict()

export type EmailTemplatesConfig = z.infer<typeof emailTemplatesConfigSchema>

/** Load an institution's effective templates (defaults + overrides, sanitized). */
export async function getEffectiveEmailTemplates(institutionId: string): Promise<
  Array<EmailTemplate & { override?: { subject: string; body: string; footerOverride: string | null; enabled: boolean } }>
> {
  const row = await db.institutionSetting.findUnique({
    where: { institutionId_key: { institutionId, key: INSTITUTION_SETTING_KEYS.EMAIL_TEMPLATES } },
  })
  let overrides: EmailTemplatesConfig = {}
  if (row) {
    try {
      const parsed = emailTemplatesConfigSchema.safeParse(JSON.parse(row.value))
      if (parsed.success) overrides = parsed.data
    } catch {
      overrides = {}
    }
  }
  return DEFAULT_EMAIL_TEMPLATES.map((t) => {
    const o = overrides[t.key]
    return o
      ? { ...t, override: { subject: o.subject, body: o.body, footerOverride: o.footerOverride, enabled: o.enabled } }
      : { ...t }
  })
}

/**
 * Reject unknown placeholders in a template body/subject (save-time check).
 * Returns the list of offending tokens (empty = valid).
 */
export function unknownPlaceholders(text: string, allowed: readonly string[]): string[] {
  const used = [...text.matchAll(/\{\{\s*([a-zA-Z]+)\s*\}\}/g)].map((m) => m[1])
  return [...new Set(used.filter((p) => !allowed.includes(p)))]
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export type RenderedEmail = { subject: string; text: string; html: string }

export type EffectiveEmailTemplate = EmailTemplate & {
  override?: { subject: string; body: string; footerOverride: string | null; enabled: boolean }
}

/**
 * Render a template to text + HTML for PREVIEW. Every value (including the
 * template text itself) is escaped — the output contains no unescaped input.
 */
export function renderEmailTemplate(
  template: EffectiveEmailTemplate,
  brand: InstitutionBrand,
  values: Partial<Record<EmailPlaceholder, string>> = {},
): RenderedEmail {
  const portalUrl = brand.websiteUrl || `https://${brand.code ? `${brand.code.toLowerCase()}.` : ""}educompass.com`
  const base: Record<EmailPlaceholder, string> = {
    studentName: values.studentName ?? "Priya Sharma",
    institutionName: brand.displayName,
    institutionShortName: brand.shortName,
    portalUrl,
    supportEmail: brand.contactEmail || "support@educompass.com",
    supportPhone: brand.contactPhone || "",
    counsellorName: values.counsellorName ?? "Dr. Meera Iyer",
    assessmentName: values.assessmentName ?? "Career Interest Assessment",
    appointmentDate: values.appointmentDate ?? "Monday, 5 Jan 2027 at 4:00 PM",
    deadline: values.deadline ?? "Friday, 9 Jan 2027",
  }
  const sub = (text: string) =>
    text.replace(/\{\{\s*([a-zA-Z]+)\s*\}\}/g, (m, k: string) =>
      k in base ? base[k as EmailPlaceholder] : m,
    )

  const footer = template.override?.footerOverride ?? (brand.footerText || "Powered by EduCompass")
  const subject = sub(template.override?.subject ?? template.defaultSubject)
  const body = sub(template.override?.body ?? template.defaultBody)
  const text = `${body}\n\n—\n${footer}`

  const htmlBody = escapeHtml(body)
    .replace(/\n/g, "<br/>")
  const html = [
    `<!doctype html><html><body style="margin:0;padding:24px;background:#f4f6f5;font-family:Arial,Helvetica,sans-serif;">`,
    `<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e0e8e4;">`,
    `<div style="padding:20px 28px;background:${brand.theme.colors.primary};">`,
    brand.logos.main
      ? `<img src="${escapeHtml(brand.logos.main)}" alt="${escapeHtml(brand.displayName)}" style="max-height:44px;display:block;"/>`
      : `<span style="color:${brand.theme.colors.primary};font-size:20px;font-weight:bold;color:#ffffff;">${escapeHtml(brand.displayName)}</span>`,
    `</div>`,
    `<div style="padding:28px;color:${brand.theme.colors.text};font-size:15px;line-height:1.65;">${htmlBody}</div>`,
    `<div style="padding:16px 28px;background:${brand.theme.colors.secondary};color:#5a6b63;font-size:12px;">`,
    escapeHtml(footer),
    brand.contactEmail ? `<br/>Contact: <a href="mailto:${escapeHtml(brand.contactEmail)}" style="color:${brand.theme.colors.primary};">${escapeHtml(brand.contactEmail)}</a>` : "",
    `</div>`,
    `</div></body></html>`,
  ].join("")

  return { subject, text, html }
}

/**
 * Phase 9 — render SYSTEM-authored transactional messages for background jobs
 * (appointment / assessment reminders). Unlike renderEmailTemplate — which
 * renders institution-EDITABLE templates from the emailTemplates setting —
 * these messages are authored by the platform and cannot be edited by
 * institutions. Copy intentionally mirrors the existing
 * APPOINTMENT_APPROACHING workflow sweep wording ("Upcoming appointment: …").
 * Plain text only; values are interpolated defensively (nullish/blank → "").
 */
export type TransactionalRenderValues = Record<string, string | number | null | undefined>

export function renderTransactionalTemplate(
  templateKey: string,
  brand: { institutionName?: string | null },
  values: TransactionalRenderValues = {},
): { subject: string; text: string } {
  const v = (key: string, fallback = ""): string => {
    const raw = values[key]
    const str = raw === null || raw === undefined ? "" : String(raw)
    return str.trim() !== "" ? str : fallback
  }
  const institutionName = v("institutionName") || (brand.institutionName ?? "").trim() || "EduCompass"
  const portalUrl = v("portalUrl")
  const portalLine = portalUrl ? `\n\nContinue in your portal: ${portalUrl}` : ""

  switch (templateKey) {
    case "APPOINTMENT_REMINDER":
      return {
        subject: `Upcoming appointment: ${v("appointmentTitle")}`,
        text: [
          `Hi ${v("studentName", "there")},`,
          "",
          `Your appointment "${v("appointmentTitle")}" at ${institutionName} is scheduled for ${v("appointmentDate")} (${v("meetingMode", "in person")}).`,
          v("locationOrLink") ? `Location / link: ${v("locationOrLink")}` : "",
          `Counsellor: ${v("counsellorName")}`,
          portalLine,
        ]
          .filter((line) => line !== "")
          .join("\n"),
      }
    case "ASSESSMENT_REMINDER": {
      const days = Number(v("daysPending", "1"))
      const daysText = Number.isFinite(days) && days === 1 ? "1 day" : `${Number.isFinite(days) ? days : 1} days`
      return {
        subject: `Assessment pending: ${v("assessmentName")}`,
        text: [
          `Hi ${v("studentName", "there")},`,
          "",
          `You booked "${v("assessmentName")}" at ${institutionName} ${daysText} ago and it is still waiting for you.`,
          portalLine,
        ]
          .filter((line) => line !== "")
          .join("\n"),
      }
    }
    default:
      return {
        subject: `Notification from ${institutionName}`,
        text: `You have a new notification from ${institutionName}.${portalLine}`,
      }
  }
}
