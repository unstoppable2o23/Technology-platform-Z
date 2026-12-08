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
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = (token as any).userId;
        (session.user as any).role = (token as any).userRole;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET || "studyabroad-career-dev-secret-key-2024",
}
