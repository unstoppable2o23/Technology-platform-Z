/**
 * Skill Taxonomy Bridge — connects skill-taxonomy.ts and career-fields.ts
 * so the career path engine and recommendation engines can use both.
 */

export { SKILL_TAXONOMY, ALL_SKILLS, getSkillCategory, searchSkills, suggestDesiredSkills, type SkillCategory } from "./skill-taxonomy"
export { CAREER_FIELDS, ALL_CAREER_FIELDS, getCareerField, getCareerFieldById, getCareerGoalsForFields, type CareerField } from "./career-fields"
