import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

export type SessionUser = {
  id: string
  email: string
  name: string
  role: string
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions)
  if (!session?.user) return null
  const u = session.user as any
  return { id: u.id, email: u.email, name: u.name, role: u.role }
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getSessionUser()
  if (!u) throw new Error("UNAUTHORIZED")
  return u
}

export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser()
  if (u.role !== "ADMIN") throw new Error("FORBIDDEN")
  return u
}

export async function getDbUser(userId: string) {
  return db.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  })
}
