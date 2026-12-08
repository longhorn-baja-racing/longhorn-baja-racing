"use client"

import { usePathname } from "next/navigation"
import { useEffect } from "react"

/*
  Scroll reveals. Content below the fold starts covered and is uncovered once,
  top to bottom, when it scrolls into view:
    peel  photos and drawings; the picture inside settles from a slight zoom
          as it is uncovered. Their images start loading well before they
          arrive, so the peel starts the moment they scroll in.
    rise  headings and text blocks: uncovered while lifting into place
    lift  blocks whose photo already peels: they only lift
  Things that arrive together are staggered. Nothing above the fold is touched,
  and with reduced motion (or without JavaScript) nothing is hidden at all.
  When the page is scrolling fast, or a piece is already well inside the
  screen by the time it is noticed, it simply appears: nothing ever sits
  blank waiting for its animation.
  The styles are the "scroll reveals" rules in globals.css.
*/

const PEEL = [".studio-shot-art", ".about-photo", ".team-photo", ".lead-photo", ".product-image", ".drawing-art"].join(",")
const RISE = [".reveal", ".section-title", ".chapter-copy", ".examine .display"].join(",")
const STAGGER = 0.05
const MAX_DELAY = 0.25
/** Longest wait for a late image before uncovering it anyway. */
const IMAGE_WAIT = 350
/** Scrolling faster than this (pixels per millisecond) uncovers pieces at once. */
const FAST = 2.5
/** Reveal transition plus margin, after which the element goes back to its own styles. */
const SETTLE = 1100
/** How far ahead of the screen images start loading: one and a half screens. */
const PRELOAD = "0px 0px 150% 0px"

function loaded(el: Element): Promise<void> {
  const img = el.querySelector("img")
  if (!img || (img.complete && img.naturalWidth)) return Promise.resolve()
  return new Promise((done) => {
    const finish = () => {
      clearTimeout(timer)
      img.removeEventListener("load", finish)
      img.removeEventListener("error", finish)
      done()
    }
    const timer = setTimeout(finish, IMAGE_WAIT)
    img.addEventListener("load", finish)
    img.addEventListener("error", finish)
  })
}

export default function Reveal() {
  const pathname = usePathname()
  useEffect(() => {
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const marked: HTMLElement[] = []
    const fold = window.innerHeight

    const mark = (el: HTMLElement, kind: string) => {
      if (el.dataset.reveal || el.getBoundingClientRect().top < fold) return
      el.dataset.reveal = kind
      marked.push(el)
    }
    document.querySelectorAll<HTMLElement>(PEEL).forEach((el) => mark(el, "peel"))
    document.querySelectorAll<HTMLElement>(RISE).forEach((el) => mark(el, el.querySelector(PEEL) ? "lift" : "rise"))

    // How fast the page is scrolling, smoothed over the last few events.
    let speed = 0
    let lastY = window.scrollY
    let lastT = performance.now()
    const onScroll = () => {
      const now = performance.now()
      const dt = Math.max(1, now - lastT)
      speed = speed * 0.5 + (Math.abs(window.scrollY - lastY) / dt) * 0.5
      lastY = window.scrollY
      lastT = now
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    const rushed = (el: HTMLElement) =>
      speed > FAST && performance.now() - lastT < 150 || el.getBoundingClientRect().top < window.innerHeight * 0.6

    const show = (el: HTMLElement, delay: number) => {
      if (rushed(el)) {
        el.dataset.instant = ""
        delay = 0
      }
      el.style.setProperty("--d", `${delay}s`)
      el.dataset.shown = ""
      const t = setTimeout(() => {
        timers.delete(t)
        delete el.dataset.reveal
        delete el.dataset.shown
        delete el.dataset.instant
        el.style.removeProperty("--d")
      }, SETTLE + delay * 1000)
      timers.add(t)
    }

    const io = new IntersectionObserver(
      (entries) => {
        const arriving = entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target as HTMLElement)
          .sort((a, b) => {
            const ra = a.getBoundingClientRect()
            const rb = b.getBoundingClientRect()
            return Math.round(ra.top - rb.top) || ra.left - rb.left
          })
        arriving.forEach((el, i) => {
          io.unobserve(el)
          const delay = Math.min(MAX_DELAY, i * STAGGER)
          if (el.dataset.reveal === "peel" && !rushed(el)) loaded(el).then(() => show(el, delay))
          else show(el, delay)
        })
      },
      { rootMargin: "0px 0px -8% 0px" },
    )
    marked.forEach((el) => io.observe(el))

    // Images are lazy, and browsers do not load images inside a covered block,
    // so pull in every image in a marked block early: photos are ready when
    // they peel, and nothing changes size after the page has scrolled.
    const ahead = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          ahead.unobserve(e.target)
          e.target.querySelectorAll("img").forEach((img) => {
            img.loading = "eager"
            img.decode().catch(() => {})
          })
        }
      },
      { rootMargin: PRELOAD },
    )
    for (const el of marked) if (el.querySelector("img")) ahead.observe(el)

    return () => {
      window.removeEventListener("scroll", onScroll)
      io.disconnect()
      ahead.disconnect()
      timers.forEach(clearTimeout)
      for (const el of marked) {
        delete el.dataset.reveal
        delete el.dataset.shown
        delete el.dataset.instant
        el.style.removeProperty("--d")
      }
    }
  }, [pathname])
  return null
}
