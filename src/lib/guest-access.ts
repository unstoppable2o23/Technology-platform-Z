"use client"

/**
 * Guest Access utilities — determines if the current user is a guest
 * and provides signup prompt helpers.
 */

import { useAppStore } from "@/lib/store"
import { useState, useCallback, useEffect, useRef } from "react"

/**
 * Hook: returns true if the user is NOT logged in (guest).
 */
export function useIsGuest() {
  const session = useAppStore((s) => s.session)
  return !session
}

/**
 * Hook: manages the signup prompt modal state.
 * Shows the prompt at most once per session to avoid interrupting guests.
 */
const PROMPT_KEY = "educompass-signup-prompted"

export function useSignupPrompt() {
  const [isOpen, setIsOpen] = useState(false)
  const setAuthOpen = useAppStore((s) => s.setAuthOpen)
  const setView = useAppStore((s) => s.setView)

  const showPrompt = useCallback(() => {
    // Don't show repeatedly in the same session
    if (typeof window !== "undefined") {
      const shown = window.sessionStorage.getItem(PROMPT_KEY)
      if (shown) return
      window.sessionStorage.setItem(PROMPT_KEY, "1")
    }
    setIsOpen(true)
  }, [])

  const closePrompt = useCallback(() => setIsOpen(false), [])

  const createAccount = useCallback(() => {
    setIsOpen(false)
    setAuthOpen(true)
  }, [setAuthOpen])

  const login = useCallback(() => {
    setIsOpen(false)
    setAuthOpen(true)
  }, [setAuthOpen])

  return { isOpen, showPrompt, closePrompt, createAccount, login }
}

/**
 * Guest limit — how many preview items guests see.
 */
export const GUEST_PREVIEW_LIMIT = 3

/**
 * Free guest exploration window (seconds). Once it ends, the signup form is
 * shown automatically and further navigation requires an account.
 */
export const GUEST_EXPLORE_SECONDS = 100

/** sessionStorage key holding the epoch-ms timestamp when the guest began browsing */
const GUEST_START_KEY = "educompass-guest-start"

/**
 * Hook: drives the 100-second guest exploration timer.
 *
 * - Starts when a guest begins browsing (first app mount), persisted in
 *   sessionStorage so refreshing the page does not reset the countdown.
 * - Pauses while the browser tab is hidden (time away is not browsing time).
 * - When the window expires, flags the store (`guestTimeExpired`) so every
 *   navigation attempt opens the signup form, and auto-opens the signup form.
 * - Clears itself as soon as the user logs in (and restarts fresh on logout).
 *
 * Returns the seconds remaining (null while inactive / for logged-in users).
 */
export function useGuestExplorationTimer() {
  const session = useAppStore((s) => s.session)
  const sessionLoading = useAppStore((s) => s.sessionLoading)
  const setGuestTimeExpired = useAppStore((s) => s.setGuestTimeExpired)
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  const firedRef = useRef(false)

  useEffect(() => {
    if (sessionLoading) return

    // Logged in — clear all guest timer state (a logout later starts fresh).
    // Note: no need to reset `secondsLeft` here — the component renders nothing
    // for logged-in users, and a fresh tick recomputes it on logout.
    if (session) {
      firedRef.current = false
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(GUEST_START_KEY)
      }
      setGuestTimeExpired(false)
      return
    }

    // Guest — start (or resume) the exploration window.
    if (typeof window === "undefined") return
    firedRef.current = false

    let start = Date.now()
    const stored = window.sessionStorage.getItem(GUEST_START_KEY)
    const parsed = stored ? Number(stored) : NaN
    if (!Number.isNaN(parsed) && parsed > 0) {
      start = parsed
    } else {
      window.sessionStorage.setItem(GUEST_START_KEY, String(start))
    }

    let hiddenAt: number | null = null

    const tick = () => {
      // Don't count time while the tab is hidden — the guest isn't browsing.
      if (document.hidden) return
      const elapsed = Math.floor((Date.now() - start) / 1000)
      const remaining = Math.max(0, GUEST_EXPLORE_SECONDS - elapsed)
      setSecondsLeft(remaining)
      if (remaining <= 0) {
        // If an auth dialog is already open, wait for it to close before
        // surfacing the signup form (never hijack a dialog mid-use).
        if (useAppStore.getState().authOpen) return
        if (!firedRef.current) {
          firedRef.current = true
          setGuestTimeExpired(true)
          // Automatically display the signup form.
          useAppStore.getState().setAuthOpen(true, "signup")
        }
      }
    }

    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now()
      } else if (hiddenAt !== null) {
        // Shift the start time forward so hidden time is not counted.
        start += Date.now() - hiddenAt
        hiddenAt = null
        window.sessionStorage.setItem(GUEST_START_KEY, String(start))
        tick()
      }
    }

    const initialTick = window.setTimeout(tick, 0)
    const interval = window.setInterval(tick, 1000)
    document.addEventListener("visibilitychange", onVisibility)

    return () => {
      window.clearTimeout(initialTick)
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [session, sessionLoading, setGuestTimeExpired])

  return { secondsLeft, totalSeconds: GUEST_EXPLORE_SECONDS }
}
