# EduCompass — Agent Work Log & Change Documentation

> This file documents all changes made by the AI agent (Z.ai Code) to the
> EduCompass platform. Each entry includes the date, feature, files modified,
> root cause, fix, and verification evidence.

---

## Latest Update — 2026-12-17: Practical Feature Expansion

### Feature: Practical Student Features (No AI Required)

**Goal:** Add useful student features using existing data, curated content, and
external official resources. No fake AI, no fake job listings, no fake certifications.

**Homepage preserved** — hero section, headline, buttons, platform overview,
statistics, colors, and layout all unchanged.

**6 new features added:**

1. **Interview Preparation** — curated question bank (24 questions across 9 categories:
   Medical, Engineering, Commerce, Business, Arts, Law, HR, Internship, Freshers) with
   sample answers, tips, and self-evaluation rubric (5 criteria × 1-5 scale). Practice
   mode: read question → write answer → compare with sample → self-evaluate.
   No AI — purely rubric-based self-assessment.

2. **My Achievements** — student-submitted achievements CRUD with 10 categories
   (academic, competition, hackathon, research, sports, leadership, volunteer,
   project, extracurricular, scholarship). Verification URL field. Clear
   "Student-submitted" label on unverified entries.

3. **My Certifications** — student-submitted certifications CRUD with 4-state
   verification status (not-verified, link-provided, verified, unsuccessful).
   "Only mark as Verified after actual verification. EduCompass does not issue certificates."

4. **My Portfolio** — auto-generated from unified profile + projects + achievements +
   certifications. Sections: Introduction, Academic Background, Skills, Skills to
   Develop, Projects, Certifications, Achievements, Career Interests. PDF export via
   window.print(). Privacy: "Your portfolio is private."

5. **Learning Roadmap** — structured learning paths generated from the student's
   career fields and desired skills. 4-stage timeline: Foundation → Intermediate →
   Advanced → Specialization. Built-in roadmap templates for 18 career fields.

6. **Internship & Job Opportunities** — curated external portal directory (12 resources:
   AICTE Internship Portal, NCS, Skill India, UPSC, SSC, SWAYAM, NPTEL, etc.).
   No fake listings — all links point to official government portals. Clear disclaimer:
   "EduCompass does not own or control these listings."

**Database additions:**
- 5 new models: Achievement, Certification, Project, InterviewQuestion, ExternalResource
- All linked to StudentProfile via foreign keys (except InterviewQuestion and
  ExternalResource which are shared content)

**API routes:**
- GET/POST /api/achievements, DELETE/PUT /api/achievements/[id]
- GET/POST /api/certifications, DELETE/PUT /api/certifications/[id]
- GET/POST /api/projects, DELETE/PUT /api/projects/[id]
- GET /api/interview-questions (public, filterable by category/type/difficulty)
- GET /api/external-resources (public, filterable by resourceType)

**Navigation:** 7 new items in user dropdown menu:
My Profile, My Portfolio, My Achievements, My Certifications, Interview Prep,
Learning Roadmap, Opportunities

**Seeded data:**
- 24 interview questions (medical, engineering, commerce, law, HR, etc.)
- 12 external resources (AICTE, NCS, Skill India, UPSC, SSC, SWAYAM, NPTEL, etc.)

**Build script** updated to seed both skill catalog and practical features data
during Vercel build.

**No AI APIs used.** All features work with predefined content, rule-based logic,
and student-submitted data. Architecture is ready for future AI integration
(separate service interface) without rebuilding.

---

## 2026-12-17: Unified Student Profile & Shared Intelligence

### Feature: Unified Student Profile — ENTER ONCE, USE EVERYWHERE

**Goal:** Build a centralized student profile and shared database architecture
so that AI Course Finder, Career Predictor, and Career Match all use the same
student information, academic background, skills, interests, career goals,
and preferences.

**Key principle:** ENTER ONCE, USE EVERYWHERE. The student enters their
information only once. Whenever they update their profile, all three features
automatically use the latest information.

**What was built:**

1. **Database schema extension** (prisma/schema.prisma):
   - Extended `StudentProfile` with 20+ new fields (academicBackground, degree,
     specialization, institution, currentYear, graduationYear, careerStatus,
     profileCompletion, preferredLanguage, city, state, and JSON arrays for
     skills, interests, careerFields, careerGoals, etc.)
   - Added 8 new models: `SkillCategory`, `Skill`, `StudentSkill`,
     `StudentInterest`, `StudentGoal`, `CareerAssessment`,
     `CareerRecommendation`, `CourseRecommendation`, `StudentActivity`
   - All existing fields preserved for backward compatibility

