import { PrismaClient } from "@prisma/client"
import { writeFileSync } from "fs"
const db = new PrismaClient()
async function main() {
  const germany = await db.country.findFirst({ where: { code: "DE" } })
  const uni = await db.university.findFirst({ where: { country: { code: "DE" } } })
  writeFileSync("scripts/ref-country-sample.json", JSON.stringify({ germany, uni }, null, 2))
  // names of existing universities per target country
  const codes = ["IN","US","GB","CA","AU","DE","FR","NL","IE","CH","IT","ES","SE","SG","JP","KR","MY","AE","NZ","CN","HK"]
  const countries = await db.country.findMany({ where: { code: { in: codes } }, include: { universities: { select: { name: true, city: true } } } })
  const map: Record<string, string[]> = {}
  for (const c of countries) map[c.code] = c.universities.map(u => u.name)
  writeFileSync("scripts/ref-existing-uni-names.json", JSON.stringify(map, null, 2))
  console.log("IN count:", map["IN"]?.length, "total codes:", Object.keys(map).length)
}
main().finally(() => process.exit(0))
