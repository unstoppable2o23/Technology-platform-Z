"use client"

/**
 * Learning Roadmap View — structured learning paths
 * =================================================
 * Generates a 4-stage learning roadmap (Foundation → Intermediate →
 * Advanced → Specialization) from the student's career fields and
 * desired skills using a built-in rule-based template map. Roadmaps are
 * guidance only — they do not guarantee employment.
 */

import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import {
  MapPin,
  Compass,
  Target,
  Clock,
  CheckCircle2,
  Sparkles,
  Info,
  ArrowRight,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { CAREER_FIELDS } from "@/lib/career-fields"

type UnifiedProfile = {
  id: string
  academicBackground: string | null
  degree: string | null
  specialization: string | null
  careerFields: string[]
  desiredSkills: string[]
  skills: string[]
  careerGoals: string[]
}

type RoadmapStage = {
  stage: string
  description: string
  skills: string[]
  duration: string
}

// Built-in roadmap templates keyed by career-field id.
// Mirrors the structure used by the career-path-engine but adds a 4th
// "Specialization" stage and an explicit estimated duration per stage.
const ROADMAP_TEMPLATES: Record<string, RoadmapStage[]> = {
  "ai-tech": [
    { stage: "Foundation", description: "Programming & data fundamentals", duration: "3-6 months", skills: ["Python", "Mathematics", "Statistics", "Git"] },
    { stage: "Intermediate", description: "ML & AI core concepts", duration: "6-9 months", skills: ["Machine Learning", "Data Analysis", "SQL", "Software Development"] },
    { stage: "Advanced", description: "Advanced AI & systems", duration: "9-12 months", skills: ["Deep Learning", "Cloud Computing", "MLOps", "Cybersecurity"] },
    { stage: "Specialization", description: "Pick a sub-field and go deep", duration: "6-12 months", skills: ["NLP", "Computer Vision", "Generative AI", "Reinforcement Learning"] },
  ],
  engineering: [
    { stage: "Foundation", description: "Engineering fundamentals & core mathematics", duration: "6-12 months", skills: ["Mathematics", "Physics", "AutoCAD", "Engineering Drawing"] },
    { stage: "Intermediate", description: "Specialization & design tools", duration: "6-12 months", skills: ["MATLAB", "SolidWorks", "Thermodynamics", "Structural Engineering"] },
    { stage: "Advanced", description: "Advanced systems & innovation", duration: "9-12 months", skills: ["Robotics", "Renewable Energy", "VLSI Design", "Control Systems"] },
    { stage: "Specialization", description: "Industry-specific deep dive", duration: "6-12 months", skills: ["Automotive", "Aerospace", "Industrial Automation", "MEP Engineering"] },
  ],
  healthcare: [
    { stage: "Foundation", description: "Core medical sciences & patient care fundamentals", duration: "12-18 months", skills: ["Anatomy", "Physiology", "Patient Care", "Medical Terminology"] },
    { stage: "Intermediate", description: "Clinical skills & specialization", duration: "12-18 months", skills: ["Clinical Research", "Pharmacology", "Medical Ethics", "Diagnostics"] },
    { stage: "Advanced", description: "Specialized practice & research", duration: "12-24 months", skills: ["Medical AI", "Bioinformatics", "Healthcare Management", "Epidemiology"] },
    { stage: "Specialization", description: "Choose a clinical or research focus", duration: "12-36 months", skills: ["Cardiology", "Public Health", "Telemedicine", "Genomics"] },
  ],
  finance: [
    { stage: "Foundation", description: "Accounting & finance basics", duration: "3-6 months", skills: ["Accounting", "Economics", "Business Mathematics", "Excel"] },
    { stage: "Intermediate", description: "Financial analysis & modeling", duration: "6-9 months", skills: ["Financial Analysis", "Financial Modelling", "Taxation", "Valuation"] },
    { stage: "Advanced", description: "Advanced finance & fintech", duration: "9-12 months", skills: ["Investment Analysis", "FinTech", "Risk Management", "Python for Finance"] },
    { stage: "Specialization", description: "Pick a finance vertical", duration: "6-12 months", skills: ["Investment Banking", "Wealth Management", "InsurTech", "Corporate Finance"] },
  ],
  business: [
    { stage: "Foundation", description: "Business fundamentals", duration: "3-6 months", skills: ["Business Administration", "Marketing", "Business Communication", "Economics"] },
    { stage: "Intermediate", description: "Management & strategy", duration: "6-9 months", skills: ["Project Management", "Strategic Management", "Business Analytics", "Finance Basics"] },
    { stage: "Advanced", description: "Leadership & entrepreneurship", duration: "9-12 months", skills: ["Leadership", "Entrepreneurship", "International Business", "Operations"] },
    { stage: "Specialization", description: "Choose a management track", duration: "6-12 months", skills: ["Product Management", "Digital Marketing", "Supply Chain", "Consulting"] },
  ],
  law: [
    { stage: "Foundation", description: "Legal fundamentals", duration: "12-18 months", skills: ["Constitutional Law", "Civil Law", "Legal Research", "Legal Writing"] },
    { stage: "Intermediate", description: "Specialized law & drafting", duration: "12-18 months", skills: ["Corporate Law", "Legal Drafting", "Contract Management", "Litigation"] },
    { stage: "Advanced", description: "Advanced practice & compliance", duration: "12-24 months", skills: ["Cyber Law", "Intellectual Property Rights", "Compliance", "Arbitration"] },
    { stage: "Specialization", description: "Choose a practice area", duration: "12-24 months", skills: ["M&A", "Tax Law", "International Law", "Tech & Privacy Law"] },
  ],
  arts: [
    { stage: "Foundation", description: "Humanities & social sciences", duration: "6-9 months", skills: ["Psychology", "Sociology", "History", "Critical Thinking"] },
    { stage: "Intermediate", description: "Communication & research", duration: "6-9 months", skills: ["Journalism", "Creative Writing", "Mass Communication", "Research Methods"] },
    { stage: "Advanced", description: "Specialization & leadership", duration: "9-12 months", skills: ["Public Relations", "International Relations", "Cultural Studies", "Policy Analysis"] },
    { stage: "Specialization", description: "Pick a discipline focus", duration: "6-12 months", skills: ["Public Policy", "Social Research", "Heritage Studies", "Political Communication"] },
  ],
  agriculture: [
    { stage: "Foundation", description: "Agricultural sciences", duration: "6-12 months", skills: ["Agronomy", "Soil Science", "Plant Pathology", "Botany"] },
    { stage: "Intermediate", description: "Technology & management", duration: "6-12 months", skills: ["Precision Agriculture", "Food Technology", "Agricultural Economics", "Irrigation"] },
    { stage: "Advanced", description: "Sustainability & innovation", duration: "9-12 months", skills: ["Organic Farming", "Sustainable Development", "Environmental Management", "AgriTech"] },
    { stage: "Specialization", description: "Choose an agriculture vertical", duration: "6-12 months", skills: ["Agribusiness", "Horticulture", "Agri Data Analytics", "Supply Chain"] },
  ],
  design: [
    { stage: "Foundation", description: "Design fundamentals", duration: "3-6 months", skills: ["Graphic Design", "Illustration", "Web Design", "Color Theory"] },
    { stage: "Intermediate", description: "Specialization & tools", duration: "6-9 months", skills: ["UI/UX Design", "Animation", "Video Editing", "Figma"] },
    { stage: "Advanced", description: "Advanced design & direction", duration: "9-12 months", skills: ["Product Design", "3D Modelling", "Film Making", "Design Systems"] },
    { stage: "Specialization", description: "Pick a design discipline", duration: "6-12 months", skills: ["Motion Graphics", "UX Research", "Creative Direction", "Brand Design"] },
  ],
  education: [
    { stage: "Foundation", description: "Teaching fundamentals", duration: "6-9 months", skills: ["Teaching", "Educational Psychology", "Classroom Management", "Communication"] },
    { stage: "Intermediate", description: "Curriculum & technology", duration: "6-9 months", skills: ["Curriculum Development", "Educational Technology", "Instructional Design", "Assessment"] },
    { stage: "Advanced", description: "Leadership & research", duration: "9-12 months", skills: ["Educational Research", "Academic Counselling", "Learning & Development", "EdTech Strategy"] },
    { stage: "Specialization", description: "Choose an education track", duration: "6-12 months", skills: ["Special Education", "Online Pedagogy", "Academic Leadership", "EdTech Product"] },
  ],
  research: [
    { stage: "Foundation", description: "Research fundamentals", duration: "6-12 months", skills: ["Scientific Research", "Data Analysis", "Laboratory Techniques", "Academic Writing"] },
    { stage: "Intermediate", description: "Specialization & methods", duration: "6-12 months", skills: ["Statistics", "Computational Science", "Materials Science", "Literature Review"] },
    { stage: "Advanced", description: "Advanced research & publication", duration: "12-24 months", skills: ["Genetics", "Bioinformatics", "Astronomy", "Patents & IP"] },
    { stage: "Specialization", description: "Pick a research domain", duration: "12-36 months", skills: ["Computational Biology", "Quantum Computing", "Biotechnology", "Environmental Research"] },
  ],
  media: [
    { stage: "Foundation", description: "Communication fundamentals", duration: "3-6 months", skills: ["Journalism", "Creative Writing", "Mass Communication", "Photography"] },
    { stage: "Intermediate", description: "Media production", duration: "6-9 months", skills: ["Video Editing", "Content Creation", "Social Media", "Audio Production"] },
    { stage: "Advanced", description: "Advanced media & direction", duration: "9-12 months", skills: ["Film Making", "Public Relations", "Music Production", "Media Strategy"] },
    { stage: "Specialization", description: "Pick a media vertical", duration: "6-12 months", skills: ["Digital Journalism", "Film Direction", "Content Strategy", "Broadcast Production"] },
  ],
  psychology: [
    { stage: "Foundation", description: "Psychology fundamentals", duration: "6-12 months", skills: ["Psychology", "Research Methods", "Communication", "Statistics"] },
    { stage: "Intermediate", description: "Counselling & therapy", duration: "6-12 months", skills: ["Counselling", "Social Work", "Educational Psychology", "Assessment"] },
    { stage: "Advanced", description: "Clinical & specialized practice", duration: "12-24 months", skills: ["Clinical Psychology", "Behavioral Analysis", "Mental Health", "Therapy Techniques"] },
    { stage: "Specialization", description: "Choose a psychology track", duration: "12-24 months", skills: ["Organizational Psychology", "Child Psychology", "Neuropsychology", "Counseling Psychology"] },
  ],
  environment: [
    { stage: "Foundation", description: "Environmental sciences", duration: "6-12 months", skills: ["Environmental Science", "Biology", "Chemistry", "Ecology"] },
    { stage: "Intermediate", description: "Sustainability & management", duration: "6-12 months", skills: ["Environmental Management", "Climate Science", "Sustainable Development", "GIS"] },
    { stage: "Advanced", description: "Advanced environmental practice", duration: "9-12 months", skills: ["Renewable Energy", "Water Resource Management", "Forestry", "Carbon Accounting"] },
    { stage: "Specialization", description: "Choose an environment track", duration: "6-12 months", skills: ["Climate Policy", "Conservation", "Sustainability Consulting", "Environmental Law"] },
  ],
  entrepreneurship: [
    { stage: "Foundation", description: "Business fundamentals", duration: "3-6 months", skills: ["Business Administration", "Marketing", "Business Communication", "Finance Basics"] },
    { stage: "Intermediate", description: "Venture building", duration: "6-9 months", skills: ["Entrepreneurship", "Product Management", "Digital Marketing", "Sales"] },
    { stage: "Advanced", description: "Scaling & leadership", duration: "9-12 months", skills: ["Leadership", "Strategic Management", "International Business", "Fundraising"] },
    { stage: "Specialization", description: "Choose a startup vertical", duration: "6-12 months", skills: ["Tech Startups", "Social Entrepreneurship", "Venture Capital", "Product Innovation"] },
  ],
  hospitality: [
    { stage: "Foundation", description: "Hospitality fundamentals", duration: "3-6 months", skills: ["Hotel Management", "Customer Experience", "Communication", "Front Office"] },
    { stage: "Intermediate", description: "Operations & management", duration: "6-9 months", skills: ["Food & Beverage Management", "Event Management", "Tourism Management", "Housekeeping Ops"] },
    { stage: "Advanced", description: "Leadership & strategy", duration: "9-12 months", skills: ["Aviation Management", "Strategic Management", "Leadership", "Revenue Management"] },
    { stage: "Specialization", description: "Choose a hospitality track", duration: "6-12 months", skills: ["Luxury Hospitality", "Culinary Arts", "Event Strategy", "Resort Management"] },
  ],
  aviation: [
    { stage: "Foundation", description: "Aviation fundamentals", duration: "6-12 months", skills: ["Aviation Management", "Customer Experience", "Communication", "Aviation Safety Basics"] },
    { stage: "Intermediate", description: "Operations", duration: "6-12 months", skills: ["Airport Operations", "Airline Management", "Tourism Management", "Ground Handling"] },
    { stage: "Advanced", description: "Leadership & safety", duration: "9-12 months", skills: ["Leadership", "Risk Management", "Strategic Management", "Aviation Law"] },
    { stage: "Specialization", description: "Choose an aviation track", duration: "6-12 months", skills: ["Flight Operations", "Airport Management", "Aviation Safety", "Drone Operations"] },
  ],
  government: [
    { stage: "Foundation", description: "Public service fundamentals", duration: "6-12 months", skills: ["Political Science", "History", "Public Administration", "General Studies"] },
    { stage: "Intermediate", description: "Policy & governance", duration: "6-12 months", skills: ["Public Relations", "International Relations", "Legal Research", "Policy Analysis"] },
    { stage: "Advanced", description: "Leadership & diplomacy", duration: "9-12 months", skills: ["Leadership", "Negotiation", "Strategic Management", "Public Policy"] },
    { stage: "Specialization", description: "Choose a public service track", duration: "6-12 months", skills: ["Civil Services", "Diplomacy", "Urban Governance", "Defense Services"] },
  ],
}

const DEFAULT_ROADMAP: RoadmapStage[] = ROADMAP_TEMPLATES.business

const STAGE_COLORS = [
  "bg-emerald-600 text-emerald-50",
  "bg-emerald-500 text-emerald-50",
  "bg-emerald-700 text-emerald-50",
  "bg-emerald-800 text-emerald-50",
]

// Map career-field labels (as stored on the profile) to template ids.
const FIELD_LABEL_TO_ID = new Map<string, string>(
  CAREER_FIELDS.map((cf) => [cf.label, cf.id]),
)

function pickRoadmapForFields(careerFields: string[]): {
  stages: RoadmapStage[]
  matchedField: { id: string; label: string } | null
} {
  for (const label of careerFields) {
    const id = FIELD_LABEL_TO_ID.get(label)
    if (id && ROADMAP_TEMPLATES[id]) {
      return { stages: ROADMAP_TEMPLATES[id], matchedField: { id, label } }
    }
  }
  return { stages: DEFAULT_ROADMAP, matchedField: null }
}

export function LearningRoadmapView() {
  const { data, isLoading, isError } = useQuery<{ profile: UnifiedProfile | null }>({
    queryKey: ["profile"],
    queryFn: async () => {
      const r = await fetch("/api/profile")
      if (r.status === 401) return { profile: null }
      if (!r.ok) throw new Error("Failed to load profile")
      return r.json()
    },
    retry: 1,
  })

  const profile = data?.profile ?? null

  const roadmap = useMemo(() => {
    if (!profile) return null
    const careerFields = profile.careerFields || []
    const { stages, matchedField } = pickRoadmapForFields(careerFields)
    return { stages, matchedField }
  }, [profile])

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="mb-6 h-10 w-72" />
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  if (isError) {
    toast.error("Failed to load your profile for the roadmap.")
  }

  // No profile / not signed in
  if (!profile) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-emerald-600" /> Complete your profile
            </CardTitle>
            <CardDescription>
              Complete your profile to get a personalized roadmap tailored to your
              career fields and skills.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  const hasCareerFields = (profile.careerFields || []).length > 0
  const desiredSkills = profile.desiredSkills || []

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600">
          <MapPin className="h-3.5 w-3.5" />
          Learning Roadmap
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          <span className="gradient-text">Learning Roadmap</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          A structured, stage-by-stage learning path built from your career fields and target skills.
        </p>
      </header>

      {/* Disclaimer */}
      <Card className="mb-6 rounded-2xl border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/40">
        <CardContent className="flex items-start gap-2 p-4 text-xs text-amber-800 dark:text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Roadmaps are guidance based on your profile. They do not guarantee employment.
          </span>
        </CardContent>
      </Card>

      {/* No career fields prompt */}
      {!hasCareerFields && (
        <Card className="mb-6 rounded-2xl border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950">
              <Target className="h-7 w-7" />
            </div>
            <div>
              <h3 className="text-base font-semibold">Select your career fields</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Add at least one career field in your profile to generate a personalized roadmap.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Matched field banner */}
      {roadmap?.matchedField && (
        <Card className="mb-6 rounded-2xl border-emerald-200 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/30">
          <CardContent className="flex items-center gap-2 p-4 text-sm text-emerald-800 dark:text-emerald-200">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>
              Roadmap based on your selected field:{" "}
              <strong>{roadmap.matchedField.label}</strong>
            </span>
          </CardContent>
        </Card>
      )}

      {/* Desired skills chips (if any) */}
      {desiredSkills.length > 0 && (
        <Card className="mb-6 rounded-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="h-4 w-4 text-emerald-600" /> Your target skills
            </CardTitle>
            <CardDescription>
              Skills you want to develop — woven into the stages below.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1.5">
              {desiredSkills.map((s) => {
                const alreadyHave = (profile.skills || []).includes(s)
                return (
                  <Badge
                    key={s}
                    variant="outline"
                    className={cn(
                      "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300",
                      alreadyHave && "opacity-60",
                    )}
                  >
                    {s}
                    {alreadyHave && <CheckCircle2 className="ml-1 h-3 w-3" />}
                  </Badge>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Vertical timeline */}
      {roadmap && (
        <div className="relative">
          {/* Vertical line */}
          <div className="absolute left-[19px] top-2 bottom-2 w-px bg-emerald-200 dark:bg-emerald-900 sm:left-[23px]" />

          <ol className="space-y-5">
            {roadmap.stages.map((stage, idx) => {
              const isLast = idx === roadmap.stages.length - 1
              // Highlight skills that match the student's desired skills
              const desiredSet = new Set(desiredSkills)
              return (
                <li key={stage.stage} className="relative pl-12 sm:pl-16">
                  {/* Node */}
                  <div
                    className={cn(
                      "absolute left-0 top-1 flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold shadow-sm sm:h-12 sm:w-12",
                      STAGE_COLORS[idx % STAGE_COLORS.length],
                    )}
                  >
                    {idx + 1}
                  </div>

                  <Card className="rounded-2xl transition-shadow hover:shadow-md">
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <CardTitle className="text-base">{stage.stage}</CardTitle>
                        <Badge variant="outline" className="gap-1 text-muted-foreground">
                          <Clock className="h-3 w-3" /> {stage.duration}
                        </Badge>
                      </div>
                      <CardDescription>{stage.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Skills to learn
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {stage.skills.map((s) => {
                          const isDesired = desiredSet.has(s)
                          return (
                            <Badge
                              key={s}
                              variant={isDesired ? "default" : "secondary"}
                              className={cn(
                                isDesired &&
                                  "bg-emerald-600 text-emerald-50 hover:bg-emerald-600",
                              )}
                            >
                              {s}
                              {isDesired && <CheckCircle2 className="ml-1 h-3 w-3" />}
                            </Badge>
                          )
                        })}
                      </div>

                      {!isLast && (
                        <div className="mt-3 flex items-center gap-1 text-[11px] text-muted-foreground">
                          <ArrowRight className="h-3 w-3 rotate-90" />
                          Next: {roadmap.stages[idx + 1].stage}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </li>
              )
            })}
          </ol>
        </div>
      )}

      {/* Footer hint */}
      {hasCareerFields && (
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Tip: update your career fields and desired skills in your profile to refine this roadmap.
        </p>
      )}
    </div>
  )
}
