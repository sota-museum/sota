"use client"

import { request } from "@/lib/api/client"
import type { CommentNode } from "@/lib/api/community"
import { SmilePlus } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from "react"
import type { Viewer } from "./use-viewer"

export const feelings = {
  like: ["Thích", "1f44d"],
  love: ["Yêu thích", "2764"],
  care: ["Thương thương", "1f970"],
  laugh: ["Haha", "1f602"],
  wow: ["Wow", "1f62e"],
  sad: ["Buồn", "1f622"],
  angry: ["Phẫn nộ", "1f621"],
} as const

export type Kind = keyof typeof feelings
type Vote = { comment_id: string; kind: Kind; mine: boolean; count: number }
type Result = { data: Vote[] }

const ORDER = Object.keys(feelings) as Kind[]

export function Face({ kind }: { kind: Kind }) {
  return (
    <Image
      unoptimized
      width={28}
      height={28}
      alt={feelings[kind][0]}
      src={`/emoji/${feelings[kind][1]}.svg`}
    />
  )
}

function applyOptimisticVote(current: Vote[], commentId: string, nextKind: Kind | null): Vote[] {
  const prevMine = current.find((v) => v.mine)?.kind ?? null
  const map = new Map<Kind, { count: number; mine: boolean }>()
  for (const vote of current) {
    map.set(vote.kind, { count: vote.count, mine: false })
  }
  if (prevMine) {
    const existing = map.get(prevMine)
    if (existing) {
      if (existing.count <= 1) map.delete(prevMine)
      else map.set(prevMine, { count: existing.count - 1, mine: false })
    }
  }
  if (nextKind) {
    const existing = map.get(nextKind)
    map.set(nextKind, { count: (existing?.count ?? 0) + 1, mine: true })
  }
  return [...map.entries()]
    .map(([kind, meta]) => ({ comment_id: commentId, kind, count: meta.count, mine: meta.mine }))
    .sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind))
}

export function useReactions(threads: CommentNode[], viewer: Viewer) {
  const [votes, setVotes] = useState<Record<string, Vote[]>>({})
  const version = useRef(0)
  const user = viewer.status === "member" ? viewer.id : viewer.status

  const idsKey = (() => {
    const out: string[] = []
    function add(items: CommentNode[]) {
      for (const item of items) {
        if (item.status === "visible") out.push(item.id)
        add(item.replies)
      }
    }
    add(threads)
    return out.join(",")
  })()

  useEffect(() => {
    if (user === "checking" || !idsKey) return
    const ids = idsKey.split(",")
    let alive = true
    let loading = false
    const logged = user !== "guest"

    async function refresh() {
      if (document.hidden || loading) return
      loading = true
      const gen = version.current
      try {
        const next: Record<string, Vote[]> = {}
        for (let i = 0; i < ids.length && alive; i += 100) {
          const { data } = await request<Result>(
            `${logged ? "/me" : ""}/reactions/summary`,
            { method: "POST", body: JSON.stringify({ ids: ids.slice(i, i + 100) }) },
            logged
          )
          for (const vote of data) (next[vote.comment_id] ??= []).push(vote)
        }
        if (alive && gen === version.current) setVotes(next)
      } catch {
        // Silent background refresh failure keeps current votes intact.
      } finally {
        loading = false
      }
    }

    void refresh()
    const timer = setInterval(refresh, 30000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [idsKey, user])

  async function react(id: string, kind: Kind | null) {
    version.current++
    const snapshot = votes[id] ?? []
    setVotes((old) => ({ ...old, [id]: applyOptimisticVote(old[id] ?? [], id, kind) }))
    try {
      const { data } = await request<Result>(
        `/comments/${id}/reaction`,
        { method: "PUT", body: JSON.stringify({ kind }) },
        true
      )
      version.current++
      setVotes((old) => ({ ...old, [id]: data }))
    } catch (error) {
      version.current++
      setVotes((old) => ({ ...old, [id]: snapshot }))
      throw error
    }
  }

  return { votes, react }
}

export function Reactions({
  id,
  store,
  login,
}: { id: string; store: ReturnType<typeof useReactions>; login?: string }) {
  const votes = store.votes[id] ?? []
  const mine = votes.find((v) => v.mine)?.kind
  const total = votes.reduce((n, v) => n + v.count, 0)
  const [open, show] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [burst, setBurst] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function clearTimers() {
    if (openTimer.current) {
      clearTimeout(openTimer.current)
      openTimer.current = null
    }
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }

  useEffect(() => clearTimers, [])

  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) show(false)
    }
    document.addEventListener("pointerdown", close)
    document.addEventListener("focusin", close)
    return () => {
      document.removeEventListener("pointerdown", close)
      document.removeEventListener("focusin", close)
    }
  }, [open])

  function handlePointerEnter(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return
    clearTimers()
    if (!open) {
      openTimer.current = setTimeout(() => show(true), 180)
    }
  }

  function handlePointerLeave(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return
    clearTimers()
    if (open) {
      closeTimer.current = setTimeout(() => show(false), 260)
    }
  }

  async function choose(kind: Kind) {
    clearTimers()
    setBusy(true)
    setError(false)
    const nextKind = kind === mine ? null : kind
    if (nextKind) setBurst((n) => n + 1)
    try {
      await store.react(id, nextKind)
      show(false)
      trigger.current?.focus({ preventScroll: true })
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  const tooltip = votes.map((v) => `${feelings[v.kind][0]} ${v.count}`).join(" · ")
  const topFaces = [...votes].sort((a, b) => b.count - a.count).slice(0, 3)

  return (
    <div
      className="feel"
      ref={root}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          clearTimers()
          show(false)
          trigger.current?.focus()
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        onClick={() => {
          clearTimers()
          show((curr) => !curr)
        }}
        data-on={Boolean(mine)}
        data-kind={mine}
        data-burst={burst > 0 ? burst % 2 : undefined}
        title={tooltip || "Thả cảm xúc"}
      >
        <span className="feel__lead" key={mine ?? "none"}>
          {mine ? <Face kind={mine} /> : <SmilePlus size={16} aria-hidden="true" />}
        </span>
        <span className="feel__label">{mine ? feelings[mine][0] : "Cảm xúc"}</span>
        {total > 0 && (
          <span className="feel__tally" aria-live="polite">
            <span className="feel__stack" aria-hidden="true">
              {topFaces.map((v) => (
                <Face key={v.kind} kind={v.kind} />
              ))}
            </span>
            <b>{total}</b>
          </span>
        )}
      </button>
      {open && (
        <div className="feel-tray" role="group" aria-label="Chọn cảm xúc">
          {login ? (
            <Link href={login} className="feel-login">
              Đăng nhập để thả cảm xúc
            </Link>
          ) : (
            ORDER.map((kind, index) => (
              <button
                key={kind}
                type="button"
                aria-pressed={mine === kind}
                disabled={busy}
                aria-label={feelings[kind][0]}
                style={{ "--i": index } as CSSProperties}
                onClick={() => void choose(kind)}
              >
                <span className="feel-tip" aria-hidden="true">
                  {feelings[kind][0]}
                </span>
                <Face kind={kind} />
                <small>{votes.find((v) => v.kind === kind)?.count || ""}</small>
              </button>
            ))
          )}
          {error && (
            <small role="alert" className="feel-error">
              Chưa lưu được, thử lại nhé.
            </small>
          )}
        </div>
      )}
    </div>
  )
}
