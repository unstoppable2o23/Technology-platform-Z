import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Palette, Globe, Puzzle, Mail, Monitor, ArrowRight } from "lucide-react"

export default function InstitutionSettingsHome() {
  const sections = [
    {
      href: "/institution/settings/branding",
      icon: Palette,
      title: "Branding",
      description: "Logo, favicon, colours, typography, welcome message — with live preview.",
    },
    {
      href: "/institution/settings/domains",
      icon: Globe,
      title: "Domains",
      description: "EduCompass subdomains and verified custom domains for your portal.",
    },
    {
      href: "/institution/settings/modules",
      icon: Puzzle,
      title: "Modules",
      description: "Enable or disable the 19 EduCompass modules for your members.",
    },
    {
      href: "/institution/settings/emails",
      icon: Mail,
      title: "Email Templates",
      description: "Institution-branded templates — configure and preview (no delivery yet).",
    },
    {
      href: "/institution/settings/website",
      icon: Monitor,
      title: "Public Website",
      description: "Your public institutional page: banner, about, contact, features.",
    },
  ]

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Institution Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          White-label configuration for your institution on the EduCompass platform.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {sections.map((s) => (
          <Link key={s.href} href={s.href} className="group">
            <Card className="h-full transition-colors group-hover:border-primary/50">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <s.icon className="h-4.5 w-4.5" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </div>
                <CardTitle className="mt-2 text-base">{s.title}</CardTitle>
                <CardDescription className="text-xs">{s.description}</CardDescription>
              </CardHeader>
              <CardContent className="pt-0" />
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
