"use client"

import { useVisitClock } from "@/components/site/use-visit-clock"
import { getOpenState, getWashingtonTime } from "@/lib/discovery"
import { museumPhotographs, museumVisits } from "@/lib/museum-visit"
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Box,
  Clock3,
  Flower2,
  Frame,
  Landmark,
  Orbit,
  Pause,
  Play,
  Shapes,
  Shell,
} from "lucide-react"
import dynamic from "next/dynamic"
import Image from "next/image"
import Link from "next/link"
import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import "./home-hero.css"

const SLIDE_MS = 7000

/** Short names for the six tabs under the hero. */
const shortNames: Record<(typeof museumVisits)[number]["slug"], string> = {
  "lich-su-tu-nhien": "Tự nhiên",
  "hang-khong-vu-tru": "Hàng không & Vũ trụ",
  "lich-su-hoa-ky": "Lịch sử Hoa Kỳ",
  "phong-tranh-chan-dung": "Chân dung",
  hirshhorn: "Hirshhorn",
  "nghe-thuat-chau-a": "Nghệ thuật châu Á",
}

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia?.("(prefers-reduced-motion: reduce)")
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-sota-still"],
  })
  query?.addEventListener?.("change", onChange)
  return () => {
    observer.disconnect()
    query?.removeEventListener?.("change", onChange)
  }
}
const prefersReducedMotion = () =>
  document.documentElement.hasAttribute("data-sota-still") ||
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)

const symbols = [Shell, Orbit, Landmark, Frame, Shapes, Flower2]
const slides = museumVisits.map((museum) => ({ museum, ...museumPhotographs[museum.slug] }))

const Walkthrough = dynamic(
  () =>
    import("@/components/home/intro/gallery-walkthrough-hero").then(
      ({ GalleryWalkthroughHero }) => GalleryWalkthroughHero
    ),
  {
    ssr: false,
    loading: () => (
      <div className="sota-entrance-loading" role="status">
        Đang mở cửa phòng tranh…
      </div>
    ),
  }
)