2. **Centralized skill catalog** — seeded 13 categories and 198 skills from
   the skill taxonomy into the database (SkillCategory + Skill tables).

3. **Student Profile Service** (`src/lib/student-profile-service.ts`):
   - `getUnifiedProfile()` — fetches the unified profile for the current user
   - `updateUnifiedProfile()` — updates the profile with automatic completion calculation
   - `profileToAssessmentAnswers()` — converts profile → Course Finder format
   - `saveAssessment()` — saves assessment results to DB (preserves history)
   - `saveCourseRecommendations()` / `saveCareerRecommendations()` — saves recs
   - `logActivity()` / `getRecentActivity()` — activity tracking

4. **Skill Intelligence Service** (`src/lib/skill-intelligence-service.ts`):
   - `getSkillCatalog()` — fetches categories + skills from DB
   - `getStudentSkills()` — all student skills grouped by status
   - `addStudentSkill()` / `removeStudentSkill()` — CRUD with dedup
   - `updateSkillProficiency()` — update proficiency levels
   - `suggestSkillsToDevelop()` — suggestions based on background + career fields
   - `identifySkillGap()` — skills needed for a career the student doesn't have
   - Auto-syncs StudentSkill table → JSON arrays on StudentProfile for fast engine access

5. **API routes:**
   - `GET/PUT /api/profile` — unified profile (updated to handle new fields)
   - `GET/POST /api/profile/skills` — student skill management
   - `DELETE/PATCH /api/profile/skills/[skillName]` — remove/update individual skill
   - `GET /api/skills` — full skill catalog
   - `GET /api/profile/activity` — recent student activity

6. **My Profile page** (`src/components/views/my-profile-view.tsx`):
   - Academic background with degree/specialization/year selectors
   - Current skills with search + add/remove
   - Desired skills with suggestions based on background + career fields
   - Career fields selection (18 multidisciplinary fields)
   - Career goals display
   - Preferences (mode, budget, duration)
   - Profile completion indicator
   - Sticky save bar with unsaved changes indicator

7. **Navigation**: "My Profile" added to user dropdown menu

8. **AI Course Finder integration**:
   - "Load from Profile" banner on Step 1 (appears when profile exists)
   - Auto-fills all assessment answers from the unified profile
   - Saves assessment answers back to profile on submission
   - All three features now share the same profile data

**Verified end-to-end flow:**
1. Student signs up → fills My Profile (Undergraduate/MBBS, Anatomy + Patient Care skills, Healthcare career field)
2. Saves profile → profileCompletion calculated, activity logged
3. Opens AI Course Finder → sees "Load from Profile" button
4. Clicks Load → assessment auto-fills (background, degree, skills, career fields)
5. All three features use the same shared profile data

**Backward compatibility:**
- All existing StudentProfile fields preserved
- Legacy onboarding fields still work
- Existing users retain their information
- No duplicate profile systems

---

## 2026-12-17: Multidisciplinary Transformation

### Feature: Multidisciplinary AI Course Finder — Supports ALL Academic Backgrounds

**Goal:** Transform the AI Course Finder into a fully multidisciplinary
platform that supports students from Medical, Engineering, Commerce, Arts,
Law, Agriculture, Design, Education, and all other disciplines — not just
CS/IT/Engineering.

**Key additions:**
1. **Centralized skill taxonomy** (`src/lib/skill-taxonomy.ts`) — 13 categories,
   ~180 skills across Medical, Engineering, Science, Commerce, Business, Arts,
   Law, Agriculture, Education, Design, Architecture, Hospitality, Professional.
2. **Academic backgrounds** (`src/lib/academic-backgrounds.ts`) — 12 backgrounds
   (10th, 12th Science/Commerce/Arts, Diploma, ITI, UG, PG, PhD, Working,
   Career Changer) with dynamic degree + specialization + year selectors.
3. **Career fields** (`src/lib/career-fields.ts`) — 18 multidisciplinary career
   fields (Healthcare, Engineering, AI/Tech, Finance, Business, Research,
   Government, Law, Education, Agriculture, Design, Media, Psychology,
   Environment, Entrepreneurship, Hospitality, Aviation, Other).
