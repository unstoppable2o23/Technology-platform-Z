"use client"

import { useEffect, useMemo, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"
import {
  ShieldCheck,
  School,
  GraduationCap,
  Trophy,
  Sparkles,
  Heart,
  Target,
  Wallet,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Plus,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"
import { useAppStore } from "@/lib/store"
import { CountryCombobox } from "@/components/country-combobox"
import {
  COUNTRY_PICKER_OPTIONS,
  GRADING_SYSTEMS,
  levelOptionsForCountry,
  boardOptionsForCountry,
  previousQualChain,
  subjectCatalogFor,
  countryNameFromCode,
  countryCodeFromName,
  OTHER_QUAL_OPTION,
  type QualSlot,
} from "@/lib/education-systems"
import {
  SKILL_CATEGORIES,
  PROFICIENCY_LEVELS,
  FIELD_OF_INTEREST_OPTIONS,
  ACTIVITY_OPTIONS,
  WORK_ORIENTATION_OPTIONS,
  WORK_STYLE_OPTIONS,
  CAREER_GOAL_CATEGORIES,
  INDUSTRY_OPTIONS,
  HIGHER_ED_PLAN_OPTIONS,
  QUALIFICATION_OPTIONS,
  BOARD_OPTIONS,
  EXAM_OPTIONS,
  STREAM_12_OPTIONS,
  COUNTRY_OPTIONS,
  ADMISSION_TIMELINE_OPTIONS,
  BUDGET_OPTIONS,
  DURATION_OPTIONS,
  STUDY_MODE_OPTIONS,
  STUDY_DESTINATION_OPTIONS,
  LEVEL_TO_LEGACY_GRADE,
  resolveAcademicBackground,
  budgetPreferenceToLegacy,
  buildAcademicRecords,
  type EducationLevel,
  type PrevQualForm,
} from "@/lib/unified-profile-config"
import { resolveInternationalBackground } from "@/lib/education-systems"

const STEPS = [
  { id: 0, title: "Personal Information", icon: ShieldCheck, why: "Where you study shapes everything — we adapt the whole form to your country." },
  { id: 1, title: "Your Education", icon: School, why: "Your country's own terminology and education level — the form adapts to it." },
  { id: 2, title: "Academic History", icon: GraduationCap, why: "Your previous qualifications and current studies, in your country's terms." },
  { id: 3, title: "Subjects & Strengths", icon: Trophy, why: "Subjects you actually study, plus strengths that shape recommendations." },
  { id: 4, title: "Skills & Abilities", icon: Sparkles, why: "Your current skills help us avoid recommending things you already know." },
  { id: 5, title: "Interests & Personality", icon: Heart, why: "Interests keep your recommendations aligned with what you enjoy." },
  { id: 6, title: "Career Aspirations", icon: Target, why: "Goals let us chart a realistic path — even if you're still deciding." },
  { id: 7, title: "Study Preferences", icon: Wallet, why: "Budget, duration and mode keep recommendations practical and affordable." },
]

/** Stages the student may skip entirely (nothing there is required). */
const SKIPPABLE_STEPS = new Set([4, 6, 7])

const EMPLOYMENT_TYPE_OPTIONS = ["Full-time", "Part-time", "Internship", "Freelance", "Contract", "Self-employed", "No preference"]
const WORK_ARRANGEMENT_OPTIONS = ["Remote", "Hybrid", "On-site", "Flexible", "No preference"]
const LEARNING_MODE_OPTIONS = ["Online learning", "Offline/Classroom", "Hybrid learning", "Self-paced", "Live instructor-led", "University degree", "Professional certification", "No preference"]

type FormData = Record<string, any>

const INITIAL_DATA: FormData = {
  // Stage 1 — Personal Information
  phone: "",
  preferredChannel: "WhatsApp",
  dateOfBirth: "",
  gender: "",
  country: "",
  educationCountry: "",
  previousEducationCountry: "",
  preferredLanguage: "",
  state: "",
  city: "",
  parentName: "",
  parentRelationship: "",
  parentPhone: "",
  parentEmail: "",
  parentInvolved: "",
  // Stage 2 — Your Education
  educationLevel: "" as EducationLevel | "",
  educationStatus: "",
  schoolName: "",
  educationBoard: "",
  schoolCity: "",
  currentSubjects: [] as string[],
  intendedStream11: "",
  // Stage 3 — Academic History (international, country-adaptive)
  prevQuals: [] as PrevQualForm[],
  currentGradingScale: "",
  currentCity: "",
  currentStateProvince: "",
  class10Year: "",
  class10Percentage: "",
  class10Board: "",
  class10SubjectMarks: {} as Record<string, string>,
  // Stage 3 — current education (adaptive)
  stream12: "",
  marks11Overall: "",
  marks12Overall: "",
  yearOfCompletion12: "",
  entranceExams: [] as string[],
  preferredUGCourses: [] as string[],
  diplomaSpecialization: "",
  diplomaInstitution: "",
  diplomaDuration: "",
  diplomaSemester: "",
  diplomaPerformance: "",
  diplomaCompleted: "pursuing",
  diplomaProjects: "",
  collegeName: "",
  degree: "",
  specialization: "",
  ugYear: "",
  ugSemester: "",
  prevSemesterMarks: "",
  cgpa: "",
  backlogs: "",
  ugProjects: "",
  internships: "",
  certificationsHeld: "",
  gradYear: "",
  nextStep: "",
  ugQualification: "",
  ugInstitution: "",
  ugSpecialization: "",
  ugResult: "",
  pgDegree: "",
  pgInstitution: "",
  pgSpecialization: "",
  pgPerformance: "",
  researchProjects: "",
  workExperienceYears: "",
  doctoralDegree: "",
  doctoralInstitution: "",
  doctoralCompleted: "pursuing",
  highestQualification: "",
  highestInstitution: "",
  highestGradYear: "",
  highestPerformance: "",
  employmentStatus: "",
  workExperience: "",
  industryRole: "",
  // Stage 4 — Subjects & Strengths
  favoriteSubjects: [] as string[],
  strongestSubjects: [] as string[],
  weakSubjects: [] as string[],
  academicAchievements: "",
  learningStylePreference: "",
  customSubjectInput: "",
  // Stage 5 — Skills & Abilities
  skills: [] as string[],
  skillLevels: {} as Record<string, string>,
  desiredSkills: [] as string[],
  customSkillInput: "",
  projectsSummary: "",
  internshipsSummary: "",
  certificationsSummary: "",
  practicalExperience: "",
  // Stage 6 — Interests & Personality
  careerFields: [] as string[],
  activitiesEnjoyed: [] as string[],
  workOrientation: "",
  workStyle: "",
  fieldsToExplore: "",
  // Stage 7 — Career Aspirations
  careerGoals: [] as string[],
  customGoalInput: "",
  dreamRole: "",
  preferredIndustries: [] as string[],
  preferredQualification: "",
  shortTermGoals: "",
  longTermGoals: "",
  higherEdPlans: "",
  careerMotivations: [] as string[],
  careerUndecided: false,
  // Stage 8 — Study Preferences
  budgetPreference: "",
  preferredDuration: "",
  studyDestination: "",
  targetCountries: [] as string[],
  preferredMode: "",
  preferredEmploymentTypes: [] as string[],
  preferredWorkArrangements: [] as string[],
  preferredLearningModes: [] as string[],
  scholarshipNeeded: "",
  admissionTimeline: "",
  financialConstraints: "",
  universityTier: "",
  intakeTerm: "",
}

const CAREER_MOTIVATION_OPTIONS = [
  "High earning potential",
  "Job stability",
  "International opportunities",
  "Entrepreneurship",
  "Research",
  "Remote work",
  "Social impact",
  "Professional growth",
  "Still exploring",
]

/** Free-form qualification slots a graduate / working professional can add. */
const FREE_SLOT_DEFS: Record<string, QualSlot> = {
  "free-secondary": {
    key: "free-secondary",
    sectionLabel: "School / Secondary qualification",
    hint: "Any secondary-school qualification, from any country.",
    stage: "lower-secondary",
    quals: ["Class 10 (CBSE)", "Class 10 (ICSE)", "Secondary School Certificate (SSC)", "GCSE", "High School Diploma", "O Levels", "Realschulabschluss / Mittlere Reife", "Year 10 Certificate", OTHER_QUAL_OPTION],
    defaultGrading: "percentage",
  },
  "free-upper": {
    key: "free-upper",
    sectionLabel: "Upper secondary / university-entry qualification",
    hint: "Class 12, A-levels, High School Diploma, Abitur and equivalents.",
    stage: "upper-secondary",
    quals: ["Class 12 (CBSE)", "Higher Secondary Certificate (HSC)", "A-levels", "BTEC Level 3", "IB Diploma", "High School Diploma", "Abitur", "Year 12 Certificate (HSC/VCE/QCE/WACE/SACE/TCE)", "Ontario Secondary School Diploma (OSSD)", OTHER_QUAL_OPTION],
    defaultGrading: "percentage",
  },
  "free-diploma": {
    key: "free-diploma",
    sectionLabel: "Diploma / Vocational qualification",
    hint: "Polytechnic, BTEC, CEGEP, VET/TAFE, Ausbildung and equivalents.",
    stage: "diploma",
    quals: ["Diploma", "BTEC", "Associate Degree", "Ausbildung", "VET / TAFE Certificate", OTHER_QUAL_OPTION],
    defaultGrading: "percentage",
  },
  "free-ug": {
    key: "free-ug",
    sectionLabel: "Bachelor's degree",
    hint: "Your undergraduate qualification.",
    stage: "undergraduate",
    quals: ["B.Tech", "B.E.", "B.Sc", "B.Com", "B.A.", "BBA", "BCA", "MBBS", "LLB", "BA (UK/US)", "BSc (UK/US)", "BEng", OTHER_QUAL_OPTION],
    defaultGrading: "cgpa10",
  },
  "free-pg": {
    key: "free-pg",
    sectionLabel: "Master's degree",
    hint: "Your postgraduate qualification.",
    stage: "postgraduate",
    quals: ["M.Tech", "M.Sc", "M.A.", "MBA", "M.Com", "MSc (UK/US)", "MA (UK/US)", "MBA (International)", OTHER_QUAL_OPTION],
    defaultGrading: "cgpa10",
  },
  "free-phd": {
    key: "free-phd",
    sectionLabel: "Doctorate",
    hint: "PhD or other doctoral qualification.",
    stage: "doctoral",
    quals: ["PhD", "Other doctorate", OTHER_QUAL_OPTION],
    defaultGrading: "custom",
  },
  "free-other": {
    key: "free-other",
    sectionLabel: "Professional / other qualification",
    hint: "Professional certifications and other qualifications.",
    stage: "professional",
    quals: ["Professional qualification", "Chartered certification", OTHER_QUAL_OPTION],
    defaultGrading: "custom",
  },
}

function draftKey(userId?: string) {
  return `educompass-onboarding-draft${userId ? `-${userId}` : ""}`
}

export function OnboardingDialog({
  open,
  onClose,
  onComplete,
}: {
  open: boolean
  onClose: () => void
  onComplete: () => void
}) {
  const session = useAppStore((s) => s.session)
  const [step, setStep] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [restored, setRestored] = useState(false)
  const [data, setData] = useState<FormData>(INITIAL_DATA)

  // ---- Draft persistence (resume after logout / interruption) ------------
  // Restore once when the dialog opens: existing server profile first
  // (migration / re-open), then any newer local draft on top.
  useEffect(() => {
    if (!open || restored) return
    setRestored(true)
    let cancelled = false
    const load = async () => {
      let base: FormData = { ...INITIAL_DATA }
      try {
        const r = await fetch("/api/profile")
        if (r.ok) {
          const d = await r.json()
          const p = d?.profile
          if (p) {
            base = {
              ...base,
              phone: p.phone || "",
              dateOfBirth: p.dateOfBirth || "",
              gender: p.gender || "",
              country: p.country || "",
              educationCountry: p.educationCountry || countryCodeFromName(p.country || "") || "",
              previousEducationCountry: p.previousEducationCountry || "",
              preferredLanguage: p.preferredLanguage || "",
              state: p.state || "",
              city: p.city || "",
              parentName: p.parentName ?? base.parentName,
              schoolName: p.schoolName || p.institution || "",
              educationBoard: p.educationBoard || "",
              favoriteSubjects: p.favoriteSubjects || [],
              strongestSubjects: p.strongestSubjects || [],
              weakSubjects: p.weakSubjects || [],
              skills: p.skills || [],
              skillLevels: p.skillLevels || {},
              desiredSkills: p.desiredSkills || [],
              careerFields: p.careerFields || p.interests || [],
              activitiesEnjoyed: p.activitiesEnjoyed || [],
              careerGoals: p.careerGoals || [],
              preferredIndustries: p.preferredIndustries || [],
              preferredQualification: p.preferredQualification || p.targetLevel || "",
              dreamRole: p.dreamRole || "",
              careerUndecided: p.careerUndecided === true,
              budgetPreference: p.budgetPreference && p.budgetPreference !== "any" ? p.budgetPreference : "",
              preferredDuration: p.preferredDuration && p.preferredDuration !== "any" ? p.preferredDuration : "",
              preferredMode: p.preferredMode && p.preferredMode !== "any" ? p.preferredMode : "",
              studyDestination: p.studyDestination || "",
              targetCountries: Array.isArray(p.targetCountries) ? p.targetCountries : [],
            }
          }
        }
      } catch {
        // guests / offline — start fresh
      }
      try {
        const raw = window.localStorage.getItem(draftKey(session?.id))
        if (raw) {
          const draft = JSON.parse(raw)
          if (draft && typeof draft === "object") {
            base = { ...base, ...draft, class10SubjectMarks: draft.class10SubjectMarks || {} }
          }
        }
      } catch {
        // ignore malformed drafts
      }
      if (!cancelled) setData(base)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [open, restored, session?.id])

  // Auto-save the draft on every change (cheap — small object).
  useEffect(() => {
    if (!open || !restored) return
    try {
      window.localStorage.setItem(draftKey(session?.id), JSON.stringify(data))
    } catch {
      // storage full / private mode — resume just won't be available
    }
  }, [data, open, restored, session?.id])

  const update = (key: string, value: any) => {
    setData((prev) => ({ ...prev, [key]: value }))
  }

  const toggleArrayItem = (key: string, item: string) => {
    setData((prev) => {
      const arr = prev[key] as string[]
      return {
        ...prev,
        [key]: arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item],
      }
    })
  }

  const progress = ((step + 1) / STEPS.length) * 100
  const isSchoolStudent =
    data.educationLevel === "school-9" || data.educationLevel === "school-10" || data.educationLevel === "school-11-12"

  // ---- International adaptivity (country FIRST) ---------------------------
  // The education country drives level terminology, boards, qualification
  // chains, grading systems and subject catalogues.
  const eduCountry = data.educationCountry || countryCodeFromName(data.country) || data.country || ""
  const countryLevels = useMemo(() => levelOptionsForCountry(eduCountry), [eduCountry])
  const countryBoards = useMemo(() => boardOptionsForCountry(eduCountry), [eduCountry])
  const qualChain = useMemo(
    () => previousQualChain(eduCountry, data.educationLevel),
    [eduCountry, data.educationLevel]
  )
  const subjectCatalog = useMemo(
    () =>
      subjectCatalogFor({
        level: data.educationLevel,
        stream: data.stream12 || data.intendedStream11,
        // Degree AND specialization both feed the family matcher —
        // "BSc" + "Computer Science" resolves to the CS subject set.
        degree: [data.degree, data.specialization, data.pgDegree, data.pgSpecialization, data.diplomaSpecialization]
          .filter(Boolean)
          .join(" "),
      }),
    [data.educationLevel, data.stream12, data.intendedStream11, data.degree, data.specialization, data.pgDegree, data.pgSpecialization, data.diplomaSpecialization]
  )
  const isIndia = eduCountry === "IN" || eduCountry.toLowerCase() === "india"

  // Keep the previous-qualification forms in sync with the chain: entries are
  // keyed by slot key so answers survive chain changes (e.g. country switch).
  useEffect(() => {
    if (!open || !restored) return
    const chainKeys = new Set(qualChain.map((s) => s.key))
    setData((prev) => {
      const kept = (prev.prevQuals || []).filter(
        (q: PrevQualForm) => chainKeys.has(q.key) || q.key.startsWith("free-")
      )
      const missing = qualChain.filter(
        (slot) => !kept.some((q: PrevQualForm) => q.key === slot.key)
      )
      if (missing.length === 0 && kept.length === (prev.prevQuals || []).length) return prev
      const initialized: PrevQualForm[] = missing.map((slot) => ({
        key: slot.key,
        qualification: "",
        country: eduCountry,
        gradingScale: slot.defaultGrading,
        subjects: [],
        skipped: false,
      }))
      return { ...prev, prevQuals: [...kept, ...initialized] }
    })
  }, [open, restored, qualChain, eduCountry])

  const updatePrevQual = (idx: number, patch: Partial<PrevQualForm>) => {
    setData((prev) => ({
      ...prev,
      prevQuals: (prev.prevQuals || []).map((q: PrevQualForm, i: number) =>
        i === idx ? { ...q, ...patch } : q
      ),
    }))
  }

  const addFreeQual = (slot: QualSlot) => {
    setData((prev) => ({
      ...prev,
      prevQuals: [
        ...(prev.prevQuals || []),
        {
          key: `free-${slot.key}`,
          qualification: "",
          country: eduCountry,
          gradingScale: slot.defaultGrading,
          subjects: [],
          skipped: false,
        } as PrevQualForm,
      ],
    }))
  }

  const removePrevQual = (idx: number) => {
    setData((prev) => ({
      ...prev,
      prevQuals: (prev.prevQuals || []).filter((_: PrevQualForm, i: number) => i !== idx),
    }))
  }

  // ---- Validation (light-touch: only what recommendations truly need) ----
  const canProceed = () => {
    switch (step) {
      case 0: // Personal — education country FIRST + contact
        return (
          !!data.educationCountry &&
          data.phone.replace(/\D/g, "").length >= 10
        )
      case 1: // Your Education — country-specific level (+ school basics)
        if (!data.educationLevel) return false
        if (isSchoolStudent) return !!data.schoolName && !!data.educationBoard
        return true
      case 2: {
        // Academic History — previous quals + the current stage identity
        const required = (data.prevQuals || []).filter(
          (q: PrevQualForm) =>
            !q.skipped &&
            !qualChain.find((s) => s.key === q.key)?.skippable
        )
        const requiredFilled = required.every((q: PrevQualForm) => !!q.qualification)
        if (!requiredFilled) return false
        switch (data.educationLevel) {
          case "school-9":
          case "school-10":
            return true
          case "school-11-12":
            // Streams are an Indian concept; international students may leave blank
            return isIndia ? !!data.stream12 : true
          case "diploma":
            return !!data.diplomaSpecialization
          case "undergraduate":
            return !!data.degree
          case "postgraduate":
            return !!data.pgDegree
          case "doctoral":
            return !!data.doctoralDegree
          case "graduate-working":
            return (
              !!data.highestQualification ||
              (data.prevQuals || []).some((q: PrevQualForm) => !q.skipped && !!q.qualification)
            )
          default:
            return true
        }
      }
      case 3: // Subjects & Strengths — favourite subjects drive recommendations
        return data.favoriteSubjects.length > 0
      case 4: // Skills — optional
        return true
      case 5: // Interests — at least one field
        return data.careerFields.length > 0
      case 6: // Career — optional by design (undecided is a valid answer)
        return true
      case 7: // Study preferences — defaults allowed
        return true
      default:
        return true
    }
  }

  const handleNext = () => {
    if (step < STEPS.length - 1) {
      setStep(step + 1)
      window.scrollTo({ top: 0, behavior: "smooth" })
    } else {
      handleSubmit()
    }
  }

  const handleBack = () => {
    if (step > 0) setStep(step - 1)
  }

  const handleSkip = () => {
    // Optional stages — advance without answering anything
    if (step < STEPS.length - 1) {
      setStep(step + 1)
      window.scrollTo({ top: 0, behavior: "smooth" })
    } else {
      handleSubmit()
    }
  }

  // ---- Submit: ONE payload that feeds every feature ------------------------
  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      const academicRecords = buildAcademicRecords({
        educationLevel: data.educationLevel,
        // ---- International (country-aware) academic history ----
        educationCountry: eduCountry,
        prevQuals: data.prevQuals,
        currentCountry: eduCountry,
        // Non-Indian students see their country's level terminology on the
        // current record ("High School (Grades 11–12)"); India keeps the
        // stream-based "Class 12 — Science PCM" label.
        currentLevelLabel: isIndia
          ? ""
          : countryLevels.find((l) => l.id === data.educationLevel)?.label || "",
        currentCity: data.currentCity || data.schoolCity,
        currentStateProvince: data.currentStateProvince,
        currentGradingScale: data.currentGradingScale || undefined,
        doctoralDegree: data.doctoralDegree,
        doctoralInstitution: data.doctoralInstitution,
        doctoralCompleted: data.doctoralCompleted === "completed",
        // ---- Legacy India flat fields (kept for drafts saved pre-upgrade) ----
        class10Year: data.class10Year,
        class10Percentage: data.class10Percentage,
        class10Board: data.class10Board,
        class10SubjectMarks: data.class10SubjectMarks,
        schoolName: data.schoolName,
        educationBoard: data.educationBoard,
        currentYear:
          data.educationStatus === "completed"
            ? "Completed"
            : data.educationStatus === "awaiting-results"
              ? "Awaiting results"
              : "",
        currentSubjects: data.currentSubjects,
        stream12: data.stream12,
        marks12Overall: data.marks12Overall,
        yearOfCompletion12: data.yearOfCompletion12,
        diplomaSpecialization: data.diplomaSpecialization,
        diplomaInstitution: data.diplomaInstitution,
        diplomaSemester: data.diplomaSemester,
        diplomaPerformance: data.diplomaPerformance,
        diplomaCompleted: data.diplomaCompleted === "completed",
        collegeName: data.collegeName,
        degree: data.degree,
        specialization: data.specialization,
        ugYear: data.ugYear,
        cgpa: data.cgpa,
        gradYear: data.gradYear,
        // UG students reaching this onboarding are current students; graduates
        // pick the "graduate-working" level instead.
        ugCompleted: false,
        ugQualification: data.ugQualification,
        ugInstitution: data.ugInstitution,
        ugSpecialization: data.ugSpecialization,
        ugResult: data.ugResult,
        pgDegree: data.pgDegree,
        pgInstitution: data.pgInstitution,
        pgSpecialization: data.pgSpecialization,
        pgPerformance: data.pgPerformance,
        highestQualification: data.highestQualification,
        highestInstitution: data.highestInstitution,
        highestGradYear: data.highestGradYear,
        highestPerformance: data.highestPerformance,
      })

      const academicBackground =
        data.educationLevel === "school-11-12" && !isIndia
          ? resolveInternationalBackground(data.educationLevel, data.stream12, data.currentSubjects)
          : resolveAcademicBackground(data.educationLevel, data.stream12)
      const gpaOrScores =
        data.cgpa || data.marks12Overall || data.class10Percentage ||
        data.pgPerformance || data.highestPerformance || data.diplomaPerformance || ""

      // Degree / institution mirror the LATEST stage for the engines
      const latestDegree =
        data.degree ||
        data.pgDegree ||
        (data.diplomaSpecialization ? `Diploma — ${data.diplomaSpecialization}` : "") ||
        data.highestQualification ||
        ""
      const latestInstitution =
        data.collegeName || data.pgInstitution || data.diplomaInstitution || data.highestInstitution || data.schoolName || ""
      const careerStatus =
        data.educationLevel === "graduate-working" ? "Working Professional" : "Student"

      const achievements = (data.academicAchievements || "")
        .split(/[,\n]/)
        .map((s: string) => s.trim())
        .filter(Boolean)

      const preferredModePayload: Record<string, string> = {}
      if (data.preferredEmploymentTypes.length > 0) {
        preferredModePayload.preferredEmploymentTypes = JSON.stringify(data.preferredEmploymentTypes)
      }
      if (data.preferredWorkArrangements.length > 0) {
        preferredModePayload.preferredWorkArrangements = JSON.stringify(data.preferredWorkArrangements)
      }
      if (data.preferredLearningModes.length > 0) {
        preferredModePayload.preferredLearningModes = JSON.stringify(data.preferredLearningModes)
      }

      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // ---- Unified profile (the single source of truth) ----
          academicBackground,
          degree: latestDegree,
          specialization: data.specialization || data.pgSpecialization || data.ugSpecialization || "",
          streamSubcategory: data.stream12 || "",
          institution: latestInstitution,
          currentYear: data.ugYear || data.diplomaSemester || "",
          graduationYear: data.gradYear || data.yearOfCompletion12 || data.highestGradYear || "",
          careerStatus,
          academicRecords,
          favoriteSubjects: data.favoriteSubjects,
          strongestSubjects: data.strongestSubjects,
          weakSubjects: data.weakSubjects,
          academicAchievements: achievements,
          skills: data.skills,
          skillLevels: data.skillLevels,
          desiredSkills: data.desiredSkills,
          interests: data.careerFields,
          topInterests: data.careerFields.slice(0, 5),
          careerFields: data.careerFields,
          careerGoals: data.careerGoals,
          careerMotivations: data.careerMotivations,
          activitiesEnjoyed: data.activitiesEnjoyed,
          fieldsToExplore: (data.fieldsToExplore || "").split(",").map((s: string) => s.trim()).filter(Boolean),
          preferredIndustries: data.preferredIndustries,
          coursesConsidering: data.preferredUGCourses,
          preferredMode: data.preferredMode || "any",
          preferredDuration: data.preferredDuration || "any",
          budgetPreference: data.budgetPreference || "any",
          learningStylePreference: data.learningStylePreference,
          workOrientation: data.workOrientation,
          workStyle: data.workStyle,
          dreamRole: data.dreamRole,
          preferredQualification: data.preferredQualification,
          shortTermGoals: data.shortTermGoals,
          longTermGoals: data.longTermGoals,
          higherEdPlans: data.higherEdPlans,
          careerUndecided: data.careerUndecided,
          scholarshipNeeded: data.scholarshipNeeded === "yes",
          financialConstraints: data.financialConstraints,
          admissionTimeline: data.admissionTimeline,
          employmentStatus: data.employmentStatus,
          workExperience: data.workExperience || data.workExperienceYears,
          industryRole: data.industryRole,
          dateOfBirth: data.dateOfBirth,
          gender: data.gender,
          country: data.country || countryNameFromCode(eduCountry),
          educationCountry: eduCountry,
          previousEducationCountry: data.previousEducationCountry || "",
          educationSystem: data.educationBoard || "",
          preferredLanguage: data.preferredLanguage,
          city: data.city,
          state: data.state,
          phone: data.phone,
          // ---- Legacy mirrors (dashboard, counsellor & smart-rec engines) ----
          educationLevel: LEVEL_TO_LEGACY_GRADE[data.educationLevel] || "",
          currentQualification: gpaOrScores,
          fieldOfInterest: data.careerFields[0] || "",
          budgetRange: data.budgetPreference ? budgetPreferenceToLegacy(data.budgetPreference) : "",
          preferredChannel: data.preferredChannel,
          currentGrade: LEVEL_TO_LEGACY_GRADE[data.educationLevel] || "",
          schoolName: data.schoolName,
          educationBoard: data.educationBoard || data.class10Board,
          gpaOrScores,
          parentName: data.parentName,
          parentRelationship: data.parentRelationship,
          parentPhone: data.parentPhone,
          parentEmail: data.parentEmail,
          parentInvolved: data.parentInvolved,
          targetLevel: data.preferredQualification,
          intendedField: data.careerFields[0] || "",
          examsPlanned: JSON.stringify(data.entranceExams),
          studyDestination: data.studyDestination,
          targetCountries: JSON.stringify(data.targetCountries),
          universityTier: data.universityTier,
          intakeTerm: data.intakeTerm,
          budgetTotal: data.budgetPreference ? budgetPreferenceToLegacy(data.budgetPreference) : "",
          fundingMechanism: data.scholarshipNeeded === "yes" ? "Scholarship" : "",
          extracurriculars: data.academicAchievements,
          careerObjective: data.higherEdPlans || "",
          onboardingComplete: true,
          ...preferredModePayload,
        }),
      })
      if (!res.ok) throw new Error("Failed to save profile")
      // Clear the draft — the profile now lives in the database
      try {
        window.localStorage.removeItem(draftKey(session?.id))
      } catch {}
      toast.success("Profile complete! Your dashboard is ready.")
      onComplete()
    } catch {
      toast.error("Something went wrong. Please try again.")
    }
    setSubmitting(false)
  }

  const StepIcon = STEPS[step].icon

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto scroll-thin sm:max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <StepIcon className="h-6 w-6" />
            </div>
            <div className="flex-1">
              <DialogTitle className="flex flex-wrap items-center gap-2 text-xl">
                {STEPS[step].title}
                {SKIPPABLE_STEPS.has(step) && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                    Optional
                  </span>
                )}
              </DialogTitle>
              <DialogDescription>
                Complete Student Profile · Step {step + 1} of {STEPS.length}
              </DialogDescription>
            </div>
          </div>
          <Progress value={progress} className="mt-4 h-2" />
          <p className="pt-1 text-xs text-muted-foreground">{STEPS[step].why}</p>
        </DialogHeader>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="space-y-4 pt-2"
          >
            {/* ===== STAGE 1: Personal Information ===== */}
            {step === 0 && (
              <div className="space-y-4">
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-muted-foreground">
                  <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-emerald-600" />
                  Your data is encrypted and never shared with third parties. We use it only to personalize your university and career recommendations.
                </div>
                {/* STEP 1 — education country FIRST: everything adapts to it */}
                <div className="space-y-1.5">
                  <Label>Where are you currently studying? <span className="text-destructive">*</span></Label>
                  <p className="text-xs text-muted-foreground">
                    Your education country decides the qualifications, boards, grading systems and subjects you'll see — in your country's own terminology.
                  </p>
                  <CountryCombobox
                    value={data.educationCountry}
                    onChange={(v) => update("educationCountry", v)}
                    countries={COUNTRY_PICKER_OPTIONS}
                    ariaLabel="Country of current education"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>
                      Country of Residence
                      {" "}<span className="text-[11px] font-normal text-muted-foreground">(if different)</span>
                    </Label>
                    <Select value={data.country} onValueChange={(v) => update("country", v)}>
                      <SelectTrigger><SelectValue placeholder="Same as education country" /></SelectTrigger>
                      <SelectContent className="max-h-64 scroll-thin">
                        {COUNTRY_PICKER_OPTIONS.map((c) => (
                          <SelectItem key={c.code} value={c.name}>{c.flagEmoji} {c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>
                      Previous Education Country
                      {" "}<span className="text-[11px] font-normal text-muted-foreground">(if different)</span>
                    </Label>
                    <Select value={data.previousEducationCountry} onValueChange={(v) => update("previousEducationCountry", v)}>
                      <SelectTrigger><SelectValue placeholder="Same as current" /></SelectTrigger>
                      <SelectContent className="max-h-64 scroll-thin">
                        {COUNTRY_PICKER_OPTIONS.map((c) => (
                          <SelectItem key={`prev-${c.code}`} value={c.code}>{c.flagEmoji} {c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">Studied in a different country before? Add it here.</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="prefLang">Preferred Language <span className="text-[11px] font-normal text-muted-foreground">(optional)</span></Label>
                    <Input id="prefLang" placeholder="e.g., English, Hindi, German" value={data.preferredLanguage} onChange={(e) => update("preferredLanguage", e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Gender <span className="text-[11px] font-normal text-muted-foreground">(optional)</span></Label>
                    <Select value={data.gender} onValueChange={(v) => update("gender", v)}>
                      <SelectTrigger><SelectValue placeholder="Select (optional)" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Female">Female</SelectItem>
                        <SelectItem value="Male">Male</SelectItem>
                        <SelectItem value="Non-binary">Non-binary</SelectItem>
                        <SelectItem value="Prefer not to say">Prefer not to say</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="phone">Phone Number <span className="text-destructive">*</span></Label>
                    <Input id="phone" placeholder="+91 98765 43210 / +1 555 123 4567" value={data.phone} onChange={(e) => update("phone", e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Full Name</Label>
                    <Input value={session?.name || ""} disabled className="bg-muted/50" />
                    <p className="text-[11px] text-muted-foreground">From your account — no need to re-enter.</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dob">Date of Birth / Age</Label>
                    <Input id="dob" placeholder="DD/MM/YYYY or 16 years" value={data.dateOfBirth} onChange={(e) => update("dateOfBirth", e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="state">State / Province / Region</Label>
                    <Input id="state" placeholder="e.g., Maharashtra, California, Bavaria" value={data.state} onChange={(e) => update("state", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="city">City <span className="text-[11px] font-normal text-muted-foreground">(of residence)</span></Label>
                    <Input id="city" placeholder="e.g., Pune, Manchester, Munich" value={data.city} onChange={(e) => update("city", e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Preferred Communication Channel</Label>
                  <Select value={data.preferredChannel} onValueChange={(v) => update("preferredChannel", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="WhatsApp">WhatsApp</SelectItem>
                      <SelectItem value="SMS">SMS</SelectItem>
                      <SelectItem value="Email">Email</SelectItem>
                      <SelectItem value="Call">Phone Call</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <details className="rounded-lg border p-3">
                  <summary className="cursor-pointer text-sm font-medium">Parent / Guardian details <span className="text-xs font-normal text-muted-foreground">(optional)</span></summary>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="parentName">Parent / Guardian Full Name</Label>
                      <Input id="parentName" placeholder="e.g., Rajesh Kumar" value={data.parentName} onChange={(e) => update("parentName", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Relationship</Label>
                      <Select value={data.parentRelationship} onValueChange={(v) => update("parentRelationship", v)}>
                        <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Father">Father</SelectItem>
                          <SelectItem value="Mother">Mother</SelectItem>
                          <SelectItem value="Guardian">Guardian</SelectItem>
                          <SelectItem value="Sibling">Sibling</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="parentPhone">Parent Contact Number</Label>
                      <Input id="parentPhone" placeholder="+91 98765 43210" value={data.parentPhone} onChange={(e) => update("parentPhone", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="parentEmail">Parent Email Address</Label>
                      <Input id="parentEmail" type="email" placeholder="parent@example.com" value={data.parentEmail} onChange={(e) => update("parentEmail", e.target.value)} />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label>Are parents actively involved in the planning process?</Label>
                      <Select value={data.parentInvolved} onValueChange={(v) => update("parentInvolved", v)}>
                        <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="yes">Yes — parents are the primary decision-makers</SelectItem>
                          <SelectItem value="somewhat">Somewhat — we decide together</SelectItem>
                          <SelectItem value="no">No — I make my own decisions</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </details>
              </div>
            )}

            {/* ===== STAGE 2: Your Education (country-aware) ===== */}
            {step === 1 && (
              <div className="space-y-4">
                <InfoNote
                  text={`Education country: ${countryNameFromCode(eduCountry) || "—"} · You are seeing the qualifications, boards and grading systems used in your country's education system.`}
                />
                <div className="space-y-1.5">
                  <Label>What is your current education status? <span className="text-destructive">*</span></Label>
                  <p className="text-xs text-muted-foreground">
                    The options below use {countryNameFromCode(eduCountry) || "your country"}'s terminology — the rest of the form adapts to this answer.
                  </p>
                  <Select value={data.educationLevel} onValueChange={(v) => update("educationLevel", v)}>
                    <SelectTrigger><SelectValue placeholder="Select your current education status" /></SelectTrigger>
                    <SelectContent className="max-h-72 scroll-thin">
                      {countryLevels.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.label} — {o.desc}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Current Study Status</Label>
                  <Select value={data.educationStatus} onValueChange={(v) => update("educationStatus", v)}>
                    <SelectTrigger><SelectValue placeholder="Select your current status" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="studying">Currently studying</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="awaiting-results">Awaiting results</SelectItem>
                      <SelectItem value="break">Taking a break</SelectItem>
                      <SelectItem value="not-enrolled">Not currently enrolled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>
                      {isSchoolStudent ? "Current School Name" : "Most Recent School (if relevant)"}
                      {isSchoolStudent && <span className="text-destructive"> *</span>}
                    </Label>
                    <Input placeholder="e.g., Delhi Public School / Kings College School / Lincoln High" value={data.schoolName} onChange={(e) => update("schoolName", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>
                      Board / Curriculum / System
                      {isSchoolStudent && <span className="text-destructive"> *</span>}
                    </Label>
                    <Select value={data.educationBoard} onValueChange={(v) => update("educationBoard", v)}>
                      <SelectTrigger><SelectValue placeholder="Select board / curriculum" /></SelectTrigger>
                      <SelectContent className="max-h-64 scroll-thin">
                        {(countryBoards.length > 0 ? countryBoards : BOARD_OPTIONS).map((b) => (
                          <SelectItem key={b} value={b}>{b}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">Options shown for {countryNameFromCode(eduCountry) || "your country"}.</p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="schoolCity">School City / Location <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
                  <Input id="schoolCity" placeholder="e.g., New Delhi, Manchester, Austin" value={data.schoolCity} onChange={(e) => update("schoolCity", e.target.value)} />
                </div>
                {(data.educationLevel === "school-9" || data.educationLevel === "school-10") && (
                  <div className="space-y-1.5">
                    <Label>
                      {isIndia
                        ? "Potential Stream Preference for Class 11"
                        : "Subject / pathway preference for your next stage"}
                      {" "}
                      <span className="text-xs font-normal text-muted-foreground">(optional)</span>
                    </Label>
                    {isIndia ? (
                      <Select value={data.intendedStream11} onValueChange={(v) => update("intendedStream11", v)}>
                        <SelectTrigger><SelectValue placeholder="Which stream are you considering?" /></SelectTrigger>
                        <SelectContent>
                          {STREAM_12_OPTIONS.map((s) => (
                            <SelectItem key={s} value={s}>{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        placeholder="e.g., Sciences, Business, Humanities, Arts, undecided"
                        value={data.intendedStream11}
                        onChange={(e) => update("intendedStream11", e.target.value)}
                      />
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ===== STAGE 3: Academic History (dynamic previous quals + current) ===== */}
            {step === 2 && (
              <div className="space-y-5">
                {!data.educationLevel ? (
                  <p className="text-sm text-muted-foreground">Please select your education level in the previous step first.</p>
                ) : (
                  <>
                    {/* ---- PREVIOUS EDUCATION (country + level adaptive) ---- */}
                    {(qualChain.length > 0 ||
                      (data.prevQuals || []).some((q: PrevQualForm) => q.key.startsWith("free-"))) && (
                      <div className="space-y-3">
                        <div>
                          <p className="text-sm font-semibold">Previous Education</p>
                          <p className="text-xs text-muted-foreground">
                            The qualifications you completed before your current level — asked in{" "}
                            {countryNameFromCode(eduCountry) || "your country"}'s terminology. Each qualification
                            is saved as its own academic record with its original grading system.
                          </p>
                        </div>
                        {(data.prevQuals || []).map((q: PrevQualForm, idx: number) => {
                          const slot =
                            qualChain.find((s) => s.key === q.key) ||
                            FREE_SLOT_DEFS[q.key] ||
                            null
                          if (!slot) return null
                          return (
                            <PrevQualificationCard
                              key={`${q.key}-${idx}`}
                              slot={slot}
                              form={q}
                              onChange={(patch) => updatePrevQual(idx, patch)}
                              onRemove={q.key.startsWith("free-") ? () => removePrevQual(idx) : undefined}
                              boardOptions={countryBoards}
                            />
                          )
                        })}
                      </div>
                    )}

                    {data.educationLevel === "graduate-working" && (
                      <div className="space-y-2 rounded-lg border border-dashed p-3">
                        <p className="text-sm font-medium">Add any qualification from your academic journey</p>
                        <p className="text-xs text-muted-foreground">
                          Qualifications from different countries are welcome — each one is saved separately.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {Object.values(FREE_SLOT_DEFS).map((s) => (
                            <button
                              key={s.key}
                              type="button"
                              onClick={() => addFreeQual(s)}
                              className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-all hover:border-primary/50 hover:bg-primary/5"
                            >
                              <Plus className="h-3 w-3" /> {s.sectionLabel}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <div className="h-px flex-1 bg-border" />
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Current Education
                      </span>
                      <div className="h-px flex-1 bg-border" />
                    </div>

                {data.educationLevel === "school-9" || data.educationLevel === "school-10" ? (
                  <>
                    <InfoNote text="You're still exploring — we'll focus on pathway selection, skill building and foundation planning for you." />
                    <div className="space-y-1.5">
                      <Label>
                        {isIndia
                          ? "Which stream are you leaning towards after Class 10?"
                          : "Which pathway / subjects are you leaning towards next?"}
                      </Label>
                      {isIndia ? (
                        <Select value={data.intendedStream11} onValueChange={(v) => update("intendedStream11", v)}>
                          <SelectTrigger><SelectValue placeholder="Select a stream (optional)" /></SelectTrigger>
                          <SelectContent>
                            {STREAM_12_OPTIONS.map((s) => (
                              <SelectItem key={s} value={s}>{s}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          placeholder="e.g., Sciences, Business, Humanities, Arts — or undecided"
                          value={data.intendedStream11}
                          onChange={(e) => update("intendedStream11", e.target.value)}
                        />
                      )}
                    </div>
                  </>
                ) : data.educationLevel === "school-11-12" ? (
                  <>
                    <div className="space-y-1.5">
                      <Label>
                        {isIndia ? "Current Stream" : "Academic Pathway / Subject Combination"}
                        {isIndia && <span className="text-destructive"> *</span>}
                      </Label>
                      {isIndia ? (
                        <Select value={data.stream12} onValueChange={(v) => update("stream12", v)}>
                          <SelectTrigger><SelectValue placeholder="Select your stream" /></SelectTrigger>
                          <SelectContent>
                            {STREAM_12_OPTIONS.map((s) => (
                              <SelectItem key={s} value={s}>{s}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          placeholder="e.g., Maths, Physics, Chemistry / Economics, Business, Maths"
                          value={data.stream12}
                          onChange={(e) => update("stream12", e.target.value)}
                        />
                      )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="marks12">Current Result / Expected Result</Label>
                        <Input id="marks12" placeholder="e.g., 90% / A*A*B / 38 IB points / expecting 88%" value={data.marks12Overall} onChange={(e) => update("marks12Overall", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Grading System</Label>
                        <Select value={data.currentGradingScale} onValueChange={(v) => update("currentGradingScale", v)}>
                          <SelectTrigger><SelectValue placeholder="Original grading system" /></SelectTrigger>
                          <SelectContent className="max-h-56 scroll-thin">
                            {GRADING_SYSTEMS.map((g) => (
                              <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-[11px] text-muted-foreground">Your original grades are preserved as-is — never converted.</p>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="year12">Passing Year / Expected Graduation Year</Label>
                      <Input id="year12" placeholder="e.g., 2026" value={data.yearOfCompletion12} onChange={(e) => update("yearOfCompletion12", e.target.value)} />
                    </div>
                    <ChipPicker
                      label="Entrance Examinations Attempted or Planned"
                      options={EXAM_OPTIONS}
                      selected={data.entranceExams}
                      onToggle={(x) => toggleArrayItem("entranceExams", x)}
                    />
                    <div className="space-y-1.5">
                      <Label htmlFor="ugCourses">Preferred Undergraduate Courses <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
                      <Input
                        id="ugCourses"
                        placeholder="e.g., B.Tech CSE, B.Sc Data Science, BBA — press Enter after each"
                        value={data.preferredUGCourses.length > 0 ? data.preferredUGCourses.join(", ") : ""}
                        onChange={(e) =>
                          update(
                            "preferredUGCourses",
                            e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
                          )
                        }
                      />
                    </div>
                  </>
                ) : data.educationLevel === "diploma" ? (
                  <>
                    <div className="space-y-1.5">
                      <Label>Diploma Specialization <span className="text-destructive">*</span></Label>
                      <Input placeholder="e.g., Mechanical Engineering, Pharmacy" value={data.diplomaSpecialization} onChange={(e) => update("diplomaSpecialization", e.target.value)} />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="dipInst">Institution Name</Label>
                        <Input id="dipInst" placeholder="e.g., Government Polytechnic, Pune" value={data.diplomaInstitution} onChange={(e) => update("diplomaInstitution", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="dipDur">Duration</Label>
                        <Input id="dipDur" placeholder="e.g., 3 years" value={data.diplomaDuration} onChange={(e) => update("diplomaDuration", e.target.value)} />
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Diploma Status</Label>
                        <Select value={data.diplomaCompleted} onValueChange={(v) => update("diplomaCompleted", v)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pursuing">Currently pursuing</SelectItem>
                            <SelectItem value="completed">Completed</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="dipSem">Current Semester</Label>
                        <Input id="dipSem" placeholder="e.g., 4th Semester" value={data.diplomaSemester} onChange={(e) => update("diplomaSemester", e.target.value)} />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="dipPerf">Academic Performance</Label>
                      <Input id="dipPerf" placeholder="e.g., 78% overall" value={data.diplomaPerformance} onChange={(e) => update("diplomaPerformance", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="dipProj">Relevant Projects & Practical Experience</Label>
                      <Textarea id="dipProj" rows={2} placeholder="e.g., Built a hydraulic press model, workshop training at Tata Motors..." value={data.diplomaProjects} onChange={(e) => update("diplomaProjects", e.target.value)} />
                    </div>
                  </>
                ) : data.educationLevel === "undergraduate" ? (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="college">College / University Name</Label>
                      <Input id="college" placeholder="e.g., VIT Vellore" value={data.collegeName} onChange={(e) => update("collegeName", e.target.value)} />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Degree <span className="text-destructive">*</span></Label>
                        <Input placeholder="e.g., B.Tech, B.Com, BA" value={data.degree} onChange={(e) => update("degree", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="spec">Specialization / Major</Label>
                        <Input id="spec" placeholder="e.g., Computer Science" value={data.specialization} onChange={(e) => update("specialization", e.target.value)} />
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Current Academic Year</Label>
                        <Select value={data.ugYear} onValueChange={(v) => update("ugYear", v)}>
                          <SelectTrigger><SelectValue placeholder="Select year" /></SelectTrigger>
                          <SelectContent>
                            {["1st Year", "2nd Year", "3rd Year", "4th Year", "5th Year", "Completed"].map((y) => (
                              <SelectItem key={y} value={y}>{y}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="sem">Current Semester</Label>
                        <Input id="sem" placeholder="e.g., Semester 5" value={data.ugSemester} onChange={(e) => update("ugSemester", e.target.value)} />
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="cgpa">Current Result (GPA / CGPA / percentage / grades)</Label>
                        <Input id="cgpa" placeholder="e.g., 8.4 CGPA / 3.6 GPA / 76% / 2:1" value={data.cgpa} onChange={(e) => update("cgpa", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Grading System</Label>
                        <Select value={data.currentGradingScale} onValueChange={(v) => update("currentGradingScale", v)}>
                          <SelectTrigger><SelectValue placeholder="Original grading system" /></SelectTrigger>
                          <SelectContent className="max-h-56 scroll-thin">
                            {GRADING_SYSTEMS.map((g) => (
                              <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="backlogs">Backlogs, if any <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
                      <Input id="backlogs" placeholder="e.g., 0" value={data.backlogs} onChange={(e) => update("backlogs", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="ugProj">Projects, Internships & Certifications <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
                      <Textarea id="ugProj" rows={2} placeholder="e.g., Weather app with React, internship at a fintech startup, AWS certification..." value={data.ugProjects} onChange={(e) => update("ugProjects", e.target.value)} />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="gradYear">Graduation / Expected Graduation Year</Label>
                        <Input id="gradYear" placeholder="e.g., 2027" value={data.gradYear} onChange={(e) => update("gradYear", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>After Graduation</Label>
                        <Select value={data.nextStep} onValueChange={(v) => update("nextStep", v)}>
                          <SelectTrigger><SelectValue placeholder="Higher studies or job?" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="higher-studies">Higher studies (PG)</SelectItem>
                            <SelectItem value="employment">Employment</SelectItem>
                            <SelectItem value="both">Explore both</SelectItem>
                            <SelectItem value="not-sure">Not sure yet</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </>
                ) : data.educationLevel === "postgraduate" ? (
                  <>
                    <InfoNote text="Your previous qualifications (secondary school and bachelor's degree) are collected above — this section is about your current postgraduate studies." />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Postgraduate Degree <span className="text-destructive">*</span></Label>
                        <Input placeholder="e.g., MBA, M.Tech" value={data.pgDegree} onChange={(e) => update("pgDegree", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="pgInst">Current Institution</Label>
                        <Input id="pgInst" placeholder="e.g., IIM Ahmedabad" value={data.pgInstitution} onChange={(e) => update("pgInstitution", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="pgSpec">Specialization</Label>
                        <Input id="pgSpec" placeholder="e.g., Finance" value={data.pgSpecialization} onChange={(e) => update("pgSpecialization", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="pgPerf">Academic Performance</Label>
                        <Input id="pgPerf" placeholder="e.g., 7.9 CGPA" value={data.pgPerformance} onChange={(e) => update("pgPerformance", e.target.value)} />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="research">Research, Projects & Work Experience <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
                      <Textarea id="research" rows={2} placeholder="e.g., Published a paper on NLP, 2 years as a data analyst..." value={data.researchProjects} onChange={(e) => update("researchProjects", e.target.value)} />
                    </div>
                  </>
                ) : data.educationLevel === "doctoral" ? (
                  <>
                    <InfoNote text="Your previous qualifications (bachelor's and master's degrees) are collected above — this section is about your doctoral studies." />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Doctoral Program / Research Area <span className="text-destructive">*</span></Label>
                        <Input placeholder="e.g., PhD in Computer Science — Machine Learning" value={data.doctoralDegree} onChange={(e) => update("doctoralDegree", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="phdInst">University / Institution</Label>
                        <Input id="phdInst" placeholder="e.g., University of Oxford" value={data.doctoralInstitution} onChange={(e) => update("doctoralInstitution", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Doctoral Status</Label>
                        <Select value={data.doctoralCompleted} onValueChange={(v) => update("doctoralCompleted", v)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pursuing">Currently pursuing</SelectItem>
                            <SelectItem value="completed">Completed</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="research">Research Summary <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
                        <Textarea id="research" rows={2} placeholder="e.g., Dissertation on reinforcement learning, 1 published paper..." value={data.researchProjects} onChange={(e) => update("researchProjects", e.target.value)} />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <InfoNote text="Tell us about your completed studies and where you are in your career right now. Add your qualifications above — from any country — or enter your highest qualification below." />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Highest Qualification <span className="text-xs font-normal text-muted-foreground">(if not added above)</span></Label>
                        <Input placeholder="e.g., B.Tech Mechanical / MSc Economics" value={data.highestQualification} onChange={(e) => update("highestQualification", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="hiInst">Institution</Label>
                        <Input id="hiInst" placeholder="e.g., NIT Trichy" value={data.highestInstitution} onChange={(e) => update("highestInstitution", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="hiYear">Graduation Year</Label>
                        <Input id="hiYear" placeholder="e.g., 2023" value={data.highestGradYear} onChange={(e) => update("highestGradYear", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="hiPerf">Academic Performance <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
                        <Input id="hiPerf" placeholder="e.g., 7.8 CGPA" value={data.highestPerformance} onChange={(e) => update("highestPerformance", e.target.value)} />
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Employment Status</Label>
                        <Select value={data.employmentStatus} onValueChange={(v) => update("employmentStatus", v)}>
                          <SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Working">Currently working</SelectItem>
                            <SelectItem value="Seeking">Seeking employment</SelectItem>
                            <SelectItem value="Career Change">Preparing for a career change</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="workExp">Work Experience</Label>
                        <Input id="workExp" placeholder="e.g., 2 years" value={data.workExperience} onChange={(e) => update("workExperience", e.target.value)} />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="industryRole">Current Industry & Role</Label>
                      <Input id="industryRole" placeholder="e.g., IT — Software Developer" value={data.industryRole} onChange={(e) => update("industryRole", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="profCerts">Professional Certifications & Achievements <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
                      <Textarea id="profCerts" rows={2} placeholder="e.g., PMP certified, AWS Solutions Architect..." value={data.certificationsHeld} onChange={(e) => update("certificationsHeld", e.target.value)} />
                    </div>
                  </>
                )}
                  </>
                )}
              </div>
            )}

            {/* ===== STAGE 4: Subjects & Areas of Study ===== */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div>
                    <Label>Subjects & Areas of Study</Label>
                    <p className="text-xs text-muted-foreground">
                      Select the subjects you are currently studying. This helps us understand your academic
                      background, strengths and learning requirements — options shown match your{" "}
                      {data.educationLevel === "undergraduate" || data.educationLevel === "postgraduate"
                        ? "degree and specialization"
                        : "curriculum and level"}
                      .
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {subjectCatalog.map((s) => {
                      const active = (data.currentSubjects || []).includes(s)
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => toggleArrayItem("currentSubjects", s)}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border hover:border-primary/40"
                          )}
                        >
                          {s}
                        </button>
                      )
                    })}
                  </div>
                  <CustomEntryInput
                    placeholder="Add a subject not listed — press Enter"
                    onAdd={(s) => {
                      if (s && !data.currentSubjects.includes(s)) {
                        update("currentSubjects", [...data.currentSubjects, s])
                      }
                    }}
                  />
                  {(data.currentSubjects || []).length === 0 && (
                    <p className="text-[11px] text-muted-foreground">
                      Not sure yet? Continue — you can add subjects later from your profile.
                    </p>
                  )}
                </div>
                <div className="h-px bg-border" />
                <SubjectCatalogPicker
                  label="Which subjects do you enjoy the most?"
                  hint="Pick at least one — this powers your recommendations"
                  catalog={subjectCatalog}
                  selected={data.favoriteSubjects}
                  onToggle={(s) => toggleArrayItem("favoriteSubjects", s)}
                  required
                />
                <SubjectCatalogPicker
                  label="Which subjects are you strongest in?"
                  hint="Where do you consistently perform well?"
                  catalog={subjectCatalog}
                  selected={data.strongestSubjects}
                  onToggle={(s) => toggleArrayItem("strongestSubjects", s)}
                />
                <SubjectCatalogPicker
                  label="Which subjects do you find challenging?"
                  hint="Subjects that need improvement"
                  catalog={subjectCatalog}
                  selected={data.weakSubjects}
                  onToggle={(s) => toggleArrayItem("weakSubjects", s)}
                />
                <div className="space-y-1.5">
                  <Label htmlFor="achievements">Academic Achievements</Label>
                  <Textarea
                    id="achievements"
                    rows={2}
                    placeholder="Olympiads, competitions and examination achievements — e.g., National Science Olympiad Rank 47, JEE Advanced 98.2 percentile, UKMT Gold..."
                    value={data.academicAchievements}
                    onChange={(e) => update("academicAchievements", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">Separate multiple achievements with commas or new lines.</p>
                </div>
                <div className="space-y-1.5">
                  <Label>What type of academic work do you enjoy most?</Label>
                  <Select value={data.learningStylePreference} onValueChange={(v) => update("learningStylePreference", v)}>
                    <SelectTrigger><SelectValue placeholder="Select preference" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="practical">Practical — labs, projects, hands-on work</SelectItem>
                      <SelectItem value="theoretical">Theoretical — concepts, reading, analysis</SelectItem>
                      <SelectItem value="balanced">A balanced mix of both</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* ===== STAGE 5: Skills & Abilities ===== */}
            {step === 4 && (
              <div className="space-y-4">
                <InfoNote text="Select the skills you already have — we will never assume a skill just because of your stream. Add your own too." />
                <div className="space-y-3">
                  {SKILL_CATEGORIES.map((cat) => (
                    <div key={cat.label}>
                      <p className="mb-1.5 text-xs font-semibold text-foreground/80">{cat.label}</p>
                      <div className="flex flex-wrap gap-2">
                        {cat.items.map((skill) => {
                          const active = data.skills.includes(skill)
                          return (
                            <button
                              key={skill}
                              type="button"
                              onClick={() => {
                                if (active) {
                                  setData((prev) => {
                                    const levels = { ...prev.skillLevels }
                                    delete levels[skill]
                                    return { ...prev, skills: prev.skills.filter((x: string) => x !== skill), skillLevels: levels }
                                  })
                                } else {
                                  setData((prev) => ({
                                    ...prev,
                                    skills: [...prev.skills, skill],
                                  }))
                                }
                              }}
                              className={cn(
                                "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                                active ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/40"
                              )}
                            >
                              {skill}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                {/* Custom skill add */}
                <div className="space-y-1.5">
                  <Label htmlFor="customSkill">Add your own skill</Label>
                  <div className="flex gap-2">
                    <Input
                      id="customSkill"
                      placeholder="e.g., Arduino, Video Editing"
                      value={data.customSkillInput}
                      onChange={(e) => update("customSkillInput", e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          const v = data.customSkillInput.trim()
                          if (v && !data.skills.includes(v)) {
                            update("skills", [...data.skills, v])
                            update("customSkillInput", "")
                          }
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const v = data.customSkillInput.trim()
                        if (v && !data.skills.includes(v)) {
                          update("skills", [...data.skills, v])
                          update("customSkillInput", "")
                        }
                      }}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {/* Proficiency */}
                {data.skills.length > 0 && (
                  <div className="space-y-2 rounded-lg border p-3">
                    <p className="text-sm font-medium">Proficiency for each skill <span className="text-xs font-normal text-muted-foreground">(optional)</span></p>
                    {data.skills.map((skill: string) => (
                      <div key={skill} className="flex items-center gap-2">
                        <span className="flex-1 truncate text-xs">{skill}</span>
                        <Select
                          value={data.skillLevels[skill] || ""}
                          onValueChange={(v) =>
                            update("skillLevels", { ...data.skillLevels, [skill]: v.toLowerCase() })
                          }
                        >
                          <SelectTrigger className="h-8 w-[130px] text-xs"><SelectValue placeholder="Level" /></SelectTrigger>
                          <SelectContent>
                            {PROFICIENCY_LEVELS.map((p) => (
                              <SelectItem key={p} value={p.toLowerCase()}>{p}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <button
                          type="button"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() =>
                            setData((prev) => {
                              const levels = { ...prev.skillLevels }
                              delete levels[skill]
                              return { ...prev, skills: prev.skills.filter((x: string) => x !== skill), skillLevels: levels }
                            })
                          }
                          aria-label={`Remove ${skill}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="projectsSummary">Projects Completed <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
                    <Textarea id="projectsSummary" rows={2} placeholder="e.g., Built 3 Python games, school science project..." value={data.projectsSummary} onChange={(e) => update("projectsSummary", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="internshipsSummary">Internships & Practical Experience <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
                    <Textarea id="internshipsSummary" rows={2} placeholder="e.g., Summer internship at a local firm..." value={data.internshipsSummary} onChange={(e) => update("internshipsSummary", e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="certsSummary">Certifications <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
                  <Input id="certsSummary" placeholder="e.g., Google Data Analytics Certificate" value={data.certificationsSummary} onChange={(e) => update("certificationsSummary", e.target.value)} />
                </div>
                <SkillPickerInput
                  label="Skills you want to develop"
                  placeholder="e.g., Machine Learning, Public Speaking — press Enter after each"
                  values={data.desiredSkills}
                  onChange={(v) => update("desiredSkills", v)}
                />
              </div>
            )}

            {/* ===== STAGE 6: Interests & Personality ===== */}
            {step === 5 && (
              <div className="space-y-4">
                <ChipPicker
                  label="Which fields interest you most?"
                  hint="Select at least one — you can choose several"
                  options={FIELD_OF_INTEREST_OPTIONS}
                  selected={data.careerFields}
                  onToggle={(x) => toggleArrayItem("careerFields", x)}
                  required
                />
                <ChipPicker
                  label="What activities do you enjoy?"
                  hint="Select all that apply (optional)"
                  options={ACTIVITY_OPTIONS}
                  selected={data.activitiesEnjoyed}
                  onToggle={(x) => toggleArrayItem("activitiesEnjoyed", x)}
                />
                <div className="space-y-1.5">
                  <Label>What kind of work do you prefer?</Label>
                  <Select value={data.workOrientation} onValueChange={(v) => update("workOrientation", v)}>
                    <SelectTrigger><SelectValue placeholder="Select preference" /></SelectTrigger>
                    <SelectContent>
                      {WORK_ORIENTATION_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Do you prefer working independently or in a team?</Label>
                  <Select value={data.workStyle} onValueChange={(v) => update("workStyle", v)}>
                    <SelectTrigger><SelectValue placeholder="Select preference" /></SelectTrigger>
                    <SelectContent>
                      {WORK_STYLE_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="explore">Subjects or industries you'd like to explore</Label>
                  <Input
                    id="explore"
                    placeholder="e.g., Astrophysics, UX Design, Economics — separate with commas"
                    value={data.fieldsToExplore}
                    onChange={(e) => update("fieldsToExplore", e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* ===== STAGE 7: Career Aspirations ===== */}
            {step === 6 && (
              <div className="space-y-4">
                <InfoNote text="Not sure about your career yet? That's completely fine — choose 'I am not sure yet' and we'll help you discover suitable options." />
                <button
                  type="button"
                  onClick={() => {
                    const next = !data.careerUndecided
                    update("careerUndecided", next)
                    if (next) {
                      update("careerGoals", [])
                      update("customGoalInput", "")
                    }
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg border p-3 text-left text-sm transition-all",
                    data.careerUndecided
                      ? "border-primary bg-primary/10"
                      : "border-border hover:border-primary/40"
                  )}
                >
                  <div className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full border",
                    data.careerUndecided ? "border-primary bg-primary text-primary-foreground" : "border-border"
                  )}>
                    {data.careerUndecided && <CheckCircle2 className="h-3.5 w-3.5" />}
                  </div>
                  <span className="font-medium">I am not sure yet. Help me discover suitable career options.</span>
                </button>
                {!data.careerUndecided && (
                  <>
                    <div className="space-y-3">
                      {CAREER_GOAL_CATEGORIES.map((cat) => (
                        <div key={cat.label}>
                          <p className="mb-1.5 text-xs font-semibold text-foreground/80">{cat.label}</p>
                          <div className="flex flex-wrap gap-2">
                            {cat.items.map((goal) => (
                              <button
                                key={goal}
                                type="button"
                                onClick={() => toggleArrayItem("careerGoals", goal)}
                                className={cn(
                                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                                  data.careerGoals.includes(goal)
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border hover:border-primary/40"
                                )}
                              >
                                {goal}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <SkillPickerInput
                      label="Or add your own career goal"
                      placeholder="e.g., Astrophysicist, Ethical Hacker — press Enter"
                      values={data.careerGoals}
                      onChange={(v) => update("careerGoals", v)}
                      allowCustomOnly
                    />
                  </>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="dreamRole">Dream job or professional role</Label>
                  <Input id="dreamRole" placeholder="e.g., AI Researcher at a top lab" value={data.dreamRole} onChange={(e) => update("dreamRole", e.target.value)} />
                </div>
                <ChipPicker
                  label="Preferred industries"
                  hint="Select all that apply (optional)"
                  options={INDUSTRY_OPTIONS}
                  selected={data.preferredIndustries}
                  onToggle={(x) => toggleArrayItem("preferredIndustries", x)}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Preferred degree or qualification</Label>
                    <Select value={data.preferredQualification} onValueChange={(v) => update("preferredQualification", v)}>
                      <SelectTrigger><SelectValue placeholder="Select level" /></SelectTrigger>
                      <SelectContent>
                        {QUALIFICATION_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Higher education plans</Label>
                    <Select value={data.higherEdPlans} onValueChange={(v) => update("higherEdPlans", v)}>
                      <SelectTrigger><SelectValue placeholder="What's next?" /></SelectTrigger>
                      <SelectContent>
                        {HIGHER_ED_PLAN_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>{o}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="shortTerm">Short-term academic goals</Label>
                    <Textarea id="shortTerm" rows={2} placeholder="e.g., Score 90%+ in Class 12, crack JEE Mains..." value={data.shortTermGoals} onChange={(e) => update("shortTermGoals", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="longTerm">Long-term career ambitions</Label>
                    <Textarea id="longTerm" rows={2} placeholder="e.g., Lead an AI team, start my own company..." value={data.longTermGoals} onChange={(e) => update("longTermGoals", e.target.value)} />
                  </div>
                </div>
                <ChipPicker
                  label="What motivates you?"
                  hint="Select all that apply (optional)"
                  options={CAREER_MOTIVATION_OPTIONS}
                  selected={data.careerMotivations}
                  onToggle={(x) => toggleArrayItem("careerMotivations", x)}
                />
              </div>
            )}

            {/* ===== STAGE 8: Study Preferences ===== */}
            {step === 7 && (
              <div className="space-y-4">
                <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-muted-foreground">
                  <Wallet className="mr-1 inline h-3.5 w-3.5 text-amber-600" />
                  Your budget and duration preferences keep recommendations realistic and affordable.
                </div>
                {/* The exact AI Course Finder budget & duration question */}
                <div className="space-y-1.5">
                  <Label>What&apos;s your budget & preferred duration?</Label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Select value={data.budgetPreference} onValueChange={(v) => update("budgetPreference", v)}>
                      <SelectTrigger><SelectValue placeholder="Budget" /></SelectTrigger>
                      <SelectContent>
                        {BUDGET_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={data.preferredDuration} onValueChange={(v) => update("preferredDuration", v)}>
                      <SelectTrigger><SelectValue placeholder="Preferred duration" /></SelectTrigger>
                      <SelectContent>
                        {DURATION_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Preferred study destination</Label>
                    <Select value={data.studyDestination} onValueChange={(v) => update("studyDestination", v)}>
                      <SelectTrigger><SelectValue placeholder="India, Abroad, Both..." /></SelectTrigger>
                      <SelectContent>
                        {STUDY_DESTINATION_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Preferred Mode</Label>
                    <Select value={data.preferredMode} onValueChange={(v) => update("preferredMode", v)}>
                      <SelectTrigger><SelectValue placeholder="Select mode" /></SelectTrigger>
                      <SelectContent>
                        {STUDY_MODE_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {(data.studyDestination === "Abroad" || data.studyDestination === "Both") && (
                  <div className="space-y-2">
                    <Label>Preferred Countries</Label>
                    <p className="text-xs text-muted-foreground">Select all countries you&apos;re interested in</p>
                    <div className="flex flex-wrap gap-2">
                      {COUNTRY_OPTIONS.filter((c) => c !== "India").map((country) => (
                        <button
                          key={country}
                          type="button"
                          onClick={() => toggleArrayItem("targetCountries", country)}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                            data.targetCountries.includes(country)
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border hover:border-primary/40"
                          )}
                        >
                          {country}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <ChipPicker
                  label="Entrance examinations planned"
                  hint="Select all that apply (optional)"
                  options={EXAM_OPTIONS}
                  selected={data.entranceExams}
                  onToggle={(x) => toggleArrayItem("entranceExams", x)}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Do you need scholarships / financial aid?</Label>
                    <Select value={data.scholarshipNeeded} onValueChange={(v) => update("scholarshipNeeded", v)}>
                      <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="yes">Yes — I need financial support</SelectItem>
                        <SelectItem value="no">No — budget is manageable</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Preferred admission timeline</Label>
                    <Select value={data.admissionTimeline} onValueChange={(v) => update("admissionTimeline", v)}>
                      <SelectTrigger><SelectValue placeholder="When do you want to start?" /></SelectTrigger>
                      <SelectContent>
                        {ADMISSION_TIMELINE_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>{o}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="finConstraints">Financial constraints <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
                  <Input id="finConstraints" placeholder="Anything we should know about your funding situation" value={data.financialConstraints} onChange={(e) => update("financialConstraints", e.target.value)} />
                </div>
                <details className="rounded-lg border p-3">
                  <summary className="cursor-pointer text-sm font-medium">Optional work & learning preferences</summary>
                  <div className="mt-3 space-y-4">
                    <ChipPicker label="Employment Type" hint="Select all that apply" options={EMPLOYMENT_TYPE_OPTIONS} selected={data.preferredEmploymentTypes} onToggle={(x) => toggleArrayItem("preferredEmploymentTypes", x)} />
                    <ChipPicker label="Work Arrangement" hint="Select all that apply" options={WORK_ARRANGEMENT_OPTIONS} selected={data.preferredWorkArrangements} onToggle={(x) => toggleArrayItem("preferredWorkArrangements", x)} />
                    <ChipPicker label="Learning Mode" hint="Select all that apply" options={LEARNING_MODE_OPTIONS} selected={data.preferredLearningModes} onToggle={(x) => toggleArrayItem("preferredLearningModes", x)} />
                    <p className="text-xs text-muted-foreground">Nothing here is required — skip freely; it never affects your onboarding or recommendations negatively.</p>
                  </div>
                </details>
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-primary" />
                  <p className="mt-2 text-sm font-medium">You&apos;re all set!</p>
                  <p className="text-xs text-muted-foreground">Your profile now powers every EduCompass feature — AI Course Finder, Career Guidance, Study Abroad and more.</p>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Navigation */}
        <div className="flex items-center justify-between gap-3 pt-4">
          <Button variant="outline" onClick={handleBack} disabled={step === 0 || submitting}>
            <ArrowLeft className="mr-1 h-4 w-4" /> Back
          </Button>
          <div className="flex gap-1">
            {STEPS.map((s) => (
              <div
                key={s.id}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  s.id === step ? "w-6 bg-primary" : s.id < step ? "w-1.5 bg-primary" : "w-1.5 bg-muted"
                )}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            {SKIPPABLE_STEPS.has(step) && step !== STEPS.length - 1 && (
              <Button variant="ghost" size="sm" onClick={handleSkip} disabled={submitting} className="text-muted-foreground hover:text-foreground">
                Skip this section
              </Button>
            )}
            <Button onClick={handleNext} disabled={!canProceed() || submitting}>
              {submitting ? "Saving..." : step === STEPS.length - 1 ? "Complete Profile" : "Continue"}
              {!submitting && <ArrowRight className="ml-1 h-4 w-4" />}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ---- Small reusable pieces --------------------------------------------------

function InfoNote({ text }: { text: string }) {
  return (
    <p className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
      {text}
    </p>
  )
}

function ChipPicker({
  label,
  hint,
  options,
  selected,
  onToggle,
  required,
}: {
  label: string
  hint?: string
  options: string[]
  selected: string[]
  onToggle: (item: string) => void
  required?: boolean
}) {
  return (
    <div className="space-y-2">
      <Label>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onToggle(opt)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
              selected.includes(opt)
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:border-primary/40"
            )}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  )
}

function SkillPickerInput({
  label,
  placeholder,
  values,
  onChange,
  allowCustomOnly,
}: {
  label: string
  placeholder: string
  values: string[]
  onChange: (next: string[]) => void
  allowCustomOnly?: boolean
}) {
  const [input, setInput] = useState("")
  const [suggestions, setSuggestions] = useState<string[]>([])
  const allSkills = SKILL_CATEGORIES.flatMap((c) => c.items)
  const allGoals = CAREER_GOAL_CATEGORIES.flatMap((c) => c.items)

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      const v = input.trim()
      if (v && !values.includes(v)) onChange([...values, v])
      setInput("")
      setSuggestions([])
    }
  }

  const handleAdd = (v: string) => {
    if (v && !values.includes(v)) onChange([...values, v])
    setInput("")
    setSuggestions([])
  }

  const pool = allowCustomOnly ? allGoals : allSkills
  const filtered = useMemo(
    () =>
      input.trim().length > 0
        ? pool.filter((s) => s.toLowerCase().includes(input.toLowerCase()) && !values.includes(s)).slice(0, 5)
        : [],
    [input, values, pool]
  )

  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="flex flex-wrap gap-1.5">
        {values.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-medium">
            {v}
            <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Remove ${v}`}>
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="relative">
        <Input
          placeholder={placeholder}
          value={input}
          onChange={(e) => {
            setInput(e.target.value)
            setSuggestions(
              pool
                .filter((s) => s.toLowerCase().includes(e.target.value.toLowerCase()) && !values.includes(s))
                .slice(0, 5)
            )
          }}
          onKeyDown={handleKeyDown}
        />
        {suggestions.length > 0 && (
          <div className="absolute z-10 mt-1 w-full rounded-lg border bg-background shadow-md">
            {filtered.map((s) => (
              <button
                key={s}
                type="button"
                className="block w-full px-3 py-1.5 text-left text-xs hover:bg-accent"
                onClick={() => handleAdd(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}


/**
 * One previous-qualification card in the Academic History stage.
 * Country-adaptive: slot labels, qualification names, boards and grading
 * defaults come from the education-systems catalogue; the student's answers
 * (including original grades and a per-qualification country) land in the
 * PrevQualForm that buildAcademicRecords turns into AcademicRecord rows.
 */
function PrevQualificationCard({
  slot,
  form,
  onChange,
  onRemove,
  boardOptions,
}: {
  slot: QualSlot
  form: PrevQualForm
  onChange: (patch: Partial<PrevQualForm>) => void
  onRemove?: () => void
  boardOptions: string[]
}) {
  const isOtherQual = /not listed/i.test(form.qualification || "")
  const boardOther = !!form.board && !boardOptions.includes(form.board) && form.board !== "Other"
  const isCustomGrading = form.gradingScale === "custom"
  const subjectLevel =
    slot.key === "secondary" || slot.key === "free-secondary"
      ? "school-10"
      : slot.key === "upper-secondary" || slot.key === "free-upper"
        ? "school-11-12"
        : slot.key === "free-diploma"
          ? "diploma"
          : "undergraduate"
  const catalog = useMemo(() => subjectCatalogFor({ level: subjectLevel }), [subjectLevel])

  if (form.skipped) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-dashed bg-muted/30 p-3">
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{slot.sectionLabel}</span> — marked as not applicable.
        </p>
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ skipped: false })}>
          Undo
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{slot.sectionLabel}</p>
          <p className="text-xs text-muted-foreground">{slot.hint}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          {slot.skippable && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-muted-foreground"
              onClick={() => onChange({ skipped: true })}
            >
              Doesn&apos;t apply
            </Button>
          )}
          {onRemove && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-destructive"
              onClick={onRemove}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>
            Qualification
            {!slot.skippable && <span className="text-destructive"> *</span>}
          </Label>
          <Select value={form.qualification} onValueChange={(v) => onChange({ qualification: v })}>
            <SelectTrigger><SelectValue placeholder="Select qualification" /></SelectTrigger>
            <SelectContent className="max-h-56 scroll-thin">
              {slot.quals.map((q) => (
                <SelectItem key={q} value={q}>{q}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`inst-${slot.key}`}>Institution Name</Label>
          <Input
            id={`inst-${slot.key}`}
            placeholder="e.g., Delhi Public School / Kings College School"
            value={form.institution || ""}
            onChange={(e) => onChange({ institution: e.target.value })}
          />
        </div>
      </div>

      {isOtherQual && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`cq-${slot.key}`}>
              Your exact qualification name <span className="text-destructive">*</span>
            </Label>
            <Input
              id={`cq-${slot.key}`}
              placeholder="e.g., WASSCE, Bagrut, Gaokao, Thanaweya Amaa..."
              value={form.customQualification || ""}
              onChange={(e) => onChange({ customQualification: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`aa-${slot.key}`}>Awarding authority (if known)</Label>
            <Input
              id={`aa-${slot.key}`}
              placeholder="e.g., WAEC, Ministry of Education"
              value={form.board || ""}
              onChange={(e) => onChange({ board: e.target.value })}
            />
          </div>
        </div>
      )}

      {!isOtherQual && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Board / Curriculum / Awarding body</Label>
            {boardOther ? (
              <Input
                placeholder="e.g., AQA, Maharashtra Board, Berlin"
                value={form.board || ""}
                onChange={(e) => onChange({ board: e.target.value })}
              />
            ) : (
              <Select value={form.board || ""} onValueChange={(v) => onChange({ board: v === "__other" ? "" : v, ...((v === "__other" ? { board: "" } : {}) as any) })}>
                <SelectTrigger><SelectValue placeholder="Select (optional)" /></SelectTrigger>
                <SelectContent className="max-h-56 scroll-thin">
                  {boardOptions.map((b) => (
                    <SelectItem key={b} value={b}>{b}</SelectItem>
                  ))}
                  <SelectItem value="__other">Other / not listed</SelectItem>
                </SelectContent>
              </Select>
            )}
            {form.board === "" && boardOptions.length > 0 && (
              <button
                type="button"
                className="text-[11px] text-primary hover:underline"
                onClick={() => onChange({ board: "Other — describe below" })}
              >
                + Enter a board not listed
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Country of this qualification</Label>
            <Select value={form.country || ""} onValueChange={(v) => onChange({ country: v })}>
              <SelectTrigger><SelectValue placeholder="Select country" /></SelectTrigger>
              <SelectContent className="max-h-56 scroll-thin">
                {COUNTRY_PICKER_OPTIONS.map((c) => (
                  <SelectItem key={`${slot.key}-${c.code}`} value={c.code}>
                    {c.flagEmoji} {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground">
              Change this if you earned this qualification in a different country.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label>Grading System</Label>
          <Select value={form.gradingScale || slot.defaultGrading} onValueChange={(v) => onChange({ gradingScale: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-56 scroll-thin">
              {GRADING_SYSTEMS.map((g) => (
                <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`score-${slot.key}`}>Original Result <span className="text-[11px] font-normal text-muted-foreground">(as printed)</span></Label>
          <Input
            id={`score-${slot.key}`}
            placeholder={GRADING_SYSTEMS.find((g) => g.id === (form.gradingScale || slot.defaultGrading))?.example || "e.g., 88%"}
            value={form.overallResult || ""}
            onChange={(e) => onChange({ overallResult: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`year-${slot.key}`}>Year of Completion</Label>
          <Input
            id={`year-${slot.key}`}
            placeholder="e.g., 2023"
            value={form.yearOfCompletion || ""}
            onChange={(e) => onChange({ yearOfCompletion: e.target.value })}
          />
        </div>
      </div>

      {isCustomGrading && (
        <div className="space-y-1.5">
          <Label htmlFor={`gs-${slot.key}`}>Describe your grading system</Label>
          <Input
            id={`gs-${slot.key}`}
            placeholder="e.g., Grades 1-9 where 9 is best, pass at 4"
            value={form.minPassScore || ""}
            onChange={(e) => onChange({ minPassScore: e.target.value })}
          />
        </div>
      )}

      <div className="space-y-2">
        <div>
          <Label>Subjects in this qualification <span className="text-xs font-normal text-muted-foreground">(optional)</span></Label>
          <p className="text-[11px] text-muted-foreground">Common subjects for this stage — add your own if missing.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {catalog.slice(0, 18).map((s) => {
            const active = (form.subjects || []).includes(s)
            return (
              <button
                key={s}
                type="button"
                onClick={() =>
                  onChange({
                    subjects: active
                      ? (form.subjects || []).filter((x) => x !== s)
                      : [...(form.subjects || []), s],
                  })
                }
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border hover:border-primary/40"
                )}
              >
                {s}
              </button>
            )
          })}
        </div>
        <CustomEntryInput
          placeholder="Add a subject — press Enter"
          onAdd={(s) => {
            if (s && !(form.subjects || []).includes(s)) {
              onChange({ subjects: [...(form.subjects || []), s] })
            }
          }}
        />
      </div>
    </div>
  )
}

/** Small press-Enter-to-add free-text input used for custom subjects. */
function CustomEntryInput({
  placeholder,
  onAdd,
}: {
  placeholder: string
  onAdd: (value: string) => void
}) {
  const [value, setValue] = useState("")
  return (
    <Input
      className="h-8 text-xs"
      placeholder={placeholder}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          const v = value.trim()
          if (v) onAdd(v)
          setValue("")
        }
      }}
    />
  )
}

/** Subject picker driven by the country/level/stream-aware catalogue. */
function SubjectCatalogPicker({
  label,
  hint,
  catalog,
  selected,
  onToggle,
  required,
}: {
  label: string
  hint?: string
  catalog: string[]
  selected: string[]
  onToggle: (item: string) => void
  required?: boolean
}) {
  return (
    <div className="space-y-2">
      <Label>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {catalog.map((subject) => (
          <button
            key={subject}
            type="button"
            onClick={() => onToggle(subject)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
              selected.includes(subject)
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:border-primary/40"
            )}
          >
            {subject}
          </button>
        ))}
      </div>
    </div>
  )
}
