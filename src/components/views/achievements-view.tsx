"use client"

/**
 * Achievements & Certifications — Student-submitted, never auto-generated.
 * Students add their own achievements and certifications with verification status.
 */

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Award, BadgeCheck, Plus, Trash2, ExternalLink, Loader2, ShieldCheck } from "lucide-react"

type Achievement = {
  id: string; title: string; description: string | null; category: string;
  issuingOrganization: string | null; achievementDate: string | null; verificationUrl: string | null;
}
type Certification = {
  id: string; name: string; issuingOrganization: string | null; subject: string | null;
  issueDate: string | null; expirationDate: string | null; credentialId: string | null;
  verificationUrl: string | null; verificationStatus: string;
}

const ACHIEVEMENT_CATEGORIES = [
  "Academic", "Competition", "Hackathon", "Research", "Sports",
  "Leadership", "Volunteer", "Project", "Extracurricular", "Scholarship",
]

export function AchievementsView() {
  const qc = useQueryClient()
  const [tab, setTab] = useState("achievements")
  const [dialogOpen, setDialogOpen] = useState(false)

  // Achievements
  const { data: achData, isLoading: achLoading } = useQuery<{ achievements: Achievement[] }>({
    queryKey: ["achievements"],
    queryFn: async () => {
      const r = await fetch("/api/achievements")
      if (r.status === 401) return { achievements: [] }
      if (!r.ok) throw new Error("Failed")
      return r.json()
    },
  })
  const addAchMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const r = await fetch("/api/achievements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
      if (!r.ok) throw new Error("Failed")
      return r.json()
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["achievements"] }); toast.success("Achievement added"); setDialogOpen(false) },
    onError: () => toast.error("Failed to add achievement"),
  })
  const delAchMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetch(`/api/achievements/${id}`, { method: "DELETE" })
      if (!r.ok) throw new Error("Failed")
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["achievements"] }); toast.success("Removed") },
  })

  // Certifications
  const { data: certData, isLoading: certLoading } = useQuery<{ certifications: Certification[] }>({
    queryKey: ["certifications"],
    queryFn: async () => {
      const r = await fetch("/api/certifications")
      if (r.status === 401) return { certifications: [] }
      if (!r.ok) throw new Error("Failed")
      return r.json()
    },
  })
  const addCertMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const r = await fetch("/api/certifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
      if (!r.ok) throw new Error("Failed")
      return r.json()
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["certifications"] }); toast.success("Certification added"); setDialogOpen(false) },
    onError: () => toast.error("Failed to add certification"),
  })
  const delCertMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetch(`/api/certifications/${id}`, { method: "DELETE" })
      if (!r.ok) throw new Error("Failed")
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["certifications"] }); toast.success("Removed") },
  })

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <Award className="h-3.5 w-3.5" /> My Achievements & Certifications
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          <span className="gradient-text">Showcase Your Accomplishments</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Add your achievements and certifications. All entries are student-submitted — only mark verified when authenticity has been checked.
        </p>
      </header>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="achievements">Achievements ({achData?.achievements?.length || 0})</TabsTrigger>
          <TabsTrigger value="certifications">Certifications ({certData?.certifications?.length || 0})</TabsTrigger>
        </TabsList>

        {/* Achievements tab */}
        <TabsContent value="achievements" className="mt-4 space-y-4">
          <AddAchievementDialog
            open={dialogOpen && tab === "achievements"}
            onOpenChange={setDialogOpen}
            onAdd={(data) => addAchMutation.mutate(data)}
            isLoading={addAchMutation.isPending}
          />
          {achLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ) : achData?.achievements?.length === 0 ? (
            <EmptyState icon={Award} title="No achievements yet" desc="Add your academic, competition, or project achievements to showcase." />
          ) : (
            <div className="grid gap-3">
              {achData?.achievements?.map((a) => (
                <Card key={a.id}>
                  <CardContent className="flex items-start justify-between gap-3 p-4">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{a.title}</h3>
                        <Badge variant="secondary">{a.category}</Badge>
                        {a.achievementDate && <span className="text-xs text-muted-foreground">{a.achievementDate}</span>}
                      </div>
                      {a.description && <p className="mt-1 text-sm text-muted-foreground">{a.description}</p>}
                      {a.issuingOrganization && <p className="mt-1 text-xs text-muted-foreground">By: {a.issuingOrganization}</p>}
                      {a.verificationUrl && (
                        <a href={a.verificationUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline">
                          <ExternalLink className="h-3 w-3" /> Verification link
                        </a>
                      )}
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => delAchMutation.mutate(a.id)}>
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Certifications tab */}
        <TabsContent value="certifications" className="mt-4 space-y-4">
          <AddCertificationDialog
            open={dialogOpen && tab === "certifications"}
            onOpenChange={setDialogOpen}
            onAdd={(data) => addCertMutation.mutate(data)}
            isLoading={addCertMutation.isPending}
          />
          {certLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ) : certData?.certifications?.length === 0 ? (
            <EmptyState icon={BadgeCheck} title="No certifications yet" desc="Add certifications you've earned to showcase your skills." />
          ) : (
            <div className="grid gap-3">
              {certData?.certifications?.map((c) => (
                <Card key={c.id}>
                  <CardContent className="flex items-start justify-between gap-3 p-4">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{c.name}</h3>
                        <VerificationBadge status={c.verificationStatus} />
                      </div>
                      {c.issuingOrganization && <p className="mt-1 text-xs text-muted-foreground">Issued by: {c.issuingOrganization}</p>}
                      {c.subject && <p className="text-xs text-muted-foreground">Subject: {c.subject}</p>}
                      <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
                        {c.issueDate && <span>Issued: {c.issueDate}</span>}
                        {c.expirationDate && <span>Expires: {c.expirationDate}</span>}
                        {c.credentialId && <span>ID: {c.credentialId}</span>}
                      </div>
                      {c.verificationUrl && (
                        <a href={c.verificationUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline">
                          <ExternalLink className="h-3 w-3" /> Verify
                        </a>
                      )}
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => delCertMutation.mutate(c.id)}>
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

function VerificationBadge({ status }: { status: string }) {
  if (status === "verified") return <Badge className="gap-1 bg-emerald-500/10 text-emerald-600 border-emerald-500/30"><ShieldCheck className="h-3 w-3" /> Verified</Badge>
  if (status === "verification-link-provided") return <Badge variant="outline" className="gap-1"><ExternalLink className="h-3 w-3" /> Link provided</Badge>
  if (status === "verification-failed") return <Badge variant="outline" className="gap-1 text-red-500">Verification failed</Badge>
  return <Badge variant="outline">Not verified</Badge>
}

function EmptyState({ icon: Icon, title, desc }: { icon: React.ElementType; title: string; desc: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-16 text-center">
        <Icon className="h-10 w-10 text-muted-foreground" />
        <h3 className="mt-3 font-semibold">{title}</h3>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">{desc}</p>
      </CardContent>
    </Card>
  )
}

function AddAchievementDialog({ open, onOpenChange, onAdd, isLoading }: {
  open: boolean; onOpenChange: (o: boolean) => void; onAdd: (data: Record<string, unknown>) => void; isLoading: boolean;
}) {
  const [form, setForm] = useState({ title: "", description: "", category: "Academic", issuingOrganization: "", achievementDate: "", verificationUrl: "" })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button><Plus className="mr-1 h-4 w-4" /> Add Achievement</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add Achievement</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Title *</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., First Place in National Hackathon" /></div>
          <div><Label>Description</Label><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Category</Label>
              <select className="w-full rounded-md border bg-background px-3 py-2 text-sm" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {ACHIEVEMENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div><Label>Date</Label><Input type="month" value={form.achievementDate} onChange={(e) => setForm({ ...form, achievementDate: e.target.value })} /></div>
          </div>
          <div><Label>Issuing Organization</Label><Input value={form.issuingOrganization} onChange={(e) => setForm({ ...form, issuingOrganization: e.target.value })} /></div>
          <div><Label>Verification URL (optional)</Label><Input value={form.verificationUrl} onChange={(e) => setForm({ ...form, verificationUrl: e.target.value })} placeholder="https://" /></div>
        </div>
        <DialogFooter>
          <Button onClick={() => onAdd(form)} disabled={!form.title || isLoading}>
            {isLoading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plus className="mr-1 h-4 w-4" />} Add
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AddCertificationDialog({ open, onOpenChange, onAdd, isLoading }: {
  open: boolean; onOpenChange: (o: boolean) => void; onAdd: (data: Record<string, unknown>) => void; isLoading: boolean;
}) {
  const [form, setForm] = useState({ name: "", issuingOrganization: "", subject: "", issueDate: "", expirationDate: "", credentialId: "", verificationUrl: "" })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline"><Plus className="mr-1 h-4 w-4" /> Add Certification</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add Certification</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Certificate Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., AWS Certified Solutions Architect" /></div>
          <div><Label>Issuing Organization</Label><Input value={form.issuingOrganization} onChange={(e) => setForm({ ...form, issuingOrganization: e.target.value })} placeholder="e.g., Amazon Web Services" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Subject</Label><Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
            <div><Label>Credential ID</Label><Input value={form.credentialId} onChange={(e) => setForm({ ...form, credentialId: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Issue Date</Label><Input type="month" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} /></div>
            <div><Label>Expiration Date</Label><Input type="month" value={form.expirationDate} onChange={(e) => setForm({ ...form, expirationDate: e.target.value })} /></div>
          </div>
          <div><Label>Verification URL</Label><Input value={form.verificationUrl} onChange={(e) => setForm({ ...form, verificationUrl: e.target.value })} placeholder="https://" /></div>
          <p className="text-[10px] text-muted-foreground">Providing a verification URL marks the status as "link provided". Only mark "verified" after actual verification.</p>
        </div>
        <DialogFooter>
          <Button onClick={() => onAdd(form)} disabled={!form.name || isLoading}>
            {isLoading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plus className="mr-1 h-4 w-4" />} Add
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
