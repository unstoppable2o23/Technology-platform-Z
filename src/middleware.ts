// ============================================================================
// Phase 8 — security response headers + request correlation (§2 security audit)
// ============================================================================
// A deliberately small middleware: it ONLY adds defense-in-depth headers and
// an x-request-id correlation id. It performs NO authentication decisions and
// no redirects — all authorisation stays in the server-side guards.
//
// CSP is intentionally NOT enabled: the existing Phase 1 student SPA relies on
// inline scripts/styles and third-party embeds; a broken CSP would break real
// user workflows. Enabling a correct CSP is documented as outstanding work in
// docs/phase8-security-audit.md (needs a full asset inventory first).
import { NextRequest, NextResponse } from "next/server"

export function middleware(req: NextRequest) {
  const requestId = req.headers.get("x-request-id") || `req-${crypto.randomUUID()}`
  const requestHeaders = new Headers(req.headers)
  requestHeaders.set("x-request-id", requestId)

  const res = NextResponse.next({ request: { headers: requestHeaders } })
  res.headers.set("X-Content-Type-Options", "nosniff")
  res.headers.set("X-Frame-Options", "DENY")
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()")
  res.headers.set("x-request-id", requestId)
  // HSTS only makes sense on HTTPS (Vercel production); harmless elsewhere.
  if (req.nextUrl.protocol === "https:" || (req.headers.get("x-forwarded-proto") || "").includes("https")) {
    res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
  }
  return res
}

export const config = {
  // Skip static assets and Next internals; cover everything else.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
