"use client"

/**
 * Intelligent Auto-Scroll Hook
 * ============================
 * Implements the auto-scroll behavior for assessment/profile forms:
 * - Single-choice questions: auto-advance after 300-500ms delay
 * - Multiple-choice questions: NO auto-advance (manual Continue button)
 * - Searchable dropdowns: advance after dropdown closes
 * - Respects reduced-motion preference
 * - Accounts for sticky header offset
 */

import { useCallback, useRef, useEffect } from "react"

const STICKY_HEADER_OFFSET = 80 // px — height of the sticky nav
const AUTO_ADVANCE_DELAY = 400 // ms — delay before auto-advancing

/**
 * Scroll an element into view smoothly, accounting for the sticky header.
 */
export function scrollIntoViewWithOffset(elementId: string) {
  if (typeof window === "undefined") return
  const el = document.getElementById(elementId)
  if (!el) return

  // Respect reduced-motion preference
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

  const y = el.getBoundingClientRect().top + window.scrollY - STICKY_HEADER_OFFSET - 16
  window.scrollTo({
    top: y,
    behavior: prefersReducedMotion ? "auto" : "smooth",
  })

  // Move focus to the element for keyboard accessibility
  setTimeout(() => {
    const focusable = el.querySelector<HTMLElement>(
      "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
    )
    if (focusable) focusable.focus()
  }, prefersReducedMotion ? 0 : 500)
}

/**
 * Hook: auto-advance for single-choice selections.
 * Returns a callback to call when a single-choice option is selected.
 * After the delay, it calls onAdvance.
 */
export function useAutoAdvance(onAdvance: () => void, enabled = true) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelledRef = useRef(false)

  const schedule = useCallback(() => {
    if (!enabled) return
    cancelledRef.current = false

    // Cancel any existing timer
    if (timerRef.current) clearTimeout(timerRef.current)

    timerRef.current = setTimeout(() => {
      if (!cancelledRef.current) {
        onAdvance()
      }
    }, AUTO_ADVANCE_DELAY)
  }, [onAdvance, enabled])

  const cancel = useCallback(() => {
    cancelledRef.current = true
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  return { schedule, cancel }
}

/**
 * Determine if a step is single-choice (auto-advance) or multi-choice (manual).
 */
export function isSingleChoiceStep(stepId: string): boolean {
  const singleChoiceSteps = [
    "education", "stream", "academic-background", "mode",
    "budget", "duration", "career-goal", "experience-level",
    "preferred-destination", "learning-mode",
  ]
  return singleChoiceSteps.some((s) => stepId.toLowerCase().includes(s))
}
