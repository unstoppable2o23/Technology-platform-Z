"use client"

/**
 * Guest Access utilities — determines if the current user is a guest
 * and provides signup prompt helpers.
 */

import { useAppStore } from "@/lib/store"
import { useState, useCallback } from "react"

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
