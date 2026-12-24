"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"
import {
  ShieldCheck,
  GraduationCap,
  Users,
  Target,
  Globe2,
  Wallet,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Phone,
  Mail,
  School,
  Trophy,
  Settings2,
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
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

const STEPS = [
  { id: 0, title: "Contact & Security", icon: ShieldCheck },
  { id: 1, title: "Academic Profile", icon: GraduationCap },
  { id: 2, title: "Parent / Guardian", icon: Users },
  { id: 3, title: "Goals & Exams", icon: Target },
  { id: 4, title: "Destination", icon: Globe2 },
  { id: 5, title: "Budget Planning", icon: Wallet },
  { id: 6, title: "Profile & Objectives", icon: Sparkles },
  { id: 7, title: "Preferred Mode", icon: Settings2 },
]

const EXAM_OPTIONS = ["SAT", "ACT", "JEE Main", "JEE Advanced", "NEET", "IELTS", "TOEFL", "PTE", "GRE", "GMAT", "CLAT", "UCAT", "MCAT", "GATE", "CAT"]
const COUNTRY_OPTIONS = ["India", "United States", "United Kingdom", "Canada", "Australia", "Germany", "France", "Netherlands", "Ireland", "New Zealand", "Singapore", "UAE", "Japan", "South Korea", "Switzerland", "Italy", "Spain", "Sweden", "Malaysia", "Hong Kong"]

// Preferred Mode options (step 8 — all optional multi-selects)
const EMPLOYMENT_TYPE_OPTIONS = ["Full-time", "Part-time", "Internship", "Freelance", "Contract", "Self-employed", "No preference"]
const WORK_ARRANGEMENT_OPTIONS = ["Remote", "Hybrid", "On-site", "Flexible", "No preference"]
const LEARNING_MODE_OPTIONS = ["Online learning", "Offline/Classroom", "Hybrid learning", "Self-paced", "Live instructor-led", "University degree", "Professional certification", "No preference"]

export function OnboardingDialog({
  open,
  onClose,
  onComplete,
}: {
  open: boolean
  onClose: () => void
  onComplete: () => void
}) {
  const [step, setStep] = useState(0)
  const [submitting, setSubmitting] = useState(false)

  // Form data
  const [data, setData] = useState<Record<string, any>>({
    phone: "",
    preferredChannel: "WhatsApp",
    currentGrade: "",
    schoolName: "",
    educationBoard: "",
    gpaOrScores: "",
    parentName: "",
    parentRelationship: "",
    parentPhone: "",
    parentEmail: "",
    parentInvolved: "yes",
    targetLevel: "",
    intendedField: "",
    examsPlanned: [] as string[],
    studyDestination: "",
    targetCountries: [] as string[],
    universityTier: "",
    intakeTerm: "",
    budgetTotal: "",
    fundingMechanism: "",
    extracurriculars: "",
    careerObjective: "",
    preferredEmploymentTypes: [] as string[],
    preferredWorkArrangements: [] as string[],
    preferredLearningModes: [] as string[],
  })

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

  const canProceed = () => {
    switch (step) {
      case 0: return data.phone.length >= 10
      case 1: return data.currentGrade && data.educationBoard
      case 2: return true // optional but recommended
      case 3: return data.targetLevel && data.intendedField
      case 4: return data.studyDestination && data.targetCountries.length > 0
      case 5: return data.budgetTotal && data.fundingMechanism
      case 6: return true
      case 7: return true // Preferred Mode — optional, always proceed
      default: return true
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

  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      // Preferred Mode selections (step 8, optional) — omit empty arrays so the
      // DB columns stay NULL when the step is skipped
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
          // Map onboarding fields to profile
          educationLevel: data.currentGrade,
          currentQualification: data.gpaOrScores,
          fieldOfInterest: data.intendedField,
          preferredCountries: data.targetCountries.join(", "),
          budgetRange: data.budgetTotal,
          careerGoals: data.careerObjective,
          // New onboarding fields
          phone: data.phone,
          preferredChannel: data.preferredChannel,
          currentGrade: data.currentGrade,
          schoolName: data.schoolName,
          educationBoard: data.educationBoard,
          gpaOrScores: data.gpaOrScores,
          parentName: data.parentName,
          parentRelationship: data.parentRelationship,
          parentPhone: data.parentPhone,
          parentEmail: data.parentEmail,
          parentInvolved: data.parentInvolved,
          targetLevel: data.targetLevel,
          intendedField: data.intendedField,
          examsPlanned: JSON.stringify(data.examsPlanned),
          studyDestination: data.studyDestination,
          targetCountries: JSON.stringify(data.targetCountries),
          universityTier: data.universityTier,
          intakeTerm: data.intakeTerm,
          budgetTotal: data.budgetTotal,
          fundingMechanism: data.fundingMechanism,
          extracurriculars: data.extracurriculars,
          careerObjective: data.careerObjective,
          onboardingComplete: true,
          ...preferredModePayload,
        }),
      })
      if (!res.ok) throw new Error("Failed to save profile")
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
                {step === 7 && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                    Optional
                  </span>
                )}
              </DialogTitle>
              <DialogDescription>
                Step {step + 1} of {STEPS.length} — Help us personalize your journey
              </DialogDescription>
            </div>
          </div>
          <Progress value={progress} className="mt-4 h-2" />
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
            {/* ===== STEP 0: Contact & Security ===== */}
            {step === 0 && (
              <div className="space-y-4">
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-muted-foreground">
                  <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-emerald-600" />
                  Your data is encrypted and never shared with third parties. We use it only to personalize your university and career recommendations.
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Phone Number <span className="text-destructive">*</span></Label>
                  <Input
                    id="phone"
                    placeholder="+91 98765 43210"
                    value={data.phone}
                    onChange={(e) => update("phone", e.target.value)}
                  />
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
              </div>
            )}

            {/* ===== STEP 1: Academic Profile ===== */}
            {step === 1 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Current Grade / Class <span className="text-destructive">*</span></Label>
                  <Select value={data.currentGrade} onValueChange={(v) => update("currentGrade", v)}>
                    <SelectTrigger><SelectValue placeholder="Select your current grade" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="8th">8th Standard</SelectItem>
                      <SelectItem value="9th">9th Standard</SelectItem>
                      <SelectItem value="10th">10th Standard</SelectItem>
                      <SelectItem value="11th">11th Standard</SelectItem>
                      <SelectItem value="12th">12th Standard</SelectItem>
                      <SelectItem value="UG-1">Undergraduate - 1st Year</SelectItem>
                      <SelectItem value="UG-2">Undergraduate - 2nd Year</SelectItem>
                      <SelectItem value="UG-3">Undergraduate - 3rd Year</SelectItem>
                      <SelectItem value="UG-4">Undergraduate - 4th Year</SelectItem>
                      <SelectItem value="PG">Postgraduate</SelectItem>
                      <SelectItem value="Gap Year">Gap Year</SelectItem>
                      <SelectItem value="Working">Working Professional</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="school">Current / Previous School Name</Label>
                  <Input id="school" placeholder="e.g., Delhi Public School, RK Puram" value={data.schoolName} onChange={(e) => update("schoolName", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Educational Board / Syllabus <span className="text-destructive">*</span></Label>
                  <Select value={data.educationBoard} onValueChange={(v) => update("educationBoard", v)}>
                    <SelectTrigger><SelectValue placeholder="Select your board" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CBSE">CBSE</SelectItem>
                      <SelectItem value="ICSE">ICSE / ISC</SelectItem>
                      <SelectItem value="IB">International Baccalaureate (IB)</SelectItem>
                      <SelectItem value="Cambridge IGCSE">Cambridge IGCSE / A-Levels</SelectItem>
                      <SelectItem value="State Board">State Board</SelectItem>
                      <SelectItem value="NIOS">NIOS</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gpa">Academic Performance / GPA / Recent Scores</Label>
                  <Input id="gpa" placeholder="e.g., 95% in 10th, 8.5 CGPA, or 3.8/4.0 GPA" value={data.gpaOrScores} onChange={(e) => update("gpaOrScores", e.target.value)} />
                </div>
              </div>
            )}

            {/* ===== STEP 2: Parent / Guardian ===== */}
            {step === 2 && (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground">This step is optional but helps us include parents in the planning process.</p>
                <div className="grid gap-3 sm:grid-cols-2">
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
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="parentPhone">Parent Contact Number</Label>
                    <Input id="parentPhone" placeholder="+91 98765 43210" value={data.parentPhone} onChange={(e) => update("parentPhone", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="parentEmail">Parent Email Address</Label>
                    <Input id="parentEmail" type="email" placeholder="parent@example.com" value={data.parentEmail} onChange={(e) => update("parentEmail", e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Are parents actively involved in the planning process?</Label>
                  <Select value={data.parentInvolved} onValueChange={(v) => update("parentInvolved", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="yes">Yes — parents are the primary decision-makers</SelectItem>
                      <SelectItem value="somewhat">Somewhat — we decide together</SelectItem>
                      <SelectItem value="no">No — I make my own decisions</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* ===== STEP 3: Goals & Exams ===== */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Target Study Level <span className="text-destructive">*</span></Label>
                  <Select value={data.targetLevel} onValueChange={(v) => update("targetLevel", v)}>
                    <SelectTrigger><SelectValue placeholder="Select level" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UG">Undergraduate / Bachelor's</SelectItem>
                      <SelectItem value="PG">Postgraduate / Master's</SelectItem>
                      <SelectItem value="Diploma">Diploma / Certificate</SelectItem>
                      <SelectItem value="Doctoral">PhD / Doctoral</SelectItem>
                      <SelectItem value="Foundation">Foundation / Pathway</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Intended Field of Study / Major <span className="text-destructive">*</span></Label>
                  <Select value={data.intendedField} onValueChange={(v) => update("intendedField", v)}>
                    <SelectTrigger><SelectValue placeholder="Select field" /></SelectTrigger>
                    <SelectContent className="max-h-72 scroll-thin">
                      <SelectItem value="Computer Science">Computer Science / IT</SelectItem>
                      <SelectItem value="Engineering">Engineering (Mechanical, Civil, Electrical, etc.)</SelectItem>
                      <SelectItem value="Medicine">Medicine / MBBS / Health Sciences</SelectItem>
                      <SelectItem value="Business">Business / Management / MBA</SelectItem>
                      <SelectItem value="Law">Law</SelectItem>
                      <SelectItem value="Sciences">Sciences (Physics, Chemistry, Biology)</SelectItem>
                      <SelectItem value="Arts & Humanities">Arts & Humanities</SelectItem>
                      <SelectItem value="Design">Design / Architecture</SelectItem>
                      <SelectItem value="Data Science">Data Science / AI</SelectItem>
                      <SelectItem value="Education">Education</SelectItem>
                      <SelectItem value="Hospitality">Hospitality / Tourism</SelectItem>
                      <SelectItem value="Commerce">Commerce / Finance / Accounting</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Competitive Exams Planned or Taken</Label>
                  <p className="text-xs text-muted-foreground">Select all that apply</p>
                  <div className="flex flex-wrap gap-2">
                    {EXAM_OPTIONS.map((exam) => (
                      <button
                        key={exam}
                        type="button"
                        onClick={() => toggleArrayItem("examsPlanned", exam)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                          data.examsPlanned.includes(exam)
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border hover:border-primary/40"
                        )}
                      >
                        {exam}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ===== STEP 4: Destination ===== */}
            {step === 4 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Study Geography Preference <span className="text-destructive">*</span></Label>
                  <Select value={data.studyDestination} onValueChange={(v) => update("studyDestination", v)}>
                    <SelectTrigger><SelectValue placeholder="Select preference" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Abroad">Study Abroad</SelectItem>
                      <SelectItem value="India">Study in India</SelectItem>
                      <SelectItem value="Both">Open to Both India & Abroad</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Target Countries <span className="text-destructive">*</span></Label>
                  <p className="text-xs text-muted-foreground">Select all countries you're interested in</p>
                  <div className="flex flex-wrap gap-2">
                    {COUNTRY_OPTIONS.map((country) => (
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
                <div className="space-y-1.5">
                  <Label>University / College Tier Preference</Label>
                  <Select value={data.universityTier} onValueChange={(v) => update("universityTier", v)}>
                    <SelectTrigger><SelectValue placeholder="Select tier (optional)" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Ivy League">Ivy League (US)</SelectItem>
                      <SelectItem value="Russell Group">Russell Group (UK)</SelectItem>
                      <SelectItem value="Group of Eight">Group of Eight (Australia)</SelectItem>
                      <SelectItem value="TU9">TU9 (Germany)</SelectItem>
                      <SelectItem value="Top NIRF">Top NIRF-ranked (India)</SelectItem>
                      <SelectItem value="IITs/NITs">IITs / NITs (India)</SelectItem>
                      <SelectItem value="Top 100 QS">Top 100 QS World Rankings</SelectItem>
                      <SelectItem value="Top 500 QS">Top 500 QS World Rankings</SelectItem>
                      <SelectItem value="Any">Open to any accredited university</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Intended Intake Term & Year</Label>
                  <Select value={data.intakeTerm} onValueChange={(v) => update("intakeTerm", v)}>
                    <SelectTrigger><SelectValue placeholder="e.g., Fall 2026" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Spring 2026">Spring 2026 (Jan-May)</SelectItem>
                      <SelectItem value="Fall 2026">Fall 2026 (Aug-Dec)</SelectItem>
                      <SelectItem value="Spring 2027">Spring 2027 (Jan-May)</SelectItem>
                      <SelectItem value="Fall 2027">Fall 2027 (Aug-Dec)</SelectItem>
                      <SelectItem value="Spring 2028">Spring 2028 (Jan-May)</SelectItem>
                      <SelectItem value="Fall 2028">Fall 2028 (Aug-Dec)</SelectItem>
                      <SelectItem value="2029+">2029 or later</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* ===== STEP 5: Budget Planning ===== */}
            {step === 5 && (
              <div className="space-y-4">
                <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-muted-foreground">
                  <Wallet className="mr-1 inline h-3.5 w-3.5 text-amber-600" />
                  Your budget helps us recommend universities you can afford and identify scholarship opportunities.
                </div>
                <div className="space-y-1.5">
                  <Label>Total Planned Budget Per Year <span className="text-destructive">*</span></Label>
                  <Select value={data.budgetTotal} onValueChange={(v) => update("budgetTotal", v)}>
                    <SelectTrigger><SelectValue placeholder="Select budget range" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Under ₹5 Lakhs/year">Under ₹5 Lakhs/year (≈$6,000)</SelectItem>
                      <SelectItem value="₹5-15 Lakhs/year">₹5-15 Lakhs/year ($6K-$18K)</SelectItem>
                      <SelectItem value="₹15-30 Lakhs/year">₹15-30 Lakhs/year ($18K-$36K)</SelectItem>
                      <SelectItem value="₹30-50 Lakhs/year">₹30-50 Lakhs/year ($36K-$60K)</SelectItem>
                      <SelectItem value="₹50+ Lakhs/year">₹50+ Lakhs/year ($60K+)</SelectItem>
                      <SelectItem value="Not sure">Not sure yet — need guidance</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Funding Mechanism <span className="text-destructive">*</span></Label>
                  <Select value={data.fundingMechanism} onValueChange={(v) => update("fundingMechanism", v)}>
                    <SelectTrigger><SelectValue placeholder="How will you fund?" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Self-funded">Self-funded / Family savings</SelectItem>
                      <SelectItem value="Loan">Education loan required</SelectItem>
                      <SelectItem value="Scholarship">Scholarships / Financial aid needed</SelectItem>
                      <SelectItem value="Mixed">Mixed (savings + loan + scholarship)</SelectItem>
                      <SelectItem value="Not sure">Not sure — need guidance</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* ===== STEP 6: Profile & Objectives ===== */}
            {step === 6 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="extracurriculars">Extracurricular Activities & Achievements</Label>
                  <Textarea
                    id="extracurriculars"
                    placeholder="e.g., National Science Olympiad Rank 47, School Head Boy, State-level Basketball, Google coding competition finalist, volunteer at NGO..."
                    rows={4}
                    value={data.extracurriculars}
                    onChange={(e) => update("extracurriculars", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">These matter significantly for profile building and scholarships.</p>
                </div>
                <div className="space-y-1.5">
                  <Label>Career Objective After Graduation</Label>
                  <Select value={data.careerObjective} onValueChange={(v) => update("careerObjective", v)}>
                    <SelectTrigger><SelectValue placeholder="What's your plan?" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Work Abroad">Work abroad (post-study work visa)</SelectItem>
                      <SelectItem value="Return India">Return to India for career</SelectItem>
                      <SelectItem value="Research">Research / Academia / PhD</SelectItem>
                      <SelectItem value="Entrepreneurship">Entrepreneurship / Startup</SelectItem>
                      <SelectItem value="Not sure">Not sure yet</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-primary" />
                  <p className="mt-2 text-sm font-medium">You're all set!</p>
                  <p className="text-xs text-muted-foreground">Click "Complete Profile" to unlock your personalized dashboard.</p>
                </div>
              </div>
            )}

            {/* ===== STEP 7: Preferred Mode (optional) ===== */}
            {step === 7 && (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Tell us how you prefer to work and learn. Skip anytime — nothing here is required.
                </p>
                <div className="space-y-2">
                  <Label>Employment Type</Label>
                  <p className="text-xs text-muted-foreground">Select all that apply</p>
                  <div className="flex flex-wrap gap-2">
                    {EMPLOYMENT_TYPE_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleArrayItem("preferredEmploymentTypes", opt)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                          data.preferredEmploymentTypes.includes(opt)
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border hover:border-primary/40"
                        )}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Work Arrangement</Label>
                  <p className="text-xs text-muted-foreground">Select all that apply</p>
                  <div className="flex flex-wrap gap-2">
                    {WORK_ARRANGEMENT_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleArrayItem("preferredWorkArrangements", opt)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                          data.preferredWorkArrangements.includes(opt)
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border hover:border-primary/40"
                        )}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Learning Mode</Label>
                  <p className="text-xs text-muted-foreground">Select all that apply</p>
                  <div className="flex flex-wrap gap-2">
                    {LEARNING_MODE_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleArrayItem("preferredLearningModes", opt)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                          data.preferredLearningModes.includes(opt)
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border hover:border-primary/40"
                        )}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex justify-center pt-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleNext}
                    disabled={submitting}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    Skip this step
                  </Button>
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
          <Button onClick={handleNext} disabled={!canProceed() || submitting}>
            {submitting ? "Saving..." : step === STEPS.length - 1 ? "Complete Profile" : "Continue"}
            {!submitting && <ArrowRight className="ml-1 h-4 w-4" />}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
