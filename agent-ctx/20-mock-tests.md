# Task ID: 20 — Mock Tests System

**Agent:** Mock Tests System Agent
**Status:** ✅ Complete
**Files touched:**
- `src/lib/mock-tests-data.ts` (NEW — question banks + types)
- `src/components/views/mock-tests-view.tsx` (NEW — full wizard view)
- `src/lib/store.ts` (EDIT — added `"mocktests"` to `ViewName`)
- `src/app/page.tsx` (EDIT — import + case for `MockTestsView`)
- `src/components/site-header.tsx` (EDIT — added `ClipboardCheck` import + nav item after Exams)

## What was built
A complete free Mock Test / Practice Test system, fully client-side. 15 exams across 6 categories + a General Diagnostic card, 183 original questions, multi-step wizard (Choose Exam → Configure → Take Test → Results).

## Question counts per exam
| Exam | Questions | Required |
|------|-----------|----------|
| IELTS Academic | 16 | 15+ ✓ |
| TOEFL iBT | 15 | 15+ ✓ |
| PTE Academic | 12 | 12+ ✓ |
| Duolingo English Test | 12 | 12+ ✓ |
| SAT | 15 | 15+ ✓ |
| ACT | 12 | 12+ ✓ |
| GRE General | 15 | 15+ ✓ |
| GMAT | 12 | 12+ ✓ |
| UCAT | 12 | 12+ ✓ |
| MCAT | 12 | 12+ ✓ |
| German (TestDaF/DSH) | 10 | 10+ ✓ |
| Japanese (JLPT) | 10 | 10+ ✓ |
| Korean (TOPIK) | 10 | 10+ ✓ |
| Chinese (HSK) | 10 | 10+ ✓ |
| French (DELF/DALF) | 10 | 10+ ✓ |
| **TOTAL** | **183** | **170+** ✓ |

## Architecture decisions
- **Client-side only**: questions live in `src/lib/mock-tests-data.ts` as a static `Record<examId, MockQuestion[]>`. No DB, no API. This keeps the feature free and fast.
- **Difficulty filtering**: `filterByDifficulty()` narrows the pool by level (beginner → only beginner; intermediate → beginner+intermediate; exam-level → full pool).
- **Length handling**: `buildTestQuestions()` shuffles the (filtered) pool and slices to the target length (10/20/40/60). If the pool is smaller than the target, it cycles through shuffled copies — so a "Full-length 60q" test on a 10-question German pool will repeat questions in different orders.
- **State**: all test state (step, selected exam, config, questions, answers, flags, current index, timeLeft, startedAt, finishedAt) lives in the top-level `MockTestsView` component. Zustand is only used to navigate back to home.
- **Timer**: a 1-second `useEffect` interval decrements `timeLeft`. When it hits 0, `onSubmit()` is called (with a toast). Auto-submit also fires in exam mode when all questions are answered.
- **Two modes**: 
  - *Practice mode* (emerald): after selecting an answer it locks and shows correct/incorrect + explanation immediately. Palette cells turn green/red.
  - *Exam simulation* (amber): no per-question feedback; user can flag questions for review; answers only revealed at the end.
- **Results**: percentage with color-coded badge, section accuracy bars, topic accuracy bars (sorted ascending, weak topics <60% flagged amber), Focus Areas + Strengths summary cards, and a full per-question review with the user's answer, the correct answer, and the explanation. Actions: Retake / Try Another Exam / Back to Home.

## Lint status
`bun run lint` → **0 errors, 0 warnings** in my files. Dev server compiles cleanly.

## Notes for future agents
- If you add more exams, append to `EXAMS` and `QUESTION_BANK` in `src/lib/mock-tests-data.ts`. Each question MUST have a unique `id` per exam and a correct `correctIndex` (0-3).
- The icon field on `ExamMeta` is a string matched against the `ICON_MAP` in the view; add new lucide icons to that map if needed.
- The `filterByDifficulty` helper intentionally returns the full pool for `exam-level` so users get the full difficulty range — adjust if you want stricter filtering.
- The view is keyed by `view` in `page.tsx`'s `AnimatePresence`, so it fully remounts when the user navigates away and back — state is not preserved across navigation.