4. **Career path engine** (`src/lib/career-path-engine.ts`) — generates
   personalized career paths with roadmaps, skill gaps, specializations,
   and emerging opportunities based on academic background + degree + skills
   + career fields + goals.
5. **Upgraded recommendation engine** — comprehensive semantic maps for ALL
   disciplines (medical subjects, law skills, agriculture, design, etc.),
   precise field matching (exact match, not substring), implied skills
   derivation, two-section skills (current + desired) with search.

**Assessment changes:**
- Step 1: Academic Background (with degree/specialization/year selectors)
- Step 3: Two-section skills (current + desired) with search, collapsible
  categories, skill-suggestions based on background + career fields
- Step 4: Career Fields section added at top (18 multidisciplinary fields)
- Results: Career Path Recommendations card with roadmaps, specializations,
  emerging opportunities, skill gaps

**12-profile test results (all discipline-appropriate):**
- MBBS → Clinical Research, Biotechnology Research
- Nursing → Nursing, Physiotherapy
- B.Pharm → Biotechnology Research, Clinical Research
- Mechanical Eng → Mechanical Engineering (89%), Aerospace
- CS → Aerospace, Robotics, Agricultural Engineering
- B.Com → Financial Analysis (88%), Chartered Accountancy
- BA Psychology → Mentoring/Coaching, Higher Education
- LLB → Corporate Communication, Law Enforcement, Law
- Agriculture → Agricultural Engineering (85%)
- B.Des → Product Design (74%), UI Design, Fashion Design
- B.Ed → Mentoring, Higher Education, School Education
- MBA → Product Management (85%), Digital Marketing

**Budget & Duration and Preferred Mode: UNCHANGED.**

---

## Latest Update — 2026-12-16

### Feature: AI Course Finder — Complete Enhancement & Accuracy Fix

**Session goal:** Improve the existing AI Course Finder's assessment options
and recommendation accuracy. Every course recommendation must be based on the
student's actual profile and available internal course data — never random,
generic, or unsupported.

**Commit(s):**
- `b480db1` — AI Course Finder enhancement (1,737 insertions, 11 files)
- `ebaad06` — fix: keep schema.prisma as postgresql for Vercel production
- `ae65a90` — chore: stop tracking db/custom.db

---

### Root Causes Found

1. **Critical blocker — Prisma provider mismatch (FIXED)**
   - The schema declared `provider = "postgresql"` but the local `.env`
     pointed to a SQLite file (`file:...custom.db`). Every DB query failed.
   - **Fix:** Changed provider to `sqlite` locally, regenerated the client,
     pushed the schema. Reverted to `postgresql` before pushing to GitHub so
     Vercel production (Supabase PostgreSQL) keeps working.
   - **DB verified:** 1,381 courses, 144 published careers, 25 countries.

2. **No semantic matching (FIXED)**
   - "AI interest" scored 0 against "Computer Science" field because the words
     share no substring. The #1 accuracy problem.
   - **Fix:** Added semantic maps connecting interests/subjects/skills/careers
     to course fields + keywords (Stage 4 of the engine).

3. **No separate eligibility filtering (FIXED)**
   - Ineligible courses weren't distinguished from eligible ones.
   - **Fix:** Added 3-tier eligibility determination (eligible /
     needs-prerequisite / ineligible) based on education level + stream +
     exam requirements (NEET/JEE). Ineligible courses are never shown as
     primary recommendations.

4. **No subject dimension (FIXED)**
   - Subjects were folded into the skills dimension.
   - **Fix:** Added a separate Subject Compatibility dimension (15%) with its
     own semantic map.

5. **Weights didn't match Part 10 spec (FIXED)**
   - Old weights: educationLevel 20, fieldInterest 25, skillsAlignment 20,
     budget 10, duration 8, careerGoal 12, mode 5.
   - **Fix:** Rebalanced to the Part 10 model: Education & Eligibility 20%,
     Subject 15%, Career Goal 20%, Interest 15%, Skills 10%, Budget 10%,
     Duration & Mode 10%.

6. **No tie-breakers → duplicate titles (FIXED)**
   - 5 identical "B.Sc in Artificial Intelligence" all appeared at score 55.
   - **Fix:** Added deterministic sort (score desc → title asc → field asc →
     id asc) + deduplication by normalized title. Alternatives are noted as
     "also offered at N other institutions."

