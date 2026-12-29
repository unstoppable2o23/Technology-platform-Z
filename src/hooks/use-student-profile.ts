"use client"

/**
 * useStudentProfile — the ONE hook every EduCompass tool uses to read the
 * unified student profile. Guests (401) and users without a saved profile
 * both resolve to `profile: null` — tools then behave exactly as before
 * (no profile = no personalization, no blocking, no crash).
 */

import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { deriveProfileSignals, type ProfileSignals, type ProfileLike } from "@/lib/profile-signals"

export type { ProfileSignals, ProfileLike }

export function useStudentProfile() {
  const { data, isLoading } = useQuery<{ profile: ProfileLike | null }>({
    queryKey: ["profile"],
    queryFn: async () => {
      const r = await fetch("/api/profile")
      if (r.status === 401) return { profile: null }
      if (!r.ok) throw new Error("Failed to load profile")
      return r.json()
    },
    retry: 1,
    staleTime: 60_000,
  })

  const profile = data?.profile ?? null
  const signals: ProfileSignals = useMemo(() => deriveProfileSignals(profile), [profile])

  return {
    profile,
    signals,
    isLoading,
    /** Logged in and a saved profile exists. */
    hasProfile: !!profile,
    /** True while we genuinely cannot know yet (guests resolve false quickly). */
    isPending: isLoading,
  }
}
