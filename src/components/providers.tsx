"use client"

import { SessionProvider } from "next-auth/react"
import { ThemeProvider } from "next-themes"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useState, useEffect } from "react"
import { useAppStore } from "@/lib/store"

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { refetchOnWindowFocus: false, retry: 1 },
        },
      })
  )
  const setSession = useAppStore((s) => s.setSession)
  const setSessionLoading = useAppStore((s) => s.setSessionLoading)
  const setTenantBrand = useAppStore((s) => s.setTenantBrand)
  const setModuleState = useAppStore((s) => s.setModuleState)
  const session = useAppStore((s) => s.session)

  useEffect(() => {
    let cancelled = false
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return
        if (data?.user) {
          setSession({
            id: data.user.id,
            email: data.user.email,
            name: data.user.name,
            role: data.user.role,
            isSuperAdmin: data.user.isSuperAdmin === true,
          })
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSessionLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [setSession, setSessionLoading])

  // ---- Phase 4: white-label tenant resolution + module state ----------
  // The brand is resolved SERVER-SIDE from the request hostname by
  // /api/tenant/resolve (public projection only — the client can never
  // claim a tenant). Fetched once per page load: the hostname does not
  // change during client-side navigation.
  useEffect(() => {
    let cancelled = false
    fetch("/api/tenant/resolve")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return
        if (data?.status === "tenant" && data.institution) {
          const i = data.institution
          setTenantBrand({
            institutionId: i.id,
            code: i.code,
            displayName: i.displayName,
            shortName: i.shortName,
            tagline: i.tagline,
            welcomeMessage: i.welcomeMessage,
            footerText: i.footerText ?? null,
            contactEmail: i.contactEmail ?? null,
            contactPhone: i.contactPhone ?? null,
            websiteUrl: i.websiteUrl ?? null,
            logos: i.logos,
          })
        } else {
          setTenantBrand(null)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [setTenantBrand])

  // Module state follows the session (guests/platform users → all modules).
  useEffect(() => {
    if (!session) {
      setModuleState(null)
      return
    }
    let cancelled = false
    fetch("/api/modules/me")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return
        if (data && typeof data.enforced === "boolean" && data.modules) {
          setModuleState({ enforced: data.enforced, modules: data.modules })
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [session, setModuleState])

  return (
    <SessionProvider>
      <ThemeProvider
        attribute="class"
        defaultTheme="light"
        enableSystem
        disableTransitionOnChange
      >
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </ThemeProvider>
    </SessionProvider>
  )
}