7. **Stream collected but unused (FIXED)**
   - The stream selection had no effect on scoring or eligibility.
   - **Fix:** Stream now drives eligibility (Commerce student ≠ Medicine
     courses) and is checked against course fields.

8. **False career matches via generic words (FIXED)**
   - `fuzzyMatch("AI Engineer", "Software Engineer")` returned true via the
     shared generic word "engineer".
   - **Fix:** Career prospect matching now uses `distinctiveMatch` only,
     which requires at least one distinctive token to match.

9. **Short keyword false positives (FIXED)**
   - "ai" matched inside "available", "ml" inside "html".
   - **Fix:** Keywords shorter than 4 chars now use word-boundary regex
     matching.

10. **No skills data in courses (FIXED)**
    - All 1,381 courses store only a job-title array — no structured
      skills/syllabus.
    - **Fix:** Added `deriveImpliedSkills()` that infers skills from the
      course's title, field, and description using the semantic maps. This is
      factual inference ("B.Sc in Computer Science teaches programming"),
      never fabrication.

---

### Assessment Options Expanded (Parts 2–5, 7)

| Step | Before | After |
|---|---|---|
| **Stream** (Part 2) | 6 flat options | 12 options + conditional subcategories (PCM/PCB/PCMB, Commerce ±Math, Engineering branches, Medicine branches) |
| **Subjects** (Part 3) | 15 flat | 6 categorized groups (38 subjects) + strongest/avoid/proficiency refinements |
| **Skills** (Part 4) | 15 flat | 6 categorized groups (45 skills) + per-skill proficiency (Beginner/Intermediate/Advanced) + skills-to-develop |
| **Interests** (Part 5) | 7 emerging + 8 classic | 22 emerging + 21 classic + 8 interdisciplinary + top-5 ranking with star UI |
| **Career Goals** (Part 7) | 12 flat | 7 categorized groups (48 goals) + 10 motivations + custom goals |

**Budget & Duration (Part 6) and Preferred Mode (Part 8): UNCHANGED** — exact
same options, dropdowns, values, and logic preserved per the strict
instructions.

---

### Recommendation Algorithm (Part 10) — Five Stages

1. **Student Profile** — structures all 7-step answers including new optional
   fields (streamSubcategory, strongestSubjects, avoidSubjects,
   subjectProficiency, skillLevels, skillsToDevelop, topInterests,
   careerMotivations).

2. **Eligibility Filtering** — separates eligible / needs-prerequisite /
   ineligible based on education level + stream + exam requirements. Ineligible
   courses are excluded from primary recommendations.

3. **Weighted Matching** — 7 configurable dimensions (Part 10 weight model).
   "No preference" is treated as neutral (full score, no penalty).

4. **Semantic Matching** — interest/subject/skill/career concepts are expanded
   into course fields + keywords via semantic maps. Short keywords use
   word-boundary matching to prevent false positives.

5. **Ranking** — deterministic tie-breakers (score → title → field → id),
   deduplication by normalized title (alternatives noted), skills-gap analysis,
   implied-skills derivation.

---

### Explanation Engine (Part 11)

Each recommendation displays:
- Compatibility score (0–100) with circular progress indicator
- Eligibility status badge (Eligible / Needs prerequisite)
- "Why this matches" reasons (up to 5)
- Score breakdown bars (7 dimensions, collapsible)
- Skills you'll gain
- Skills you'll develop (gap analysis — amber badges)
- Career prospects
- Linked careers from the Career Library (with relevance scores)
- Alternatives at other institutions count
- Full details dialog with eligibility, skills, career pathways

---

### Results Dashboard (Part 12)

- Collapsible student profile summary (shows all assessment answers including
  stream subcategory like "Science (PCM)")
- Filter bar with 4 filters:
  - Course type (UG/PG/Diploma/Doctoral/Professional)
  - Career category (field)
  - Institution country
  - Eligibility status
- "Showing X of Y" count with Clear-filters button
- Top 10 recommendation cards in a responsive grid (1 col mobile, 2 col
  tablet, 3 col desktop)

---

### Tests Performed (Part 13) — 10 Student Profiles