export function MuseumEntrance() {
  const [mode, setMode] = useState<"closed" | "motion" | "still">("closed")
  const stage = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [active, setActive] = useState(0)
  // the slide underneath while the next one opens out of the light
  const [previous, setPrevious] = useState<number | null>(null)
  const light = useRef<number>(0)
  // slides only load their photograph once they are shown or next in line
  const [mounted, setMounted] = useState(() => new Set([0, 1]))
  const [paused, setPaused] = useState(false)
  const [holding, setHolding] = useState(false)
  const still = useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion, () => false)
  const now = useVisitClock()
  const running = !paused && !holding && !still && mode === "closed"
  const swipe = useRef<number | null>(null)

  const advance = useEffectEvent(() => show((active + 1) % slides.length))
  // biome-ignore lint/correctness/useExhaustiveDependencies: advance is an effect event; the timer restarts on every slide change
  useEffect(() => {
    if (!running) return
    const timer = window.setTimeout(advance, SLIDE_MS)
    return () => window.clearTimeout(timer)
  }, [active, running])

  function show(index: number) {
    if (index === active) return
    setPrevious(active)
    setActive(index)
    setMounted((current) => new Set(current).add(index).add((index + 1) % slides.length))
  }

  const current = slides[active]
  const clock = now ? getWashingtonTime(now) : null
  const openCount = now
    ? museumVisits.filter((museum) => getOpenState(museum, now).state === "open").length
    : null

  // A small reflection follows the mouse inside the frame.
  function aim(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse" || still) return
    const section = event.currentTarget
    const { clientX, clientY } = event
    cancelAnimationFrame(light.current)
    light.current = requestAnimationFrame(() => {
      const box = section.getBoundingClientRect()
      section.style.setProperty("--mx", `${(((clientX - box.left) / box.width) * 100).toFixed(1)}%`)
      section.style.setProperty("--my", `${(((clientY - box.top) / box.height) * 100).toFixed(1)}%`)
    })
  }
  function rest(section: HTMLElement) {
    cancelAnimationFrame(light.current)
    section.style.removeProperty("--mx")
    section.style.removeProperty("--my")
  }

  function enter() {
    setMode(still ? "still" : "motion")
    requestAnimationFrame(() => {
      stage.current?.scrollIntoView?.({ block: "start" })
      stage.current?.focus({ preventScroll: true })
    })
  }

  function exit() {
    setMode("closed")
    trigger.current?.focus()
  }

  return (
    <>
      <section
        className="sota-entrance"
        aria-labelledby="home-title"
        aria-roledescription="carousel"
        data-running={running || undefined}
        style={
          {
            "--slide-ms": `${SLIDE_MS}ms`,
          } as CSSProperties
        }
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setHolding(true)
        }}
        onPointerLeave={(event) => {
          setHolding(false)
          rest(event.currentTarget)
        }}
        onFocus={() => setHolding(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHolding(false)
        }}
      >
        <div className="gallery-wrap sota-entrance-inner">
          <div className="sota-entrance-content">
            <div className="sota-engraving">Washington, D.C.</div>
            <h1 id="home-title" data-enter>
              <span>Khám phá</span> <em>Smithsonian</em>
            </h1>
            <p>
              Sáu bảo tàng, một hành trình từ những hóa thạch đầu tiên đến bước chân trên Mặt Trăng.
            </p>
            <div className="sota-entrance-actions">
              <button
                type="button"
                ref={trigger}
                className="gallery-action sota-entrance-action"
                onClick={enter}
                aria-expanded={mode !== "closed"}
                aria-controls="phong-tranh"
              >
                <Box size={20} aria-hidden="true" /> Bước vào phòng tranh
              </button>
              <Link href="#danh-ba" className="sota-link">
                Danh sách bảo tàng <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="sota-portal">
            <div
              className="sota-entrance-image"
              onPointerMove={aim}
              onPointerLeave={(e) => rest(e.currentTarget)}
              onTouchStart={(event) => {
                swipe.current = event.touches[0].clientX
              }}
              onTouchEnd={(event) => {
                if (swipe.current === null) return
                const dx = event.changedTouches[0].clientX - swipe.current
                if (Math.abs(dx) > 55)
                  show((active + slides.length - Math.sign(dx)) % slides.length)
                swipe.current = null
              }}
            >
              {slides.map((slide, index) =>
                mounted.has(index) ? (
                  <div
                    key={slide.museum.slug}
                    className="sota-hero-slide"
                    data-active={index === active || undefined}
                    data-previous={index === previous || undefined}
                    aria-hidden={index !== active}
                  >
                    <Image
                      src={slide.src}
                      alt={index === active ? slide.alt : ""}
                      fill
                      sizes="(max-width: 767px) 100vw, 46vw"
                      preload={index === 0}
                    />
                  </div>
                ) : null
              )}
              <div className="sota-hero-light" aria-hidden="true" />
              <div className="sota-hero-board">
                <button
                  type="button"
                  className="sota-hero-pause"
                  hidden={still}
                  onClick={() => setPaused((value) => !value)}
                  aria-pressed={paused}
                  aria-label={paused ? "Tiếp tục tự chuyển ảnh" : "Tạm dừng tự chuyển ảnh"}
                >
                  {paused ? <Play size={15} /> : <Pause size={15} />}
                </button>
                <Link
                  href={current.museum.detail}
                  className="sota-hero-now"
                  aria-live={running ? "off" : "polite"}
                >
                  <span className="sota-hero-now__count">
                    {String(active + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
                  </span>
                  <span className="sota-hero-now__text" key={current.museum.slug}>
                    <span className="sota-hero-now__name">{current.museum.name}</span>
                  </span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
                <div className="sota-hero-controls">
                  <button
                    type="button"
                    aria-label="Bảo tàng trước"
                    onClick={() => show((active + slides.length - 1) % slides.length)}
                  >
                    <ArrowLeft size={19} />
                  </button>
                  <button
                    type="button"
                    aria-label="Bảo tàng tiếp theo"
                    onClick={() => show((active + 1) % slides.length)}
                  >
                    <ArrowRight size={19} />
                  </button>
                </div>
              </div>
            </div>
            <span className="sota-portal-star" aria-hidden="true">
              ✦
            </span>
          </div>
        </div>
        <div className="sota-hero-index">
          <div className="gallery-wrap">
            <div className="sota-index-head">
              <p className="sota-hero-board__now">
                <Clock3 size={15} aria-hidden="true" />
                {openCount === null || clock === null ? (
                  "Giờ mở cửa theo giờ Washington, D.C."
                ) : (
                  <>
                    <strong>
                      {openCount} / {museumVisits.length}
                    </strong>{" "}
                    bảo tàng đang mở · {clock} ở Washington
                  </>
                )}
              </p>
              <Link className="sota-link" href="/dat-ve">
                Đặt vé tham quan <ArrowRight size={16} />
              </Link>
            </div>
            <div className="sota-hero-tabs">
              {slides.map(({ museum }, index) => {
                const Icon = symbols[index]
                const open = now ? getOpenState(museum, now) : null
                const state =
                  open === null
                    ? museum.hours
                    : open.state === "open"
                      ? `Mở đến ${open.closes}`
                      : open.state === "later"
                        ? `Mở lúc ${open.opens}`
                        : "Đã đóng cửa"
                return (
                  <button
                    key={museum.slug}
                    type="button"
                    className="sota-hero-tab"
                    aria-current={index === active || undefined}
                    aria-label={`${museum.name}, ${state.toLowerCase()}`}
                    onClick={() => show(index)}
                  >
                    <span className="sota-hero-tab__bar" aria-hidden="true" />
                    <Icon size={30} strokeWidth={1.35} aria-hidden="true" />
                    <span className="sota-hero-tab__name">{shortNames[museum.slug]}</span>
                    <span className="sota-hero-tab__state" data-state={open?.state}>
                      {state}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>
      <section
        ref={stage}
        tabIndex={-1}
        id="phong-tranh"
        className="sota-entrance-stage"
        aria-label="Phòng tranh trực tuyến"
        hidden={mode === "closed"}
      >
        {mode === "motion" && <Walkthrough onExit={exit} />}
        {mode === "still" && (
          <div className="sota-entrance-still">
            <Image src="/gallery/EndOfGallery.webp" alt="" fill sizes="100vw" />
            <div>
              <h2>Phòng tranh Smithsonian</h2>
              <Link href="#danh-ba" className="sota-entrance-link">
                Xem danh sách bảo tàng
              </Link>
              <button type="button" className="sota-entrance-link" onClick={exit}>
                Rời phòng triển lãm
              </button>
            </div>
          </div>
        )}
      </section>
    </>
  )
}
