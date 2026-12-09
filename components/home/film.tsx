"use client"

import { useEffect, useRef, useState, type CSSProperties } from "react"
import { preload } from "react-dom"
import { asset, siteConfig } from "@/lib/site"
import Arrow from "@/components/site/arrow"
import ScrollCue from "./scroll-cue"

/*
  Full-screen studio film of the car (rendered in Blender from the team's CAD).
  It plays muted and loops for as long as it is on screen: scrolling away only
  pauses it until it is back in view. Only the pause button stops it.

  It stays a still (the poster frame) when the visitor asked for less motion or
  less data, on very weak devices, or when the first seconds of playback show
  the device cannot keep up. If autoplay is refused (iOS Low Power Mode) it
  shows the poster with a play button.

  While the film plays at the top of the page and the visitor leaves the page
  alone for a few seconds, the copy steps aside: the title and buttons sink
  away and the name settles along the bottom on one line. Any movement, touch,
  key, or scroll brings them back.
*/
const AV1 = 'video/mp4; codecs="av01.0.08M.08"'
/**
 * The film opens with a fade from black and ends on a lit frame, so a plain
 * loop would cut to black. Instead every pass starts at frame 72 (about three
 * seconds in), the frame the posters (poster.webp, poster-portrait.webp) are
 * made from: the poster covers the video until it is there, and near the end
 * the poster fades back in before the video starts over under it.
 */
const POSTER_AT = 71 / 24
/** Seconds before the end at which the video starts fading back to the poster. */
const FADE_AT = 0.8
/** Phones get the tall cut of the film and its poster. */
const TALL = "(max-aspect-ratio: 4/5)"
/** How long the visitor must leave the page alone before the copy steps aside. */
const REST_AFTER = 4500

type Nav = Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number }

/**
 * AV1 is half the size, but decoding it in software costs a lot of CPU (and
 * battery), so only devices that decode it in hardware get it. Everyone else
 * gets H.264, which every device decodes in hardware.
 */
async function hardwareAv1(el: HTMLVideoElement) {
  const caps = navigator.mediaCapabilities
  if (!caps) return false
  const tall = window.matchMedia("(max-aspect-ratio: 4/5)").matches
  try {
    const info = await caps.decodingInfo({
      type: "file",
      video: { contentType: AV1, width: tall ? 608 : 1920, height: 1080, bitrate: 1_400_000, framerate: 24 },
    })
    return info.supported && info.powerEfficient && el.canPlayType(AV1) !== ""
  } catch {
    return false
  }
}

/**
 * Too weak to decode a full-screen film smoothly: two cores or less, or under
 * 2 GB of memory. Only Chromium reports deviceMemory, and only there is the
 * core count trusted: every browser on iOS (all WebKit) reports at most 2
 * cores as a fingerprinting guard, which would leave every iPhone on the
 * still. Elsewhere the dropped-frame check below catches devices that lag.
 */
function weakDevice() {
  const nav = navigator as Nav
  if (nav.deviceMemory === undefined) return false
  return nav.deviceMemory < 2 || (navigator.hardwareConcurrency || 4) <= 2
}

