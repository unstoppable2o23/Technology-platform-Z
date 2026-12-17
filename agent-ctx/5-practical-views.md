# VIEWS-1 — Practical Features View Components

**Agent:** views-frontend-agent
**Task ID:** VIEWS-1
**Date:** 2026-12-17

## Summary

Created 5 frontend view components for new practical features in the
EduCompass Next.js project. All views are client components using
existing shadcn/ui components, lucide-react icons, TanStack Query, and
sonner toasts. Consistent emerald primary color, `rounded-2xl` cards,
`gradient-text` headings, responsive grids, skeleton loading states,
and error handling via toast.

## Files written

1. `src/components/views/achievements-view.tsx` — `AchievementsView()`
   - GET /api/achievements, POST /api/achievements, DELETE /api/achievements/[id]
   - Grid of achievement cards with category badge + derived verification
     state (verified / link-provided / student-submitted)
   - Add Achievement dialog (title required + 5 optional fields, category
     select with 10 categories)
   - Empty state CTA, Award header icon

2. `src/components/views/certifications-view.tsx` — `CertificationsView()`
   - GET/POST /api/certifications, DELETE /api/certifications/[id]
   - Four verification status badges (gray/blue/green/red)
   - Add Certification dialog (8 fields incl. verificationStatus select)
   - Persistent + inline note: "Only mark as Verified after actual
     verification. EduCompass does not issue certificates."
   - ShieldCheck header icon

3. `src/components/views/portfolio-view.tsx` — `PortfolioView()`
   - Fetches profile + projects + achievements + certifications (4 queries)
   - Sections: Introduction, Academic Background, Skills, Skills to
     Develop (amber chips), Projects, Certifications, Achievements, Career
     Interests
   - Add Project dialog (POST /api/projects) + project delete
   - "Download as PDF" button → window.print() with print:hidden styling
   - Privacy note + "Sign in to view your portfolio" when no profile
   - Parses technologies JSON-string field into chips
   - FileText header icon

4. `src/components/views/learning-roadmap-view.tsx` — `LearningRoadmapView()`
   - Fetches GET /api/profile
   - Built-in ROADMAP_TEMPLATES map (18 career fields × 4 stages:
     Foundation → Intermediate → Advanced → Specialization), each stage
     with description, skills chips, and estimated duration
   - Maps profile careerFields (labels) → template ids via CAREER_FIELDS
   - Vertical timeline with numbered emerald nodes
   - Desired skills highlighted as emerald chips within stages
   - No-profile prompt, no-career-fields prompt, disclaimer
   - MapPin header icon

5. `src/components/views/opportunities-view.tsx` — `OpportunitiesView()`
   - Fetches GET /api/external-resources (with ?resourceType filter)
   - Filter tabs: all / internship-portal / job-portal / skill-platform /
     career-resource
   - Grid of resource cards: type badge, verified badge, name, description,
     provider, category, last-verified date, "Visit Portal" button
     (target=_blank rel=noopener noreferrer)
   - Top notice: external portals, EduCompass does not own/control
   - Empty state, Briefcase header icon

## API endpoints used (all pre-existing)

- GET/POST /api/achievements, DELETE /api/achievements/[id]
- GET/POST /api/certifications, DELETE /api/certifications/[id]
- GET/POST /api/projects, DELETE /api/projects/[id]
- GET /api/profile
- GET /api/external-resources

## Conventions followed

- "use client" at top of every file
- Imports only from "@/components/ui/...", "lucide-react", "@/lib/utils",
  "@tanstack/react-query", "sonner"
- Emerald-600 primary, `rounded-2xl` cards, `gradient-text` headings
- Responsive: grid-cols-1 → sm:grid-cols-2 → lg:grid-cols-3
- Skeleton loading states + toast error handling
- Relative API paths only
- Empty states with icon + CTA where applicable

## Notes for downstream agents

- These views are not yet wired into `src/app/page.tsx` or any navigation.
  A separate integration task should add a tab/nav entry that renders each
  view based on the active route.
- The portfolio "Download as PDF" relies on the browser print dialog; a
  global print stylesheet may be added to `globals.css` later to hide the
  site header/footer during printing (currently handled with
  `print:hidden` utilities inline).
- The roadmap templates are intentionally simpler than the full
  career-path-engine and live inline in the view to keep the component
  self-contained as specified.
