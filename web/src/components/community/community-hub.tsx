"use client"

import { type CommentNode, community } from "@/lib/api/community"
import { avatarPalette } from "@/lib/community-social"
import { museumAccents } from "@/lib/discovery"
import {
  ANONYMOUS,
  averageText,
  countEntries,
  excerpt,
  initials,
  requestCommunityMuseums,
  resetCommunityMuseums,
  timeAgo,
} from "@/lib/guestbook"
import { museumGuides } from "@/lib/museum-guides"
import { type MuseumVisit, museumPhotographs, museumVisits } from "@/lib/museum-visit"
import { ArrowDown, ArrowUpRight, Check, Feather, RefreshCw, Star } from "lucide-react"
import Image from "next/image"
import { useSearchParams } from "next/navigation"
import { type CSSProperties, useEffect, useMemo, useState } from "react"
import { Guestbook } from "./guestbook"
import { Postcards, Postmark } from "./postcards"
import "./community-hub.css"

type Slug = MuseumVisit["slug"]
type Pulse = { average: number | null; ratings: number; threads: number; latest: CommentNode[] }

const LATEST_PER_MUSEUM = 3
const LATEST_SHOWN = 6

function fullName(museum: MuseumVisit) {
  return museum.name.startsWith("Bảo tàng") || museum.name.startsWith("Phòng tranh")
    ? museum.name
    : `Bảo tàng ${museum.name}`
}

function isSlug(value: string | null): value is Slug {
  return museumVisits.some(({ slug }) => slug === value)
}

/**
 * The community hub: an editorial hero tied to the active museum's photography,
 * six visual museum spaces to switch between, a live cross-museum activity grid,
 * and the selected museum's full social guestbook below.
 */
