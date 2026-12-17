import { db } from "../src/lib/db"
async function main() {
  const total = await db.course.count()
  const byLevel = await db.course.groupBy({ by: ['level'], _count: true, orderBy: { _count: { level: 'desc' } } })
  const byField = await db.course.groupBy({ by: ['field'], _count: true, orderBy: { _count: { field: 'desc' } } })
  const careerCount = await db.career.count({ where: { isPublished: true } })
  const careerByCat = await db.career.groupBy({ by: ['category'], _count: true, orderBy: { _count: { category: 'desc' } } })
  console.log('TOTAL COURSES:', total)
  console.log('BY LEVEL:', JSON.stringify(byLevel))
  console.log('BY FIELD (top 30):', JSON.stringify(byField.slice(0, 30)))
  console.log('TOTAL PUBLISHED CAREERS:', careerCount)
  console.log('CAREER CATEGORIES:', JSON.stringify(careerByCat))
  const sample = await db.course.findMany({ take: 3, include: { country: true } })
  for (const c of sample) {
    console.log('SAMPLE:', c.title, '| level=', c.level, '| field=', c.field, '| fees=', c.avgFees, '| dur=', c.duration, '| mode=', c.mode, '| elig=', c.eligibility?.slice(0,80), '| prospects=', c.careerProspects?.slice(0,120))
  }
  const nullField = await db.course.count({ where: { field: null } })
  console.log('NULL field courses:', nullField)
  const cfg = await db.systemConfig.findMany()
  console.log('SYSTEM CONFIG KEYS:', cfg.map(c => c.key))
}
main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1) })
