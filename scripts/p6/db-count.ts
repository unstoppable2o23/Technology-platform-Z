import { PrismaClient } from "@prisma/client"
const db = new PrismaClient()
async function main() {
  const counts = {
    users: await db.user.count(),
    institutions: await db.institution.count(),
    memberships: await db.tenantMembership.count(),
    studentProfiles: await db.studentProfile.count(),
    counsellorProfiles: await db.counsellorProfile.count(),
    plans: await db.subscriptionPlan.count(),
    subscriptions: await db.institutionSubscription.count(),
    payments: await db.payment.count(),
    invoices: await db.invoice.count(),
    institutionModules: await db.institutionModule.count(),
  }
  console.log(JSON.stringify(counts, null, 2))
  const insts = await db.institution.findMany({ select: { id: true, name: true, code: true, status: true, type: true } })
  console.log(JSON.stringify(insts, null, 1))
  const subs = await db.institutionSubscription.findMany({ select: { institutionId: true, planCode: true, status: true } })
  console.log("subs:", JSON.stringify(subs))
  const mem = await db.tenantMembership.findMany({ select: { userId: true, institutionId: true, roleKey: true, status: true }, take: 30 })
  console.log("memberships:", JSON.stringify(mem, null, 1))
}
main().finally(() => db.$disconnect())
