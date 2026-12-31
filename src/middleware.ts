// ============================================================================
// Phase 8 — security response headers + request correlation (§2 security audit)
// Phase 9 — TESTED Content-Security-Policy + login throttle (WP-2)
// ============================================================================
// A deliberately small middleware: it ONLY adds defense-in-depth headers, an
// x-request-id correlation id, a Content-Security-Policy and a per-IP throttle
// on the credential-login endpoints. It performs NO authentication decisions
// and no redirects — all authorisation stays in the server-side guards.
//
// ---------------------------------------------------------------------------
// PHASE 9 CSP — external origin inventory (verified against the codebase)
// ---------------------------------------------------------------------------
// Every origin below was found by grepping the source; nothing is invented.
//   script-src  https://checkout.razorpay.com
//               → Razorpay Checkout.js is loaded browser-side by the billing
//                 UI when the gateway is configured (src/components/institution/
//                 billing-view.tsx startCheckout() consumes razorpayCheckoutInfo()
//                 from src/lib/billing/payments/razorpay.ts, "Browser checkout
//                 parameters for Razorpay Checkout.js").
//   connect-src https://api.razorpay.com
//               → Razorpay REST API (src/lib/billing/payments/razorpay.ts:
//                 `const API = "https://api.razorpay.com/v1"` — server-side)
//                 AND the origin the browser-side Checkout.js talks to.
//               https://lumberjack.razorpay.com
//               → Razorpay Checkout.js telemetry/beacon endpoint.
//   frame-src   https://api.razorpay.com + https://checkout.razorpay.com
//               → Razorpay Checkout renders its payment frame on these hosts.
//   img-src     https: (wide)
//               → src/components/country-flag.tsx loads https://flagcdn.com/<c>.svg
//               → src/components/university-logo.tsx loads institution favicons
//                 from https://icon.horse/icon/<domain>, https://icons.duckduckgo.com/
//                 ip3/<domain>.ico and https://www.google.com/s2/favicons — the host
//                 portion is derived from per-row university website URLs, so a
//                 fixed allow-list is impossible; https: covers these services.
//   font-src    'self' data: — fonts are SELF-HOSTED via next/font (no
//               fonts.googleapis.com / fonts.gstatic.com origins anywhere).
//   Stripe      → SERVER-SIDE ONLY (no js.stripe.com is ever loaded in the
//               browser), therefore NO stripe origin is added. Do not invent.
//
// Why script-src keeps 'unsafe-inline' (honest limitation):
//   Next.js App Router injects an inline bootstrap script (self.__next_f…)
//   and inline flight-payload data into every HTML response, and the NextAuth
//   sign-in flow relies on the framework's own inline bootstrapping. A
//   nonce-based CSP was EVALUATED and REJECTED: nonces must be unique per
//   response, which forces dynamic rendering for every route — incompatible
//   with this SPA's static prerender + rewrites (Phase 1 architecture).
//   With static HTML the same nonce would be reused across responses, which
//   is strictly worse than 'unsafe-inline' because it leaks a reusable
//   credential while still allowing injection. 'unsafe-eval' is added ONLY
//   when NODE_ENV !== "production" (React refresh / dev overlay in `next dev`).
//
// Risk note: this is an ENFORCING policy (not Report-Only). If a new third-
// party embed appears without a CSP origin update, it will be blocked — that
// is the intended failure mode. docs/phase9-security-completion.md lists the
// rollout limitations.
//
// ---------------------------------------------------------------------------
// PHASE 9 login throttle (per-IP)
// ---------------------------------------------------------------------------
// POSTs to the credential-login endpoints are limited to 20 / 5 minutes per
// client IP via the Phase 9 pluggable rate-limit store (in-memory by default;
// Upstash REST when UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are
// both set). Excess requests get 429 + Retry-After BEFORE NextAuth sees them,
// and the event `auth.login.throttled` is logged (never any password).
// In-memory mode is per-isolate (middleware runs in its own runtime); honest
// multi-instance correctness requires the shared Upstash store.
// ============================================================================
import { NextRequest, NextResponse } from "next/server"
import { rateLimitAsync } from "@/lib/rate-limit"

const LOGIN_THROTTLE_LIMIT = 20
const LOGIN_THROTTLE_WINDOW_MS = 5 * 60 * 1000

function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  )
}

function isHttps(req: NextRequest): boolean {
  return req.nextUrl.protocol === "https:" || (req.headers.get("x-forwarded-proto") || "").includes("https")
}

function buildCsp(req: NextRequest): string {
  const parts = [
    "default-src 'self'",
    // 'unsafe-inline': Next.js inline bootstrap — see header comment for why a
    // nonce was evaluated and rejected (dynamic-rendering incompatibility).
    `script-src 'self' 'unsafe-inline' https://checkout.razorpay.com${
      process.env.NODE_ENV !== "production" ? " 'unsafe-eval'" : ""
    }`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com",
    "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ]
  // upgrade-insecure-requests only makes sense on HTTPS (same condition as HSTS).
  if (isHttps(req)) parts.push("upgrade-insecure-requests")
  return parts.join("; ")
}

export async function middleware(req: NextRequest) {
  const requestId = req.headers.get("x-request-id") || `req-${crypto.randomUUID()}`
  const requestHeaders = new Headers(req.headers)
  requestHeaders.set("x-request-id", requestId)

  // --- Phase 9: per-IP throttle on credential login endpoints ---------------
  const { pathname } = req.nextUrl
  const isLoginAttempt =
    req.method === "POST" &&
    (pathname === "/api/auth/callback/credentials" ||
      pathname === "/api/auth/signin" ||
      pathname.startsWith("/api/auth/signin/"))

  if (isLoginAttempt) {
    const ip = clientIp(req)
    const result = await rateLimitAsync(`login:ip:${ip}`, LOGIN_THROTTLE_LIMIT, LOGIN_THROTTLE_WINDOW_MS)
    if (!result.ok) {
      const retryAfterSeconds = Math.max(1, Math.ceil(result.retryAfterMs / 1000))
      // Event log for security monitoring — NEVER the submitted credentials.
      console.warn(
        `[auth.login.throttled] ip=${ip} path=${pathname} retryAfterSeconds=${retryAfterSeconds} requestId=${requestId}`,
      )
      return new NextResponse(
        JSON.stringify({
          error: "Too many login attempts. Please wait before trying again.",
          retryAfterSeconds,
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": String(retryAfterSeconds),
            "x-request-id": requestId,
          },
        },
      )
    }
  }

  const res = NextResponse.next({ request: { headers: requestHeaders } })
  res.headers.set("X-Content-Type-Options", "nosniff")
  res.headers.set("X-Frame-Options", "DENY")
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()")
  res.headers.set("Content-Security-Policy", buildCsp(req))
  res.headers.set("x-request-id", requestId)
  // HSTS only makes sense on HTTPS (Vercel production); harmless elsewhere.
  if (isHttps(req)) {
    res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
  }
  return res
}

export const config = {
  // Skip static assets and Next internals; cover everything else.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