export function CommunityHub() {
  const asked = useSearchParams().get("phong")
  const [manualPick, setManualPick] = useState<{ forAsked: string | null; slug: Slug } | null>(null)
  const picked = manualPick?.forAsked === asked ? manualPick.slug : isSlug(asked) ? asked : null
  const [pulse, setPulse] = useState<{
    status: "loading" | "ready" | "offline"
    rooms: Partial<Record<Slug, Pulse>>
  }>({ status: "loading", rooms: {} })
  const [turn, setTurn] = useState(0)

  useEffect(() => {
    let active = true

    async function listen() {
      try {
        resetCommunityMuseums()
        const museums = await requestCommunityMuseums()
        const pages = await Promise.all(
          museums.map(({ id }) =>
            community.comments(id, { limit: LATEST_PER_MUSEUM, sort: "newest" }).catch(() => null)
          )
        )
        if (!active) return
        const rooms: Partial<Record<Slug, Pulse>> = {}
        museums.forEach(({ slug, rating }, index) => {
          if (!isSlug(slug)) return
          rooms[slug] = {
            average: rating.average_rating,
            ratings: rating.rating_count,
            threads: pages[index]?.pagination.total ?? 0,
            latest: pages[index]?.data ?? [],
          }
        })
        setPulse({ status: "ready", rooms })
      } catch {
        if (active)
          setPulse((known) => (known.status === "ready" ? known : { status: "offline", rooms: {} }))
      }
    }

    void listen()
    return () => {
      active = false
    }
  }, [turn])

  const shelves = useMemo(
    () =>
      museumVisits
        .map((museum, place) => ({ museum, place, figures: pulse.rooms[museum.slug] }))
        .sort(
          (a, b) =>
            (b.figures?.average ?? -1) - (a.figures?.average ?? -1) ||
            (b.figures?.ratings ?? 0) - (a.figures?.ratings ?? 0) ||
            a.place - b.place
        ),
    [pulse.rooms]
  )

  const latest = useMemo(
    () =>
      museumVisits
        .flatMap((museum) =>
          (pulse.rooms[museum.slug]?.latest ?? [])
            .filter(({ status }) => status === "visible")
            .map((entry) => ({ museum, entry }))
        )
        .sort((a, b) => b.entry.created_at.localeCompare(a.entry.created_at))
        .slice(0, LATEST_SHOWN),
    [pulse.rooms]
  )

  const totals = useMemo(
    () =>
      Object.values(pulse.rooms).reduce(
        (sum, figures) => ({
          ratings: sum.ratings + figures.ratings,
          threads: sum.threads + figures.threads,
        }),
        { ratings: 0, threads: 0 }
      ),
    [pulse.rooms]
  )

  const room = picked ?? latest[0]?.museum.slug ?? shelves[0].museum.slug
  const current = museumVisits.find(({ slug }) => slug === room) ?? museumVisits[0]
  const [writing, setWriting] = useState<MuseumVisit | null>(null)
  const [retry, setRetry] = useState(0)

  function open(slug: Slug, entryId?: string) {
    setManualPick({ forAsked: asked, slug })
    const url = new URL(window.location.href)
    url.searchParams.set("phong", slug)
    url.hash = entryId ? "binh-luan-" + entryId : ""
    window.history.replaceState(null, "", url)
    if (entryId) setRetry((count) => count + 1)
    requestAnimationFrame(scrollToSpace)
  }

  function scrollToSpace() {
    document.getElementById("khong-gian-thao-luan")?.scrollIntoView?.({
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "start",
    })
  }

  return (
    <div className="gallery-page sota-commons">
      <header className="sota-commons__hero">
        <div className="gallery-wrap sota-commons__hero-inner">
          <div className="sota-commons__hero-copy">
            <div className="sota-engraving">Sổ lưu bút Smithsonian</div>
            <h1 id="community-title">
              Cộng <em>đồng</em>
            </h1>
            <p className="sota-commons__lead">
              Điều gì khiến bạn dừng chân lâu nhất? Kể lại chuyến đi, hỏi những người đi trước hoặc
              viết một tấm bưu thiếp.
            </p>
            <div className="sota-commons__hero-actions">
              <button type="button" className="gallery-action" onClick={() => setWriting(current)}>
                <Feather size={18} aria-hidden="true" /> Viết bưu thiếp
              </button>
              <button type="button" className="sota-link" onClick={scrollToSpace}>
                {pulse.status === "offline" ? "Xem hiện vật" : "Viết cảm nhận"}{" "}
                <ArrowDown size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="sota-snapshots">
            {[museumVisits[1], museumVisits[5], museumVisits[0]].map((museum, index) => (
              <button
                key={museum.slug}
                type="button"
                aria-label={"Viết bưu thiếp · " + museum.name}
                onClick={() => setWriting(museum)}
              >
                <span>
                  <Image
                    src={
                      index === 1
                        ? museumGuides[museum.slug].highlights[0].image
                        : museumPhotographs[museum.slug].src
                    }
                    alt=""
                    fill
                    sizes="(max-width: 767px) 55vw, 22vw"
                    priority
                  />
                </span>
                {["Air & Space", "Asian Art", "Smithsonian"][index]}
              </button>
            ))}
            <Postmark />
          </div>
        </div>
      </header>
      <div className="gallery-wrap sota-commons__sections">
        <section className="sota-commons__shelves" aria-labelledby="community-books-title">
          <div className="sota-commons__section-head">
            <h2 id="community-books-title">Sáu sổ lưu bút</h2>
            {pulse.status === "ready" && (totals.threads > 0 || totals.ratings > 0) ? (
              <p>{`${totals.ratings.toLocaleString("vi-VN")} lượt chấm sao và ${totals.threads.toLocaleString("vi-VN")} chủ đề trong cả sáu cuốn sổ.`}</p>
            ) : (
              <p>Chọn một bảo tàng để mở sổ.</p>
            )}
          </div>
          <fieldset aria-label="Chọn sổ lưu bút của một bảo tàng">
            {shelves.map(({ museum, figures, place }) => {
              const photo = museumGuides[museum.slug].highlights[[1, 0, 1, 0, 2, 0][place]]
              const active = room === museum.slug
              return (
                <button
                  key={museum.slug}
                  type="button"
                  className="sota-commons__book"
                  aria-pressed={active}
                  onClick={() => open(museum.slug)}
                >
                  <span className="sota-commons__book-media">
                    <Image
                      src={photo.image}
                      alt={photo.alt}
                      fill
                      sizes="(min-width: 1024px) 17vw, (min-width: 600px) 32vw, 48vw"
                    />
                    <span className="sota-commons__book-badge" aria-hidden="true">
                      {["I", "II", "III", "IV", "V", "VI"][place]}
                    </span>
                    {active && (
                      <span className="sota-book-check" aria-label="Đang mở">
                        <Check size={17} />
                      </span>
                    )}
                  </span>
                  <span className="sota-commons__book-body">
                    <strong>{museum.name}</strong>
                    <span className="sota-commons__score">
                      {figures?.ratings ? (
                        <>
                          <b>{averageText(figures.average)}</b>
                          <Star size={14} fill="currentColor" aria-hidden="true" />
                        </>
                      ) : (
                        <i className={pulse.status === "offline" ? "sr-only" : undefined}>
                          {pulse.status === "loading" ? "Đang mở sổ…" : "Chưa có ai chấm"}
                        </i>
                      )}
                    </span>
                    <span className="sr-only">
                      {figures
                        ? `${figures.ratings.toLocaleString("vi-VN")} lượt chấm, ${figures.threads.toLocaleString("vi-VN")} chủ đề`
                        : museum.subject}
                    </span>
                  </span>
                </button>
              )
            })}
          </fieldset>
        </section>

        <Postcards
          writing={writing}
          onClose={() => setWriting(null)}
          onWrite={() => setWriting(current)}
        />
        <section
          className="sota-commons__latest"
          data-status={pulse.status}
          aria-labelledby="community-latest-title"
          aria-busy={pulse.status === "loading"}
        >
          <div className="sota-commons__section-head">
            <h2 id="community-latest-title">Vừa ghi vào sổ</h2>
            <p>Những chia sẻ mới nhất từ khách tham quan trên cả sáu bảo tàng.</p>
          </div>

          {pulse.status === "loading" ? (
            <ul className="sota-commons__pulse-grid" aria-hidden="true">
              {["first", "second", "third"].map((place) => (
                <li key={place} className="sota-commons__line sota-commons__line--skeleton">
                  <span className="sota-skeleton-bar h-4 w-1/2" />
                  <span className="sota-skeleton-bar mt-3 h-4 w-11/12" />
                  <span className="sota-skeleton-bar mt-2 h-4 w-2/3" />
                </li>
              ))}
            </ul>
          ) : latest.length === 0 ? (
            <div className="sota-commons__quiet-card">
              <p className="sota-commons__quiet">
                {pulse.status === "offline"
                  ? "Chưa kết nối được máy chủ nên chưa đọc được sổ. Thử tải lại trang sau giây lát."
                  : "Chưa ai viết gì. Chọn một bảo tàng và viết dòng đầu tiên."}
              </p>
              {pulse.status === "offline" && (
                <button
                  type="button"
                  className="gallery-action gallery-action-muted"
                  onClick={() => {
                    setPulse({ status: "loading", rooms: {} })
                    setRetry((count) => count + 1)
                    setTurn((count) => count + 1)
                  }}
                >
                  <RefreshCw size={15} aria-hidden="true" /> Thử kết nối lại
                </button>
              )}
            </div>
          ) : (
            <ul className="sota-commons__pulse-grid">
              {latest.map(({ museum, entry }) => {
                const answers = countEntries(entry.replies)
                const author = entry.author_display_name?.trim() || ANONYMOUS
                const palette = avatarPalette(author)
                const museumPhoto = museumPhotographs[museum.slug]
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className="sota-commons__line"
                      style={{ "--accent": museumAccents[museum.slug].accent } as CSSProperties}
                      onClick={() => open(museum.slug, entry.id)}
                    >
                      <span className="sota-commons__line-head">
                        <span className="sota-commons__line-thumb" aria-hidden="true">
                          <Image src={museumPhoto.src} alt="" fill sizes="44px" />
                        </span>
                        <span className="sota-commons__where">{museum.name}</span>
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </span>
                      <span className="sota-commons__quote">{excerpt(entry.content, 160)}</span>
                      <span className="sota-commons__line-foot">
                        <span
                          className="sota-commons__mini-avatar"
                          aria-hidden="true"
                          style={
                            {
                              "--av-bg": palette.bg,
                              "--av-fg": palette.fg,
                              "--av-border": palette.border,
                            } as CSSProperties
                          }
                        >
                          {initials(entry.author_display_name)}
                        </span>
                        <span className="sota-commons__by">
                          {`${author}, ${timeAgo(entry.created_at)}`}
                          {answers > 0 && `, ${answers} trả lời`}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      <div
        id="khong-gian-thao-luan"
        className="sota-commons__workspace"
        style={
          {
            "--accent": museumAccents[current.slug].accent,
            "--accent-soft": museumAccents[current.slug].soft,
          } as CSSProperties
        }
      >
        <Guestbook
          key={current.slug + retry}
          museumSlug={current.slug}
          museumName={fullName(current)}
          title={current.name}
          returnTo={`/cong-dong?phong=${current.slug}#so-luu-but`}
          showMuseumLinks
          onChange={() => setTurn((count) => count + 1)}
        />
      </div>
    </div>
  )
}
