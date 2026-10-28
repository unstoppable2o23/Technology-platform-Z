"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import {
  ShieldCheck,
  Info,
  FileText,
  Brain,
  Plane,
  Wallet,
  GraduationCap,
  AlertCircle,
} from "lucide-react"

const SECTIONS = [
  {
    icon: Info,
    title: "Information Accuracy & Verification",
    body: "All content on EduCompass — including tuition fees, rankings, admission requirements, visa procedures, immigration quotas, scholarship details, career statistics, and examination patterns — is compiled from publicly available sources and provided for general informational purposes only. Policies, fees, and quotas are subject to change without notice. Users are strongly advised to verify all information directly with official sources, including university websites, government immigration portals, and recognised examination boards, prior to making any decisions.",
  },
  {
    icon: ShieldCheck,
    title: "No Affiliation or Endorsement",
    body: "EduCompass is an independent educational guidance platform. It is not affiliated with, endorsed by, or sponsored by any university, college, examination board, government authority, or scholarship provider referenced on this platform. All university names, logos, and trademarks, examination names, and institutional names remain the property of their respective owners and are used solely for identification and informational purposes. University logos displayed on this platform are fetched directly from each institution's official website and are used in a directory context with links to the respective official websites.",
  },
  {
    icon: FileText,
    title: "Mock Tests & Practice Material",
    body: "The mock tests and practice questions available on EduCompass are original, examination-style questions developed by our editorial team. They do not replicate official examination content and are not affiliated with or approved by any examination board. Performance on these practice tests does not guarantee any specific outcome on official examinations. Examination formats and scoring methodologies are revised periodically — always consult the relevant official examination website for current details.",
  },
  {
    icon: Brain,
    title: "Psychometric Assessments",
    body: "The psychometric assessments offered on EduCompass are based on publicly validated academic frameworks, including the Holland (RIASEC) model of career interests and the Big Five (OCEAN) model of personality. These assessments are designed for self-exploration and career guidance purposes only. They are not clinical diagnostic instruments and should not replace professional career counselling, psychological evaluation, or medical advice for significant life or career decisions.",
  },
  {
    icon: Plane,
    title: "Immigration & Permanent Residency",
    body: "Immigration targets, permanent residency pathways, visa requirements, and citizenship eligibility criteria are governed by national legislation and are subject to change by government policy. The guidance provided reflects publicly available information as of 2025–2026 and should not be construed as legal advice. Users are strongly encouraged to consult the official immigration authority of the destination country and, where appropriate, engage a registered migration agent (such as MARA-registered agents for Australia, CICC-registered for Canada, or OISC-regulated for the United Kingdom) before submitting any application.",
  },
  {
    icon: Wallet,
    title: "Salary & Career Outlook",
    body: "Salary ranges, employment projections, and career outlook information presented on this platform are indicative estimates derived from publicly available labour market data. Actual compensation and employment outcomes vary considerably based on geographic location, professional experience, employer, industry sector, economic conditions, and individual circumstances.",
  },
  {
    icon: GraduationCap,
    title: "No Guarantee of Outcomes",
    body: "EduCompass provides information, tools, and resources intended to support users in their educational and professional pursuits. The platform does not guarantee admission to any institution, approval of any visa or scholarship application, or any particular employment or salary outcome. All outcomes depend upon the individual's qualifications, preparation, and circumstances.",
  },
  {
    icon: AlertCircle,
    title: "Limitation of Liability",
    body: "Users assume full responsibility for verifying the accuracy of all information, meeting application deadlines, and complying with the requirements of their chosen institutions and destination countries. EduCompass, its operators, and its contributors shall not be liable for any losses, damages, or consequences arising from decisions made on the basis of information provided on this platform.",
  },
]

export function DisclaimerDialog() {
  const [open, setOpen] = useState(false)

  // Register a global trigger so the footer link can open this dialog
  // without prop drilling or a shared store.
  useEffect(() => {
    ;(window as any).openDisclaimer = () => setOpen(true)
    return () => {
      delete (window as any).openDisclaimer
    }
  }, [])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[88vh] sm:max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <DialogTitle className="text-xl">
                Disclaimer &amp; Data Sources
              </DialogTitle>
              <DialogDescription className="mt-0.5">
                Please read this information carefully before relying on any
                content on EduCompass.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="max-h-[64vh] pr-4">
          <div className="space-y-5">
            {SECTIONS.map((section, i) => {
              const Icon = section.icon
              return (
                <section key={i} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-semibold">{section.title}</h3>
                  </div>
                  <p className="pl-9 text-sm leading-relaxed text-muted-foreground">
                    {section.body}
                  </p>
                </section>
              )
            })}

            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
              <p className="text-xs leading-relaxed text-muted-foreground">
                <strong className="text-foreground">Data currency:</strong>{" "}
                Information on this platform was last reviewed and updated in
                2025–2026. Immigration quotas, tuition fees, examination
                patterns, and scholarship deadlines are revised periodically by
                the relevant authorities. Always confirm current details with
                official sources before applying.
              </p>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Badge variant="outline" className="gap-1 text-xs">
                <Info className="h-3 w-3" />
                Last updated: 2025
              </Badge>
              <p className="text-xs text-muted-foreground">
                © {new Date().getFullYear()} EduCompass. All rights reserved.
              </p>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
