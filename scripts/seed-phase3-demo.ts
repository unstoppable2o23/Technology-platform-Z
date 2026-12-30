/** Local-only demo data for Phase 3 visual verification (cleaned after screenshots). */
import { PrismaClient } from "@prisma/client"
const prisma = new PrismaClient()
async function main() {
  const emailFilter = { contains: "@e2e-phase3.local" }
  // cleanup previous demo runs
  const demo = await prisma.institution.findMany({ where: { name: { startsWith: "P3 " } }, select: { id: true } })
  for (const d of demo) {
    await prisma.tenantAuditLog.deleteMany({ where: { institutionId: d.id } })
    await prisma.institutionModule.deleteMany({ where: { institutionId: d.id } })
    await prisma.institutionSetting.deleteMany({ where: { institutionId: d.id } })
    await prisma.tenantMembership.deleteMany({ where: { institutionId: d.id } })
    await prisma.institution.delete({ where: { id: d.id } })
  }
  await prisma.user.deleteMany({ where: { email: emailFilter } })

  // super admin
  const superU = await prisma.user.create({ data: { email: "super@e2e-phase3.local", name: "Platform Owner", password: "$2b$10$demo", role: "STUDENT", isSuperAdmin: true } })

  const mk = async (name: string, code: string, type: string, status: string, students: number, counsellors: number) => {
    const inst = await prisma.institution.create({ data: { name, code, type, status, email: `office+${code.toLowerCase()}@p3demo.local`, contactPerson: "Demo Contact", phone: "+91 90000 00000", address: "1 Demo Street, Demo City", website: "https://example.edu", statusNote: status === "PENDING" ? "Awaiting platform review" : null } })
    for (let i = 0; i < students; i++) {
      const u = await prisma.user.create({ data: { email: `${code.toLowerCase()}-s${i}@e2e-phase3.local`, name: `${name} Student ${i}`, password: "$2b$10$demo", role: "STUDENT" } })
      await prisma.studentProfile.create({ data: { userId: u.id, institutionId: inst.id } })
      await prisma.tenantMembership.create({ data: { userId: u.id, institutionId: inst.id, roleKey: "STUDENT", status: "ACTIVE" } })
    }
    for (let i = 0; i < counsellors; i++) {
      const u = await prisma.user.create({ data: { email: `${code.toLowerCase()}-c${i}@e2e-phase3.local`, name: `${name} Counsellor ${i}`, password: "$2b$10$demo", role: "COUNSELLOR" } })
      await prisma.counsellorProfile.create({ data: { userId: u.id, urlId: `${code.toLowerCase()}-c${i}`, institutionId: inst.id } })
      await prisma.tenantMembership.create({ data: { userId: u.id, institutionId: inst.id, roleKey: "COUNSELLOR", status: "ACTIVE" } })
    }
    const adminU = await prisma.user.create({ data: { email: `${code.toLowerCase()}-admin@e2e-phase3.local`, name: `${name} Admin`, password: "$2b$10$demo", role: "STUDENT" } })
    await prisma.tenantMembership.create({ data: { userId: adminU.id, institutionId: inst.id, roleKey: "INSTITUTION_ADMIN", status: status === "PENDING" ? "PENDING" : "ACTIVE" } })
    await prisma.tenantAuditLog.create({ data: { institutionId: inst.id, actorUserId: superU.id, action: "INSTITUTION_CREATED", newValue: JSON.stringify({ name, status }) } })
    await prisma.tenantAuditLog.create({ data: { institutionId: inst.id, actorUserId: superU.id, action: status === "ACTIVE" ? "INSTITUTION_STATUS_CHANGED" : "INSTITUTION_REGISTERED", oldValue: JSON.stringify({ status: "PENDING" }), newValue: JSON.stringify({ status }) } })
    return inst
  }

  await mk("P3 Springfield High School", "P3-SCH-01", "SCHOOL", "ACTIVE", 6, 2)
  await mk("P3 Riverside University", "P3-UNI-02", "UNIVERSITY", "ACTIVE", 12, 3)
  await mk("P3 Bright Futures College", "P3-COL-03", "COLLEGE", "PENDING", 0, 1)
  await mk("P3 Global Education Consultants", "P3-EDC-04", "EDUCATION_CONSULTANT", "ACTIVE", 4, 4)
  await mk("P3 CareerPath Counselling Org", "P3-CCO-05", "CAREER_COUNSELLING_ORG", "SUSPENDED", 3, 1)
  await mk("P3 Sunset Academy", "P3-SCH-06", "SCHOOL", "INACTIVE", 2, 0)

  console.log("demo data seeded")
}
main().catch(console.error).finally(() => prisma.$disconnect())