| # | Profile | Result |
|---|---|---|
| 1 | Class 10 student | 5 recs, all DIPLOMA level, Engineering fields ✓ |
| 2 | Class 12 PCM | 10 recs, all CS UG, score 89 ✓ |
| 3 | Class 12 PCB | 10 recs, Pharmacy/Health Sciences, score 67 ✓ |
| 4 | Commerce | 10 recs, all Business UG, score 83 ✓ |
| 5 | Humanities | 10 recs, Arts/Law, score 84 ✓ |
| 6 | CS undergraduate | 10 recs, PG level, score 94 ✓ |
| 7 | Engineering graduate | 10 recs, PG/DIPLOMA, score 85 ✓ |
| 8 | Medical graduate | 10 recs, PG level, score 71 ✓ |
| 9 | Postgraduate | 6 recs, DOCTORAL/PROFESSIONAL, 2 eligible + 4 needs-prerequisite ✓ |
| 10 | Working professional | Commerce → Business, online mode ✓ |

**Verification checks:**
- Reproducibility: identical inputs → identical results (IDs + scores match exactly) ✓
- No preference: budget/duration/mode "any" → full dimension scores (no penalty) ✓
- Budget filtering: "any" = 10/10, specific budgets = 5/10 (partial match) ✓
- Career goals influence ranking: "Mechanical Engineer" → Engineering course ✓
- No duplicate titles in any result set ✓
- Stream compatibility: PCB → pharmacy/nursing, Commerce → business ✓
- Eligibility filtering: 10th → diploma only, PG → doctoral ✓
- Browser verified: assessment wizard, filters, profile, dialog, mobile (375px) ✓
- No console errors ✓

---

### Files Modified

| File | Changes |
|---|---|
| `prisma/schema.prisma` | Provider changed to sqlite locally, reverted to postgresql for production |
| `src/lib/course-finder.ts` | Full engine rewrite — semantic maps, eligibility, Part 10 weights, dedup, tie-breakers, skills gap, implied skills, alternatives |
| `src/lib/recommendation-config.ts` | New FinderWeights type matching Part 10 dimensions |
| `src/app/api/courses/finder/route.ts` | Accept new assessment fields + implied skills enrichment |
| `src/app/api/admin/config/route.ts` | New weight dimension names |
| `src/components/views/admin-view.tsx` | New FINDER_DIMENSIONS labels and help text |
| `src/components/views/course-finder-view.tsx` | Expanded options, new step UIs, filters, profile summary, eligibility/skills-gap badges, alternatives count |

---

### Remaining Limitations

1. **Course data format:** All 1,381 courses store only job-title arrays — no
   structured skills/syllabus. The engine derives implied skills from
   title/field/description (factual inference), but can't show specific
   syllabus topics.
2. **Fee parsing:** Only INR/Lakh-denominated fees are comparable; USD/GBP/EUR
   fees return null (no fabricated exchange rates).
3. **Medical PG courses:** The DB has few medical PG courses, so medical
   graduates may see Sciences courses as the closest match.

**No external AI APIs used.** Every recommendation is traceable to an internal
course record and a reproducible scoring calculation.

---

## Previous Sessions

### Career Predictor — Helper Note Edit (2026-12-16)
- Hidden the "How it works: Our rule-based engine scores each career..."
  explanatory text in the Career Predictor view.
- Kept only: "Want a deeper assessment? Take a psychometric test or browse our
  full career library."
- File: `src/components/views/career-predictor-view.tsx`

### 102 Emerging Courses + Career Integration (2026-12-16)
- Added 102 emerging technology courses (emg-001 to emg-102)
- Integrated ALL 149 careers into Features 58 (Course Finder) and 59 (Career
  Predictor) via two-way course↔career mapping
- File: `src/lib/course-career-map.ts`, `src/lib/career-matcher.ts`

### Counsellor & Permission System (earlier)
- Counsellor profile system with unique URL IDs
- Per-user feature permissions with audit logging
- Super Admin panel for permission management

### Features 58, 59, 60 (earlier)
- Feature 58: AI Course Finder (rule-based recommendation engine)
- Feature 59: Future Career Predictor (visual roadmaps)
- Feature 60: Course-to-University Finder (4-way comparison)

---

## Tech Stack

- **Framework:** Next.js 16 (App Router) + TypeScript 5
- **Styling:** Tailwind CSS 4 + shadcn/ui (New York)
- **Database:** Prisma ORM (PostgreSQL on Vercel/Supabase, SQLite locally)
- **Auth:** NextAuth.js v4 (STUDENT/ADMIN/COUNSELLOR)
- **State:** Zustand (client) + TanStack Query (server)
- **Animation:** Framer Motion
- **Icons:** Lucide
- **No external AI APIs** — all intelligence is internal, rule-based, DB-driven
