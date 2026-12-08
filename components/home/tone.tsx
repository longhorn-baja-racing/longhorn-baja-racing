"use client"

import { useEffect } from "react"

/**
 * The page's light switch. The showroom at the top is dark and the rest of the
 * home page is light; instead of a hard edge between them, the whole page
 * changes at once: it turns light only once the first light section has taken
 * over most of the screen, and turns dark again on the way back up. The colors
 * themselves fade (see the tone rules in globals.css).
 *
 * Without JavaScript nothing is set and every section keeps its own fixed colors.
 */
export default function ToneSwitch({ target }: { target: string }) {
  useEffect(() => {
    const root = document.documentElement
    const el = document.getElementById(target)
    if (!el) return
    let frame = 0
    const update = () => {
      frame = 0
      const top = el.getBoundingClientRect().top
      const vh = window.innerHeight
      // A little hysteresis so the page never flickers when scrolling stops near the line.
      const light = root.dataset.tone === "light" ? top < vh * 0.45 : top < vh * 0.35
      root.dataset.tone = light ? "light" : "dark"
    }
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    // Fade only after the first paint, so a reload mid-page does not animate.
    const ready = requestAnimationFrame(() => requestAnimationFrame(() => root.setAttribute("data-tone-ready", "")))
    window.addEventListener("scroll", queue, { passive: true })
    window.addEventListener("resize", queue)
    return () => {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(ready)
      window.removeEventListener("scroll", queue)
      window.removeEventListener("resize", queue)
      delete root.dataset.tone
      root.removeAttribute("data-tone-ready")
    }
  }, [target])
  return null
}
