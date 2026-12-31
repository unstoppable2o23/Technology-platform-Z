import type { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import { db } from "@/lib/db"
import { verifyPassword } from "@/lib/password"

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null
        const user = await db.user.findUnique({
          where: { email: credentials.email.toLowerCase() },
          include: { counsellorProfile: { select: { isActive: true } } },
        })
        if (!user) return null
        const valid = verifyPassword(credentials.password, user.password)
        if (!valid) return null
        // Deactivated counsellors cannot log in.
        if (user.role === "COUNSELLOR" && user.counsellorProfile && !user.counsellorProfile.isActive) {
          return null
        }
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          // PHASE 3: surfaced for UI navigation ONLY (e.g. the "Platform Admin"
          // header link). Server-side authorisation ALWAYS re-checks the flag
          // fresh from the database (isPlatformSuperAdmin) — never this token.
          isSuperAdmin: user.isSuperAdmin === true,
        } as any
      },
    }),
  ],
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/" },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // Use custom property names to avoid conflicts with NextAuth internals.
        token.userId = (user as any).id;
        token.userRole = (user as any).role;
        token.isSuperAdmin = (user as any).isSuperAdmin === true;
      }
      // PHASE 3: tokens issued before this field existed (or before a
      // promotion/demotion) keep the undefined marker — backfill it ONCE from
      // the database so existing sessions pick up the flag without a
      // re-login. Once set (true or false) it is cached in the token.
      if (token.isSuperAdmin === undefined) {
        const u = token.userId
          ? await db.user.findUnique({ where: { id: token.userId as string }, select: { isSuperAdmin: true } })
          : null;
        token.isSuperAdmin = u?.isSuperAdmin === true;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = (token as any).userId;
        (session.user as any).role = (token as any).userRole;
        (session.user as any).isSuperAdmin = (token as any).isSuperAdmin === true;
      }
      return session;
    },
  },
  // Phase 8 security hardening: the hardcoded fallback secret is ONLY allowed
  // outside production. In production a missing NEXTAUTH_SECRET must fail the
  // deployment loudly instead of silently signing tokens with a public value.
  secret:
    process.env.NEXTAUTH_SECRET ||
    (process.env.NODE_ENV !== "production"
      ? "studyabroad-career-dev-secret-key-2024"
      : (() => {
          throw new Error(
            "FATAL: NEXTAUTH_SECRET is not set — refusing to start in production with the development fallback secret. Set NEXTAUTH_SECRET (see docs/phase8-environment-variables.md).",
          )
        })()),
}
