"use client"

/**
 * Opportunities — Curated External Portal Directory
 * Shows verified government and official portals for internships and jobs.
 * No fake listings. No scraped data. Just legitimate external links.
 */

import { useQuery } from "@tanstack/react-query"
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ExternalLink, ShieldCheck, Calendar, Loader2, Building2, Briefcase, GraduationCap, Globe2 } from "lucide-react"

type Resource = {
  id: string
  resourceType: string
  name: string
  description: string | null
  url: string
  category: string | null
  provider: string | null
  isVerified: boolean
  lastVerifiedDate: string | null
}

const TYPE_CONFIG: Record<string, { label: string; icon: React.ElementType; desc: string }> = {
  internship: { label: "Internships", icon: GraduationCap, desc: "Find verified internship opportunities through official government portals" },
  job: { label: "Jobs", icon: Briefcase, desc: "Explore job opportunities through official employment portals" },
  skill: { label: "Skill Development", icon: Building2, desc: "Government platforms for skill development and certification" },
  career: { label: "Career Guidance", icon: Globe2, desc: "Official career guidance and counseling resources" },
}

export function OpportunitiesView() {
  const { data, isLoading } = useQuery<{ resources: Resource[] }>({
    queryKey: ["external-resources"],
    queryFn: async () => {
      const r = await fetch("/api/external-resources")
      if (!r.ok) throw new Error("Failed")
      return r.json()
    },
  })

  const resources = data?.resources || []
  const byType = (type: string) => resources.filter((r) => r.resourceType === type)

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <Briefcase className="h-3.5 w-3.5" /> Opportunities
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          <span className="gradient-text">Internships, Jobs & Skill Development</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Curated directory of verified government and official portals. EduCompass does not own these listings —
          you'll be redirected to the official platforms to apply.
        </p>
      </header>

      {/* Important notice */}
      <Card className="mb-6 border-primary/20 bg-primary/5">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 shrink-0 text-primary mt-0.5" />
            <div className="text-sm">
              <p className="font-medium">About these resources</p>
              <p className="mt-1 text-xs text-muted-foreground">
                These are official government portals and verified platforms. EduCompass links to them for your convenience
                but does not control their content. Always verify opportunities on the official platform before applying.
                EduCompass never fabricates job listings or internship opportunities.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : (
        <Tabs defaultValue="internship">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4">
            {Object.entries(TYPE_CONFIG).map(([key, cfg]) => (
              <TabsTrigger key={key} value={key} className="gap-1.5">
                <cfg.icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{cfg.label}</span>
                <span className="sm:hidden">{cfg.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          {Object.entries(TYPE_CONFIG).map(([key, cfg]) => (
            <TabsContent key={key} value={key} className="mt-4">
              <p className="mb-4 text-sm text-muted-foreground">{cfg.desc}</p>
              <div className="grid gap-3">
                {byType(key).length === 0 ? (
                  <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No resources in this category yet.</CardContent></Card>
                ) : (
                  byType(key).map((r) => (
                    <Card key={r.id} className="transition-all hover:border-primary/30 hover:shadow-sm">
                      <CardContent className="flex items-start justify-between gap-4 p-4">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold">{r.name}</h3>
                            {r.isVerified && (
                              <Badge variant="outline" className="gap-1 border-emerald-500/30 text-emerald-600">
                                <ShieldCheck className="h-3 w-3" /> Verified
                              </Badge>
                            )}
                            {r.category && <Badge variant="secondary">{r.category}</Badge>}
                          </div>
                          {r.description && <p className="mt-1.5 text-sm text-muted-foreground">{r.description}</p>}
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                            {r.provider && (
                              <span className="inline-flex items-center gap-1">
                                <Building2 className="h-3 w-3" /> {r.provider}
                              </span>
                            )}
                            {r.lastVerifiedDate && (
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3 w-3" /> Verified {r.lastVerifiedDate}
                              </span>
                            )}
                          </div>
                        </div>
                        <Button asChild size="sm" variant="outline">
                          <a href={r.url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="mr-1 h-3.5 w-3.5" /> Visit
                          </a>
                        </Button>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  )
}
