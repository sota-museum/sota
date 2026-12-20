"use client"

import { request } from "@/lib/api/client"
import { timeAgo } from "@/lib/guestbook"
import { shopMuseumName, shopMuseumSlug } from "@/lib/shop-discovery"
import { Bell, CheckCheck, MessageCircleReply, X } from "lucide-react"
import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import { Face, type Kind, feelings } from "./reactions"

type Activity = {
  target: string
  actor_id: string
  name: string | null
  slug: string
  at: string
  kind: Kind | "reply"
  excerpt?: string | null
  unread: boolean
}
type InboxData = { cursor: string; items: Activity[] }

export function Inbox({ close }: { close: () => void }) {
  const [data, setData] = useState<InboxData | null>(null)
  const [error, setError] = useState(false)
  const [open, show] = useState(false)
  const [tab, setTab] = useState<"all" | "unread">("all")
  const [chime, setChime] = useState(0)
  const prevUnread = useRef(0)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const seq = useRef(0)

  const refresh = useCallback(async () => {
    if (document.hidden) return
    const n = ++seq.current
    try {
      const res = await request<{ data: InboxData }>(
        "/me/notifications",
        { cache: "no-store" },
        true
      )
      if (n === seq.current) {
        const nextUnread = res.data.items.filter((item) => item.unread).length
        if (nextUnread > prevUnread.current) {
          setChime((c) => c + 1)
        }
        prevUnread.current = nextUnread
        setData(res.data)
        setError(false)
      }
    } catch {
      if (n === seq.current) setError(true)
    }
  }, [])

  useEffect(() => {
    void refresh()
    const timer = setInterval(refresh, 25000)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      seq.current++
      clearInterval(timer)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [refresh])

  useEffect(() => {
    if (!open) return
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) show(false)
    }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("focusin", outside)
    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("focusin", outside)
    }
  }, [open])

  const unread = data?.items.filter((x) => x.unread).length ?? 0
  const badge = unread > 99 ? "99+" : String(unread)
  const shown = data?.items.filter((item) => (tab === "unread" ? item.unread : true)) ?? []

  async function read() {
    if (!data) return
    ++seq.current
    try {
      await request(
        "/me/notifications/read",
        { method: "PUT", body: JSON.stringify({ cursor: data.cursor }) },
        true
      )
      prevUnread.current = 0
      setData((old) =>
        old === data
          ? { ...data, items: data.items.map((item) => ({ ...item, unread: false })) }
          : old
      )
      void refresh()
    } catch {
      setError(true)
    }
  }

  return (
    <div
      className="sota-inbox"
      ref={root}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          show(false)
          trigger.current?.focus()
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        className="sota-nav-link"
        aria-label={`Thông báo, ${unread} chưa đọc`}
        aria-expanded={open}
        data-chime={chime > 0 ? chime % 2 : undefined}
        onClick={() => {
          if (!open) {
            close()
            void refresh()
          }
          show(!open)
        }}
      >
        <Bell size={20} aria-hidden="true" />
        {unread > 0 && <b key={unread}>{badge}</b>}
      </button>

      {open && (
        <section aria-label="Thông báo cộng đồng">
          <header>
            <div>
              <h2>Thông báo</h2>
              {unread > 0 && <span className="inbox-sub">{unread} thông báo mới</span>}
            </div>
            <button type="button" aria-label="Đóng thông báo" onClick={() => show(false)}>
              <X size={19} aria-hidden="true" />
            </button>
          </header>

          <div className="inbox-toolbar">
            <div className="inbox-tabs" role="tablist" aria-label="Lọc thông báo">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "all"}
                onClick={() => setTab("all")}
              >
                Tất cả
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "unread"}
                onClick={() => setTab("unread")}
              >
                {unread > 0 ? `Chưa đọc (${unread})` : "Chưa đọc"}
              </button>
            </div>
            {unread > 0 && (
              <button type="button" className="inbox-read" onClick={() => void read()}>
                <CheckCheck size={16} aria-hidden="true" />
                Đọc hết
              </button>
            )}
          </div>

          {error ? (
            <button type="button" className="inbox-retry" onClick={() => void refresh()}>
              Không tải được thông báo. Nhấn để thử lại
            </button>
          ) : !data ? (
            <p className="inbox-empty">Đang tải thông báo…</p>
          ) : shown.length === 0 ? (
            <p className="inbox-empty">
              {tab === "unread"
                ? "Bạn đã xem hết mọi thông báo mới."
                : "Khi có người thả cảm xúc hoặc trả lời bạn, thông báo sẽ xuất hiện ở đây."}
            </p>
          ) : null}

          <div className="inbox-list">
            {shown.map((item) => (
              <Link
                key={`${item.actor_id}-${item.target}-${item.kind}`}
                data-unread={item.unread}
                href={`/cong-dong?phong=${encodeURIComponent(shopMuseumSlug(item.slug))}#binh-luan-${item.target}`}
                onClick={() => show(false)}
              >
                <span className="inbox-avatar" data-kind={item.kind}>
                  {item.kind === "reply" ? (
                    <MessageCircleReply size={20} aria-hidden="true" />
                  ) : (
                    <Face kind={item.kind} />
                  )}
                </span>
                <div className="inbox-copy">
                  <p>
                    <strong>{item.name || "Hội viên Sota"}</strong>{" "}
                    {item.kind === "reply"
                      ? "đã trả lời bình luận của bạn."
                      : `đã thả “${feelings[item.kind][0]}” vào chia sẻ của bạn.`}
                  </p>
                  {item.excerpt && <blockquote>“{item.excerpt}”</blockquote>}
                  <small>
                    {shopMuseumName(item.slug) ?? "Cộng đồng"} · {timeAgo(item.at)}
                  </small>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
