"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { motion } from "framer-motion"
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
  Briefcase as BriefcaseIcon,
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

export function AbroadView() {
  const { params, setView } = useAppStore()
  const paramsCode = (params?.code as string | undefined)?.toUpperCase()
  const [selectedCode, setSelectedCode] = useState<string | null>(paramsCode ?? null)
  // Track the last params.code we applied so we can sync on prop changes
  // without calling setState inside an effect.
  const [lastParamsCode, setLastParamsCode] = useState<string | undefined>(paramsCode)
  const [activeTab, setActiveTab] = useState("overview")

  // Sync selectedCode when navigating here with a new code param.
  // (Adjusting state during render is the React-recommended pattern for this.)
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

  // Auto-select the first country when the list loads and nothing is selected.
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

  const selectedList = countries?.find((c) => c.code === selectedCode) ?? null

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      {/* Header */}
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">
          Study Abroad
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Choose your destination
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Pick a country to see a complete guide — education system, visa
          process, costs, intakes, documents, post-study work and more.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ---------- Country list (left / top) ---------- */}
        <aside className="lg:col-span-1">
          <div className="lg:sticky lg:top-20">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-muted-foreground">
                {countries?.length ?? 0} destinations
              </h2>
            </div>

            {listLoading ? (
              <div className="grid gap-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="grid max-h-[640px] gap-2 overflow-y-auto scroll-thin pr-1 sm:grid-cols-2 lg:grid-cols-1">
                {countries?.map((c) => {
                  const isActive = c.code === selectedCode
                  return (
                    <button
                      key={c.id}
                      onClick={() => setSelectedCode(c.code)}
                      className={cn(
                        "card-hover flex items-center gap-3 rounded-xl border bg-card p-3 text-left transition-colors",
                        isActive
                          ? "ring-2 ring-primary border-primary/40"
                          : "hover:border-primary/30"
                      )}
                    >
                      <CountryFlag code={c.code} name={c.name} size="lg" className="rounded-md shadow-sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {c.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {c.region ?? "—"}
                        </p>
                      </div>
                      {isActive && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </aside>

        {/* ---------- Detail panel ---------- */}
        <section className="lg:col-span-2">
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
              {/* Country header card */}
              <motion.div variants={fadeUp}>
                <Card className="overflow-hidden rounded-2xl">
                  <div className="relative bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-6 sm:p-8">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-4">
                        <CountryFlag code={detail.code} name={detail.name} size="xl" className="rounded-lg shadow-sm" />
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
                      <Badge variant="secondary" className="self-start">
                        {detail.code}
                      </Badge>
                    </div>
                  </div>

                  <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row">
                    <Button
                      onClick={() => setView("courses", { countryId: detail.id })}
                      className="sm:flex-1"
                    >
                      <BookOpen className="h-4 w-4" />
                      View Courses in {detail.name}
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

              {/* Tabs */}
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
                      {/* Immigration & PR tabs — distinct accent colors */}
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
                        <Section
                          icon={Info}
                          title="About"
                          body={detail.about}
                        />
                        <div className="mt-5 grid gap-3 sm:grid-cols-2">
                          <Fact icon={Landmark} label="Capital" value={detail.capital} />
                          <Fact icon={Coins} label="Currency" value={detail.currency} />
                          <Fact icon={Languages} label="Language" value={detail.language} />
                          <Fact icon={MapPin} label="Region" value={detail.region} />
                        </div>
                      </TabsContent>

                      {/* Education */}
                      <TabsContent value="education">
                        <Section
                          icon={GraduationCap}
                          title="Education System"
                          body={detail.educationSystem}
                        />
                        <div className="mt-5">
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Popular courses
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {detail.popularCourses?.length ? (
                              detail.popularCourses.map((p) => (
                                <Badge
                                  key={p}
                                  variant="secondary"
                                  className="font-normal"
                                >
                                  {p}
                                </Badge>
                              ))
                            ) : (
                              <p className="text-sm text-muted-foreground">
                                No data available.
                              </p>
                            )}
                          </div>
                        </div>
                      </TabsContent>

                      {/* Visa */}
                      <TabsContent value="visa">
                        <Section
                          icon={Plane}
                          title="Visa Process"
                          body={detail.visaProcess}
                        />
                      </TabsContent>

                      {/* Work */}
                      <TabsContent value="work">
                        <Section
                          icon={Briefcase}
                          title="Post-Study Work"
                          body={detail.postStudyWork}
                        />
                        {detail.workWhileStudy && (
                          <div className="mt-5">
                            <Section
                              icon={Briefcase}
                              title="Work While Studying"
                              body={detail.workWhileStudy}
                              compact
                            />
                          </div>
                        )}
                      </TabsContent>

                      {/* Costs */}
                      <TabsContent value="costs">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Card className="gap-2 rounded-xl p-4">
                            <div className="flex items-center gap-2 text-primary">
                              <Wallet className="h-4 w-4" />
                              <p className="text-xs font-semibold uppercase tracking-wide">
                                Tuition
                              </p>
                            </div>
                            <p className="text-sm">{detail.tuitionRange}</p>
                          </Card>
                          <Card className="gap-2 rounded-xl p-4">
                            <div className="flex items-center gap-2 text-primary">
                              <Coins className="h-4 w-4" />
                              <p className="text-xs font-semibold uppercase tracking-wide">
                                Cost of Living
                              </p>
                            </div>
                            <p className="text-sm">{detail.costOfLiving}</p>
                          </Card>
                        </div>
                      </TabsContent>

                      {/* Apply */}
                      <TabsContent value="apply">
                        <Section
                          icon={CalendarClock}
                          title="Admission Cycle"
                          body={detail.admissionCycle}
                        />
                        <div className="mt-5">
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Intake months
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {detail.intakeMonths?.length ? (
                              detail.intakeMonths.map((m) => (
                                <Badge key={m} variant="outline" className="font-normal">
                                  {m}
                                </Badge>
                              ))
                            ) : (
                              <p className="text-sm text-muted-foreground">
                                No intake data available.
                              </p>
                            )}
                          </div>
                        </div>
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
                              <li
                                key={d}
                                className="flex items-start gap-2 rounded-lg border bg-card/50 p-3 text-sm"
                              >
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                <span>{d}</span>
                              </li>
                            ))
                          ) : (
                            <li className="text-sm text-muted-foreground">
                              No document list available.
                            </li>
                          )}
                        </ul>
                      </TabsContent>

                      {/* Why [Country] */}
                      <TabsContent value="why">
                        {detail.whyCountry ? (
                          <div className="space-y-4">
                            <Section
                              icon={Briefcase}
                              title="Job Opportunities"
                              body={detail.whyCountry.jobOpportunities}
                            />
                            <Section
                              icon={Users}
                              title="Immigrant Seats & Quotas"
                              body={detail.whyCountry.immigrantSeats}
                            />
                            <Section
                              icon={TrendingUp}
                              title="Economic Outlook & Recession History"
                              body={detail.whyCountry.recessionInfo}
                            />
                            <Section
                              icon={Landmark}
                              title="Years to Citizenship"
                              body={detail.whyCountry.yearsToCitizenship}
                            />
                            <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-muted-foreground">
                              <Info className="mr-1 inline h-3.5 w-3.5 text-amber-600" />
                              Immigration rules change frequently. Verify with
                              official government sources (e.g.{" "}
                              {detail.code === "CA"
                                ? "IRCC"
                                : detail.code === "AU"
                                ? "Home Affairs"
                                : detail.code === "GB"
                                ? "UKVI"
                                : detail.code === "US"
                                ? "USCIS"
                                : detail.code === "DE"
                                ? "Make it in Germany"
                                : "the official immigration portal"}{" "}
                              ) before making decisions.
                            </p>
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            Detailed "why" guidance is not available for this
                            country yet.
                          </p>
                        )}
                      </TabsContent>

                      {/* PR Benefits */}
                      <TabsContent value="pr">
                        {detail.prBenefits?.length ? (
                          <Section
                            icon={Award}
                            title={`Benefits of Permanent Residency in ${detail.name}`}
                            body="Permanent residency offers significant advantages over a temporary visa. Key benefits include:"
                          />
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            PR benefits information is not available for this
                            country yet.
                          </p>
                        )}
                        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                          {detail.prBenefits?.length ? (
                            detail.prBenefits.map((b, i) => {
                              const Icon =
                                [
                                  Banknote,
                                  ShieldCheck,
                                  Users,
                                  Wallet,
                                  GraduationCap,
                                  Rocket,
                                  Briefcase,
                                ][i % 7] || CheckCircle2
                              return (
                                <li
                                  key={i}
                                  className="flex items-start gap-2 rounded-lg border bg-card/50 p-3 text-sm"
                                >
                                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                  <span>{b}</span>
                                </li>
                              )
                            })
                          ) : (
                            <li className="text-sm text-muted-foreground">
                              No benefits listed.
                            </li>
                          )}
                        </ul>
                      </TabsContent>

                      {/* In-Demand Occupations */}
                      <TabsContent value="demand">
                        {detail.inDemandOccupations ? (
                          <div className="space-y-4">
                            <div className="flex items-center gap-3 rounded-xl border bg-card/50 p-4">
                              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                <Briefcase className="h-6 w-6" />
                              </div>
                              <div>
                                <p className="text-2xl font-bold text-primary">
                                  {detail.inDemandOccupations.count}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                  in-demand occupations listed for{" "}
                                  {detail.name}
                                </p>
                              </div>
                            </div>
                            <Section
                              icon={TrendingUp}
                              title="In-Demand Occupations"
                              body={`Roles currently in demand across ${detail.name}'s labour market. These often qualify for fast-track work visas and PR pathways.`}
                            />
                            <div className="flex flex-wrap gap-2">
                              {detail.inDemandOccupations.occupations.map(
                                (o, i) => (
                                  <Badge
                                    key={i}
                                    variant="secondary"
                                    className="bg-primary/10 text-primary"
                                  >
                                    {o}
                                  </Badge>
                                )
                              )}
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            In-demand occupations data is not available for this
                            country yet.
                          </p>
                        )}
                      </TabsContent>

                      {/* PR Pathways */}
                      <TabsContent value="pathways">
                        {detail.prPathways ? (
                          <div className="space-y-4">
                            <Section
                              icon={Rocket}
                              title={`PR Pathways for ${detail.name}`}
                              body={detail.prPathways}
                            />
                            <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-muted-foreground">
                              <Info className="mr-1 inline h-3.5 w-3.5 text-amber-600" />
                              The pathways above are general guidance compiled
                              from publicly available sources (2025-2026).
                              Eligibility, points, and quotas change — always
                              verify with the official immigration authority
                              and consider a registered migration agent (MARA
                              for Australia, ICCRC for Canada, OISC for UK).
                            </p>
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            PR pathways information is not available for this
                            country yet.
                          </p>
                        )}
                      </TabsContent>
                    </div>
                  </Tabs>
                </Card>
              </motion.div>

              {/* Footer CTAs */}
              <motion.div
                variants={fadeUp}
                className="flex flex-col gap-3 sm:flex-row"
              >
                <Button
                  onClick={() => setView("courses", { countryId: detail.id })}
                  className="sm:flex-1"
                >
                  <BookOpen className="h-4 w-4" />
                  Browse Courses in {selectedList?.name ?? detail.name}
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setView("scholarships")}
                  className="sm:flex-1"
                >
                  <Award className="h-4 w-4" />
                  Find Scholarships
                </Button>
              </motion.div>
            </motion.div>
          )}
        </section>
      </div>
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
        <h3 className="text-sm font-semibold uppercase tracking-wide">
          {title}
        </h3>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {body}
      </p>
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
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="truncate text-sm font-medium">{value ?? "—"}</p>
      </div>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-44 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-12 rounded-xl" />
      </div>
    </div>
  )
}
