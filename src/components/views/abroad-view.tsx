"use client"

import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { motion } from "framer-motion"
import { useStudentProfile } from "@/hooks/use-student-profile"
import {
  Globe2,
  MapPin,
  Landmark,
  Coins,
  Languages,
  GraduationCap,
  Plane,
  Briefcase,
  Wallet,
  CalendarClock,
  FileCheck,
  BookOpen,
  Building2,
  ArrowRight,
  CheckCircle2,
  Info,
  Award,
  TrendingUp,
  Users,
  Banknote,
  Rocket,
  ShieldCheck,
  Search,
  Compass,
  Sparkles,
  Star,
} from "lucide-react"
import { useAppStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs"
import { CountryFlag } from "@/components/country-flag"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

type CountryListItem = {
  id: string
  name: string
  code: string
  flagEmoji: string | null
  region: string | null
  capital: string | null
  currency: string | null
  language: string | null
  popularCourses: string[]
}

type CountryDetail = CountryListItem & {
  about: string
  educationSystem: string
  visaProcess: string
  postStudyWork: string
  costOfLiving: string
  tuitionRange: string
  admissionCycle: string
  workWhileStudy: string | null
  imageUrl: string | null
  documentsRequired: string[]
  intakeMonths: string[]
  whyCountry: {
    jobOpportunities: string
    immigrantSeats: string
    recessionInfo: string
    yearsToCitizenship: string
  } | null
  prBenefits: string[]
  inDemandOccupations: {
    count: number
    occupations: string[]
  } | null
  prPathways: string | null
}

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
}

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
}