export default function Film() {
  const video = useRef<HTMLVideoElement>(null)
  const userPaused = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [still, setStill] = useState(false)
  const [resting, setResting] = useState(false)

  useEffect(() => {
    const el = video.current
    if (!el) return
    const nav = navigator as Nav
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!nav.connection?.saveData
    const onPlay = () => setPlaying(true)
    // Reaching the end fires a pause just before the loop starts over (see
    // onEnded); that pause must not wake the resting copy.
    const onPause = () => { if (!el.ended) setPlaying(false) }
    el.addEventListener("play", onPlay)
    el.addEventListener("pause", onPause)
    if (reduced) {
      userPaused.current = true
    } else if (weakDevice()) {
      const t = window.setTimeout(() => setStill(true))
      return () => {
        window.clearTimeout(t)
        el.removeEventListener("play", onPlay)
        el.removeEventListener("pause", onPause)
      }
    }

    // Pick the sources first (AV1 or H.264), then load and play.
    let ready = false
    let disposed = false
    let visible = true
    void hardwareAv1(el).then((av1) => {
      if (disposed) return
      if (!av1) for (const s of el.querySelectorAll("source[data-av1]")) s.remove()
      ready = true
      // load() first: it restarts source selection without the removed AV1
      // files. Raising preload before it would start fetching the source the
      // element had already picked (the AV1 one) and waste a download.
      el.load()
      if (!reduced) el.preload = "auto"
      resume()
    })
    const resume = () => {
      if (!ready || !visible || userPaused.current) return
      el.play().catch((e: DOMException) => {
        // Autoplay refused (e.g. iOS Low Power Mode): stay on the poster but
        // keep the play button, since a tap is allowed to start it. No
        // playable source: show the still. An AbortError only means a pause
        // arrived first, e.g. a quick scroll away.
        if (e.name === "NotSupportedError") setStill(true)
      })
    }
    resume()

    // Show the video only once it is at the poster's frame; loop through the poster.
    const media = el.parentElement!
    const atPoster = () => el.currentTime >= POSTER_AT - 0.25
    // One seek to the poster's frame per pass; if the browser cannot seek
    // there (no byte ranges), the film shows from wherever it is instead.
    let seeking = false
    const show = () => {
      seeking = false
      media.removeAttribute("data-fading")
      media.setAttribute("data-shown", "")
    }
    const onPlaying = () => {
      if (atPoster() || media.hasAttribute("data-shown") && !media.hasAttribute("data-fading")) return show()
      if (seeking) return
      seeking = true
      el.currentTime = POSTER_AT
    }
    const onSeeked = () => { if (seeking) show() }
    const onTime = () => {
      if (el.duration && el.duration - el.currentTime < FADE_AT) media.setAttribute("data-fading", "")
    }
    const onEnded = () => {
      seeking = true
      el.currentTime = POSTER_AT
      resume()
      // Not started over (scrolled away, or paused by the visitor): stopped.
      if (el.paused) setPlaying(false)
    }
    el.addEventListener("playing", onPlaying)
    el.addEventListener("seeked", onSeeked)
    el.addEventListener("timeupdate", onTime)
    el.addEventListener("ended", onEnded)

    // Off screen it rests; back on screen it carries on looping.
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) resume()
      else el.pause()
    })
    io.observe(el)

    // If the device drops a large share of frames early on, settle on the still.
    const check = window.setTimeout(() => {
      const q = el.getVideoPlaybackQuality?.()
      if (q && q.totalVideoFrames > 48 && q.droppedVideoFrames / q.totalVideoFrames > 0.3) {
        el.pause()
        setStill(true)
      }
    }, 5000)

    return () => {
      disposed = true
      window.clearTimeout(check)
      io.disconnect()
      el.removeEventListener("play", onPlay)
      el.removeEventListener("pause", onPause)
      el.removeEventListener("playing", onPlaying)
      el.removeEventListener("seeked", onSeeked)
      el.removeEventListener("timeupdate", onTime)
      el.removeEventListener("ended", onEnded)
    }
  }, [])

  // Step the copy aside while the visitor just watches.
  useEffect(() => {
    if (!playing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    let rested = false
    let wokeAt = 0
    const rest = () => {
      if (window.scrollY > window.innerHeight * 0.15 || document.visibilityState !== "visible") return arm()
      rested = true
      setResting(true)
    }
    const arm = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(rest, REST_AFTER)
    }
    const wake = () => {
      if (rested) {
        rested = false
        wokeAt = performance.now()
        setResting(false)
      }
      arm()
    }
    // A tap that wakes the copy should not also press a button that was out of sight.
    const swallow = (e: MouseEvent) => {
      if (performance.now() - wokeAt < 450 && (e.target as Element).closest?.(".film-copy")) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    const events = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "focusin"] as const
    for (const type of events) document.addEventListener(type, wake, { passive: true, capture: true })
    window.addEventListener("scroll", wake, { passive: true })
    document.addEventListener("visibilitychange", wake)
    document.addEventListener("click", swallow, true)
    arm()
    return () => {
      window.clearTimeout(timer)
      for (const type of events) document.removeEventListener(type, wake, { capture: true })
      window.removeEventListener("scroll", wake)
      document.removeEventListener("visibilitychange", wake)
      document.removeEventListener("click", swallow, true)
      if (rested) setResting(false)
    }
  }, [playing])

  const toggle = () => {
    const el = video.current
    if (!el) return
    userPaused.current = !el.paused
    if (el.paused) el.play().catch(() => {})
    else el.pause()
  }

  // The poster is the first thing on screen: fetch the right one early.
  preload(asset("/film/poster.webp"), { as: "image", fetchPriority: "high", media: `not all and ${TALL}` })
  preload(asset("/film/poster-portrait.webp"), { as: "image", fetchPriority: "high", media: TALL })

  return (
    <section
      id="top"
      className="film on-dark"
      aria-labelledby="hero-title"
      data-still={still ? "" : undefined}
      data-resting={resting && playing ? "" : undefined}
      style={{ "--poster": `url(${asset("/film/poster.webp")})`, "--poster-tall": `url(${asset("/film/poster-portrait.webp")})` } as CSSProperties}
    >
      <div className="film-media" aria-hidden="true">
        <video
          ref={video}
          className="film-video"
          muted
          playsInline
          preload="none"
          aria-hidden="true"
          tabIndex={-1}
        >
          {/* AV1 first (about half the size; removed unless decoded in hardware), H.264 otherwise; a tall cut for phones. */}
          <source src={asset("/film/car-portrait.av1.mp4")} type={AV1} media={TALL} data-av1="" />
          <source src={asset("/film/car-portrait.mp4")} type="video/mp4" media={TALL} />
          <source src={asset("/film/car.av1.mp4")} type={AV1} data-av1="" />
          <source src={asset("/film/car.mp4")} type="video/mp4" />
        </video>
        <div className="film-cover" />
      </div>
      <div className="film-shade" aria-hidden="true" />
      <div className="shell film-inner">
        <div className="film-copy">
          <h1 id="hero-title" className="film-title">
            <span className="film-word">Longhorn</span> <span className="film-word">Baja</span> <span className="film-word">Racing</span>
          </h1>
          <p className="film-sub">Baja SAE at The University of Texas at Austin</p>
          <div className="film-actions">
            <a className="button button--primary" href={siteConfig.applyUrl} target="_blank" rel="noopener noreferrer">
              Join the Team <Arrow />
            </a>
            <a className="button button--ghost" href={siteConfig.sponsorUrl} target="_blank" rel="noopener noreferrer">
              Become a Sponsor
            </a>
          </div>
        </div>
        {/* The resting state: the name on one line along the bottom. */}
        <p className="film-mark" aria-hidden="true">Longhorn Baja Racing</p>
      </div>
      <div className="shell film-foot">
        <ScrollCue target="car" />
        <button type="button" className="film-pause" onClick={toggle} hidden={still} aria-label={playing ? "Pause the background video" : "Play the background video"}>
          {playing ? (
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
          )}
        </button>
      </div>
    </section>
  )
}