export function AbroadView() {
  const { params, setView } = useAppStore()
  const paramsCode = (params?.code as string | undefined)?.toUpperCase()
  const [selectedCode, setSelectedCode] = useState<string | null>(paramsCode ?? null)
  const [lastParamsCode, setLastParamsCode] = useState<string | undefined>(paramsCode)
  const [activeTab, setActiveTab] = useState("overview")
  const [searchQ, setSearchQ] = useState("")

  // --- Unified profile integration (ENTER ONCE, USE EVERYWHERE) ---
  // Countries the student listed as study destinations in their profile get
  // a "Preferred destination" badge and float to the top of the list.
  const { profile, signals } = useStudentProfile()
  const preferredNames = useMemo(
    () => signals.studyCountryNames.map((n) => n.toLowerCase()),
    [signals.studyCountryNames]
  )
  const isPreferred = (name: string) =>
    !!profile &&
    preferredNames.some(
      (t) => t.includes(name.toLowerCase()) || name.toLowerCase().includes(t)
    )

  if (paramsCode && paramsCode !== lastParamsCode) {
    setLastParamsCode(paramsCode)
    setSelectedCode(paramsCode)
  }

  const { data: countries, isLoading: listLoading } = useQuery<CountryListItem[]>({
    queryKey: ["countries", "list"],
    queryFn: async () => {
      const res = await fetch("/api/countries")
      if (!res.ok) throw new Error("Failed to load countries")
      return res.json()
    },
    staleTime: 5 * 60 * 1000,
    meta: { onError: () => toast.error("Couldn't load countries") },
  })

  if (!selectedCode && countries && countries.length > 0) {
    setSelectedCode(countries[0].code)
  }

  const { data: detail, isLoading: detailLoading } = useQuery<CountryDetail>({
    queryKey: ["country", selectedCode],
    queryFn: async () => {
      const res = await fetch(`/api/countries?code=${selectedCode}`)
      if (!res.ok) throw new Error("Failed to load country")
      return res.json()
    },
    enabled: !!selectedCode,
    staleTime: 5 * 60 * 1000,
    meta: { onError: () => toast.error("Couldn't load country details") },
  })

  const filteredCountries = (countries ?? []).filter((c) => {
    if (!searchQ.trim()) return true
    const q = searchQ.toLowerCase()
    return (
      c.name.toLowerCase().includes(q) ||
      (c.region ?? "").toLowerCase().includes(q) ||
      (c.capital ?? "").toLowerCase().includes(q)
    )
  })
  // Preferred destinations from the student profile come first.
  const orderedCountries = useMemo(() => {
    if (!profile || preferredNames.length === 0) return filteredCountries
    return [...filteredCountries].sort((a, b) => {
      const aPref = preferredNames.some(
        (t) => t.includes(a.name.toLowerCase()) || a.name.toLowerCase().includes(t)
      )
        ? 0
        : 1
      const bPref = preferredNames.some(
        (t) => t.includes(b.name.toLowerCase()) || b.name.toLowerCase().includes(t)
      )
        ? 0
        : 1
      return aPref - bPref
    })
  }, [filteredCountries, profile, preferredNames])

  return (
    <div className="flex flex-col">
      {/* ===== Hero Banner ===== */}
      <section className="relative overflow-hidden">
        <div className="hero-blobs absolute inset-0" aria-hidden />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-background" aria-hidden />
        <div className="relative mx-auto max-w-7xl px-4 pb-8 pt-14 sm:px-6 sm:pt-16 lg:px-8 lg:pb-12 lg:pt-20">
          <motion.div initial="hidden" animate="show" variants={container} className="flex flex-col items-center text-center">
            <motion.div variants={fadeUp}>
              <Badge className="gap-1.5 rounded-full border-0 bg-gradient-to-r from-[#00754a] to-[#0a84d8] px-3 py-1 text-xs text-white shadow-sm">
                <Globe2 className="h-3.5 w-3.5" />
                25 Destinations Worldwide
              </Badge>
            </motion.div>
            <motion.h1 variants={fadeUp} className="mt-4 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              Study <span className="gradient-text-rainbow">Abroad</span>
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
              Complete country-by-country guidance on education systems, visa processes,
              costs, scholarships, post-study work, immigration pathways, and PR benefits.
            </motion.p>
            <motion.div variants={fadeUp} className="mt-6 flex flex-wrap justify-center gap-2">
              {["Visa Process", "Tuition & Costs", "Post-Study Work", "PR Pathways", "In-Demand Jobs"].map((tag) => (
                <Badge key={tag} variant="outline" className="border-primary/30 bg-card/50 px-3 py-1 text-xs font-medium">
                  {tag}
                </Badge>
              ))}
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ===== Country Grid + Detail ===== */}
      <section className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        {/* Search bar */}
        <div className="mb-6 flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search countries by name, region, or capital..."
              className="pl-9"
              aria-label="Search countries"
            />
          </div>
          <Badge variant="secondary" className="shrink-0">
            {filteredCountries.length} of {countries?.length ?? 0}
          </Badge>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* ---------- Country grid (left) ---------- */}
          <aside className="lg:col-span-4 xl:col-span-3">
            <div className="lg:sticky lg:top-20">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <Compass className="h-4 w-4" />
                Destinations
              </h2>

              {listLoading ? (
                <div className="grid gap-2">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 rounded-xl" />
                  ))}
                </div>
              ) : (
                <div className="grid max-h-[70vh] gap-2 overflow-y-auto scroll-thin pr-1">
                  {orderedCountries.map((c) => {
                    const isActive = c.code === selectedCode
                    const preferred = isPreferred(c.name)
                    return (
                      <button
                        key={c.id}
                        onClick={() => setSelectedCode(c.code)}
                        className={cn(
                          "card-hover flex items-center gap-3 rounded-xl border bg-card p-2.5 text-left transition-all",
                          isActive
                            ? "ring-2 ring-primary border-primary/40 bg-primary/5"
                            : "hover:border-primary/30",
                          preferred && !isActive && "border-primary/40 bg-primary/5"
                        )}
                      >
                        <CountryFlag code={c.code} name={c.name} size="lg" className="rounded-md shadow-sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">
                            {c.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {preferred ? (
                              <span className="inline-flex items-center gap-1 font-medium text-primary">
                                <Sparkles className="h-3 w-3" />
                                Your preferred destination
                              </span>
                            ) : (
                              c.region ?? "—"
                            )}
                          </p>
                        </div>
                        {isActive ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                        ) : preferred ? (
                          <Star className="h-4 w-4 shrink-0 text-primary" />
                        ) : null}
                      </button>
                    )
                  })}
                  {filteredCountries.length === 0 && (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      No countries found.
                    </p>
                  )}
                </div>
              )}
            </div>
          </aside>

          {/* ---------- Detail panel (right) ---------- */}
          <section className="lg:col-span-8 xl:col-span-9">
            {!selectedCode ? (
              <Card className="rounded-2xl p-10 text-center">
                <Globe2 className="mx-auto h-10 w-10 text-muted-foreground" />
                <p className="mt-3 text-sm text-muted-foreground">
                  Select a country to view its complete guide.
                </p>
              </Card>
            ) : detailLoading || !detail ? (
              <DetailSkeleton />
            ) : (
              <motion.div
                key={detail.code}
                initial="hidden"
                animate="show"
                variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}
                className="flex flex-col gap-6"
              >
                {/* ===== Country Header ===== */}
                <motion.div variants={fadeUp}>
                  <Card className="overflow-hidden rounded-2xl border-primary/15">
                    {/* Gradient header band */}
                    <div className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-6 sm:p-8">
                      <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-primary/8 blur-3xl" />
                      <div className="pointer-events-none absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-chart-2/8 blur-3xl" />
                      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex items-center gap-4">
                          <CountryFlag code={detail.code} name={detail.name} size="xl" className="rounded-lg shadow-md" />
                          <div>
                            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                              {detail.name}
                            </h2>
                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5" />
                                {detail.region ?? "—"}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Landmark className="h-3.5 w-3.5" />
                                {detail.capital ?? "—"}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Coins className="h-3.5 w-3.5" />
                                {detail.currency ?? "—"}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Languages className="h-3.5 w-3.5" />
                                {detail.language ?? "—"}
                              </span>
                            </div>
                          </div>
                        </div>
                        <Badge className="self-start bg-gradient-to-r from-[#00754a] to-[#0a84d8] text-white">
                          {detail.code}
                        </Badge>
                      </div>
                    </div>

                    {/* Quick stats bar */}
                    <CardContent className="grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-4">
                      <QuickStat icon={Wallet} label="Tuition" value={detail.tuitionRange} />
                      <QuickStat icon={Coins} label="Living Cost" value={detail.costOfLiving} />
                      <QuickStat icon={CalendarClock} label="Intakes" value={detail.intakeMonths?.join(", ") ?? "—"} />
                      <QuickStat icon={Briefcase} label="Work While Study" value={detail.workWhileStudy ?? "—"} />
                    </CardContent>

                    {/* CTA buttons */}
                    <CardContent className="flex flex-col gap-3 pt-2 sm:flex-row">
                      <Button
                        onClick={() => setView("courses", { countryId: detail.id })}
                        className="btn-gradient border-0 text-white sm:flex-1"
                      >
                        <BookOpen className="h-4 w-4" />
                        View Courses
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setView("universities", { countryId: detail.id })}
                        className="sm:flex-1"
                      >
                        <Building2 className="h-4 w-4" />
                        View Universities
                      </Button>
                    </CardContent>
                  </Card>
                </motion.div>

                {/* ===== Tabs ===== */}
                <motion.div variants={fadeUp}>
                  <Card className="rounded-2xl p-2 sm:p-3">
                    <Tabs value={activeTab} onValueChange={setActiveTab}>
                      <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1.5 bg-transparent p-1">
                        <TabsTrigger value="overview" className="gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm">
                          <Info className="h-3.5 w-3.5" /> Overview
                        </TabsTrigger>
                        <TabsTrigger value="education" className="gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm">
                          <GraduationCap className="h-3.5 w-3.5" /> Education
                        </TabsTrigger>
                        <TabsTrigger value="visa" className="gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm">
                          <FileCheck className="h-3.5 w-3.5" /> Visa
                        </TabsTrigger>
                        <TabsTrigger value="work" className="gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm">
                          <Briefcase className="h-3.5 w-3.5" /> Work
                        </TabsTrigger>
                        <TabsTrigger value="costs" className="gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm">
                          <Wallet className="h-3.5 w-3.5" /> Costs
                        </TabsTrigger>
                        <TabsTrigger value="apply" className="gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm">
                          <CalendarClock className="h-3.5 w-3.5" /> Apply
                        </TabsTrigger>
                        <TabsTrigger value="docs" className="gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm">
                          <FileCheck className="h-3.5 w-3.5" /> Documents
                        </TabsTrigger>
                        {/* Immigration & PR tabs */}
                        <TabsTrigger value="why" className="gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/5 px-3.5 py-1.5 text-sm font-medium text-amber-700 hover:bg-amber-500/10 dark:text-amber-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500 data-[state=active]:to-orange-500 data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:border-transparent">
                          <TrendingUp className="h-3.5 w-3.5" /> Why {detail.name}
                        </TabsTrigger>
                        <TabsTrigger value="pr" className="gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/5 px-3.5 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-500 data-[state=active]:to-teal-500 data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:border-transparent">
                          <Award className="h-3.5 w-3.5" /> PR Benefits
                        </TabsTrigger>
                        <TabsTrigger value="demand" className="gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/5 px-3.5 py-1.5 text-sm font-medium text-sky-700 hover:bg-sky-500/10 dark:text-sky-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-sky-500 data-[state=active]:to-blue-500 data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:border-transparent">
                          <Users className="h-3.5 w-3.5" /> In-Demand Jobs
                        </TabsTrigger>
                        <TabsTrigger value="pathways" className="gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/5 px-3.5 py-1.5 text-sm font-medium text-violet-700 hover:bg-violet-500/10 dark:text-violet-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-violet-500 data-[state=active]:to-purple-500 data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:border-transparent">
                          <Rocket className="h-3.5 w-3.5" /> PR Pathways
                        </TabsTrigger>
                      </TabsList>

                      <div className="mt-4 px-1 pb-2">
                        {/* Overview */}
                        <TabsContent value="overview">
                          <Section icon={Info} title="About" body={detail.about} />
                          <div className="mt-5 grid gap-3 sm:grid-cols-2">
                            <Fact icon={Landmark} label="Capital" value={detail.capital} />
                            <Fact icon={Coins} label="Currency" value={detail.currency} />
                            <Fact icon={Languages} label="Language" value={detail.language} />
                            <Fact icon={MapPin} label="Region" value={detail.region} />
                          </div>
                        </TabsContent>

                        {/* Education */}
                        <TabsContent value="education">
                          <Section icon={GraduationCap} title="Education System" body={detail.educationSystem} />
                          <div className="mt-5">
                            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Popular courses
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {detail.popularCourses?.length ? (
                                detail.popularCourses.map((p) => (
                                  <Badge key={p} variant="secondary" className="font-normal">
                                    {p}
                                  </Badge>
                                ))
                              ) : (
                                <p className="text-sm text-muted-foreground">No data available.</p>
                              )}
                            </div>
                          </div>
                        </TabsContent>

                        {/* Visa */}
                        <TabsContent value="visa">
                          <Section icon={FileCheck} title="Visa Process" body={detail.visaProcess} />
                        </TabsContent>

                        {/* Work */}
                        <TabsContent value="work">
                          <Section icon={Briefcase} title="Post-Study Work" body={detail.postStudyWork} />
                          {detail.workWhileStudy && (
                            <div className="mt-4">
                              <Section icon={Wallet} title="Work While Studying" body={detail.workWhileStudy} compact />
                            </div>
                          )}
                        </TabsContent>

                        {/* Costs */}
                        <TabsContent value="costs">
                          <Section icon={Wallet} title="Cost of Living" body={detail.costOfLiving} />
                          <div className="mt-4">
                            <Section icon={GraduationCap} title="Tuition Range" body={detail.tuitionRange} compact />
                          </div>
                        </TabsContent>

                        {/* Apply */}
                        <TabsContent value="apply">
                          <Section icon={CalendarClock} title="Admission Cycle" body={detail.admissionCycle} />
                          {detail.intakeMonths?.length > 0 && (
                            <div className="mt-5">
                              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Intake months
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {detail.intakeMonths.map((m) => (
                                  <Badge key={m} variant="secondary" className="bg-primary/10 text-primary">
                                    {m}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}
                        </TabsContent>

                        {/* Documents */}
                        <TabsContent value="docs">
                          <Section
                            icon={FileCheck}
                            title="Documents Required"
                            body="Make sure you have the following documents ready before applying."
                          />
                          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                            {detail.documentsRequired?.length ? (
                              detail.documentsRequired.map((d) => (
                                <li key={d} className="flex items-start gap-2 rounded-lg border bg-card/50 p-3 text-sm">
                                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                  <span>{d}</span>
                                </li>
                              ))
                            ) : (
                              <li className="text-sm text-muted-foreground">No document list available.</li>
                            )}
                          </ul>
                        </TabsContent>

                        {/* Why */}
                        <TabsContent value="why">
                          {detail.whyCountry ? (
                            <div className="space-y-4">
                              <Section icon={Briefcase} title="Job Opportunities" body={detail.whyCountry.jobOpportunities} />
                              <Section icon={Users} title="Immigrant Seats & Quotas" body={detail.whyCountry.immigrantSeats} />
                              <Section icon={TrendingUp} title="Economic Outlook & Recession History" body={detail.whyCountry.recessionInfo} />
                              <Section icon={Landmark} title="Years to Citizenship" body={detail.whyCountry.yearsToCitizenship} />
                              <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-muted-foreground">
                                <Info className="mr-1 inline h-3.5 w-3.5 text-amber-600" />
                                Immigration rules change frequently. Verify with official government sources (e.g.{" "}
                                {detail.code === "CA" ? "IRCC" : detail.code === "AU" ? "Home Affairs" : detail.code === "GB" ? "UKVI" : detail.code === "US" ? "USCIS" : detail.code === "DE" ? "Make it in Germany" : "the official immigration portal"}{" "}
                                ) before making decisions.
                              </p>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground">Detailed "why" guidance is not available for this country yet.</p>
                          )}
                        </TabsContent>

                        {/* PR Benefits */}
                        <TabsContent value="pr">
                          {detail.prBenefits?.length ? (
                            <Section icon={Award} title={`Benefits of Permanent Residency in ${detail.name}`} body="Permanent residency offers significant advantages over a temporary visa. Key benefits include:" />
                          ) : (
                            <p className="text-sm text-muted-foreground">PR benefits information is not available for this country yet.</p>
                          )}
                          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                            {detail.prBenefits?.length ? (
                              detail.prBenefits.map((b, i) => {
                                const Icon = [Banknote, ShieldCheck, Users, Wallet, GraduationCap, Rocket, Briefcase][i % 7] || CheckCircle2
                                return (
                                  <li key={i} className="flex items-start gap-2 rounded-lg border bg-card/50 p-3 text-sm">
                                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                    <span>{b}</span>
                                  </li>
                                )
                              })
                            ) : (
                              <li className="text-sm text-muted-foreground">No benefits listed.</li>
                            )}
                          </ul>
                        </TabsContent>

                        {/* In-Demand Jobs */}
                        <TabsContent value="demand">
                          {detail.inDemandOccupations ? (
                            <div className="space-y-4">
                              <div className="flex items-center gap-3 rounded-xl border bg-card/50 p-4">
                                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                  <Briefcase className="h-6 w-6" />
                                </div>
                                <div>
                                  <p className="text-2xl font-bold text-primary">{detail.inDemandOccupations.count}</p>
                                  <p className="text-sm text-muted-foreground">in-demand occupations listed for {detail.name}</p>
                                </div>
                              </div>
                              <Section icon={TrendingUp} title="In-Demand Occupations" body={`Roles currently in demand across ${detail.name}'s labour market. These often qualify for fast-track work visas and PR pathways.`} />
                              <div className="flex flex-wrap gap-2">
                                {detail.inDemandOccupations.occupations.map((o, i) => (
                                  <Badge key={i} variant="secondary" className="bg-primary/10 text-primary">{o}</Badge>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground">In-demand occupations data is not available for this country yet.</p>
                          )}
                        </TabsContent>

                        {/* PR Pathways */}
                        <TabsContent value="pathways">
                          {detail.prPathways ? (
                            <div className="space-y-4">
                              <Section icon={Rocket} title={`PR Pathways for ${detail.name}`} body={detail.prPathways} />
                              <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-muted-foreground">
                                <Info className="mr-1 inline h-3.5 w-3.5 text-amber-600" />
                                The pathways above are general guidance compiled from publicly available sources (2025-2026).
                                Eligibility, points, and quotas change — always verify with the official immigration authority
                                and consider a registered migration agent (MARA for Australia, ICCRC for Canada, OISC for UK).
                              </p>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground">PR pathways information is not available for this country yet.</p>
                          )}
                        </TabsContent>
                      </div>
                    </Tabs>
                  </Card>
                </motion.div>

                {/* Footer CTAs */}
                <motion.div variants={fadeUp} className="flex flex-col gap-3 sm:flex-row">
                  <Button onClick={() => setView("courses", { countryId: detail.id })} className="sm:flex-1">
                    <BookOpen className="h-4 w-4" />
                    View Courses in {detail.name}
                    <ArrowRight className="ml-1 h-4 w-4" />
                  </Button>
                  <Button variant="outline" onClick={() => setView("scholarships")} className="sm:flex-1">
                    <Award className="h-4 w-4" />
                    Find Scholarships
                  </Button>
                </motion.div>
              </motion.div>
            )}
          </section>
        </div>
      </section>
    </div>
  )
}

function Section({
  icon: Icon,
  title,
  body,
  compact = false,
}: {
  icon: React.ElementType
  title: string
  body: string
  compact?: boolean
}) {
  return (
    <div className={cn(compact ? "" : "rounded-xl border bg-card/40 p-4")}>
      <div className="flex items-center gap-2 text-primary">
        <Icon className="h-4 w-4" />
        <h3 className="text-sm font-semibold uppercase tracking-wide">{title}</h3>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  )
}

function Fact({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType
  label: string
  value: string | null | undefined
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card/50 p-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium">{value ?? "—"}</p>
      </div>
    </div>
  )
}

function QuickStat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType
  label: string
  value: string | null | undefined
}) {
  return (
    <div className="rounded-xl border bg-card/40 p-3">
      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5 text-primary" />
        {label}
      </div>
      <p className="mt-1 line-clamp-2 text-xs font-medium text-foreground/90">{value ?? "—"}</p>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-52 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
      </div>
    </div>
  )
}
