"use client"

import { request } from "@/lib/api/client"
import { avatarPalette } from "@/lib/community-social"
import { COMMENT_MAX_LENGTH } from "@/lib/guestbook"
import type { GuideHighlight } from "@/lib/museum-guides"
import { splitMedia } from "@/lib/post-media"
import Image from "next/image"
import {
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react"
import { PostBody, PostTools } from "./post-tools"

const LABELS = {
  entry: {
    field: "Viết vào sổ lưu bút",
    send: "Ghi vào sổ",
    sending: "Đang ghi…",
    placeholder: "Chia sẻ góc nhìn, kinh nghiệm tham quan hoặc điều khiến bạn ấn tượng…",
  },
  reply: {
    field: "Viết trả lời",
    send: "Gửi trả lời",
    sending: "Đang gửi…",
    placeholder: "Trả lời của bạn",
  },
  edit: { field: "Sửa bình luận", send: "Lưu thay đổi", sending: "Đang lưu…", placeholder: "" },
} as const

/** Sentence openers for a visitor facing an empty page. */
const STARTERS = [
  "Thứ khiến mình đứng lại lâu nhất là ",
  "Nếu chỉ có một giờ ở đây, mình sẽ ",
  "Mình muốn hỏi những ai đã tới rồi: ",
]

function readDraft(key: string | undefined) {
  if (!key) return ""
  try {
    return sessionStorage.getItem(key) ?? ""
  } catch {
    return ""
  }
}

function keepDraft(key: string | undefined, text: string) {
  if (!key) return
  try {
    if (text) sessionStorage.setItem(key, text)
    else sessionStorage.removeItem(key)
  } catch {
    // Without storage the draft simply lives as long as the page does.
  }
}

export type ComposerInsert = { text: string; seq: number } | null

/**
 * Architectural studio composer for writing posts, replies, and edits.
 * `onSend` returns an error message when saving fails; the typed text stays intact.
 */
export function Composer({
  kind,
  initial = "",
  signature,
  authorInitials,
  museumTag,
  highlights,
  draftKey,
  starters = false,
  autoFocus = false,
  externalInsert = null,
  onSend,
  onCancel,
}: {
  kind: keyof typeof LABELS
  initial?: string
  signature?: string
  authorInitials?: string
  museumTag?: string
  highlights?: GuideHighlight[]
  draftKey?: string
  starters?: boolean
  autoFocus?: boolean
  externalInsert?: ComposerInsert
  onSend: (content: string) => Promise<string | null>
  onCancel?: () => void
}) {
  const labels = LABELS[kind]
  const [text, setText] = useState(() => splitMedia(initial).text)
  const [media, setMedia] = useState(() => splitMedia(initial).media)
  const [file, select] = useState<File | null>(null)
  const payload = [text.trim(), media].filter(Boolean).join("\n")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const field = useRef<HTMLTextAreaElement>(null)
  const lastInsertSeq = useRef(0)
  const left = COMMENT_MAX_LENGTH - text.length - (file ? 85 : media ? media.length + 1 : 0)
  const ready =
    (!!file || payload.length > 0) &&
    left >= 0 &&
    !busy &&
    (!!file || kind !== "edit" || payload !== initial.trim())

  const palette = avatarPalette(signature?.replace(/^Ký tên:\s*/, "") || "K")

  function fit() {
    const area = field.current
    if (!area) return
    area.style.height = "auto"
    area.style.height = `${area.scrollHeight}px`
  }

  // A draft left before signing in, or before a reload, comes back.
  useEffect(() => {
    const draft = readDraft(draftKey)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (draft) setText(draft)
  }, [draftKey])

  useEffect(() => {
    fit()
  }, [text])

  useEffect(() => {
    if (!autoFocus) return
    const area = field.current
    area?.focus()
    area?.setSelectionRange(area.value.length, area.value.length)
  }, [autoFocus])

  function write(next: string) {
    setText(next)
    setError("")
    keepDraft(draftKey, next)
  }

  function insertMention(mention: string) {
    const prefix = text.trim().length > 0 ? `${text.trimEnd()} ` : ""
    const next = `${prefix}${mention}`
    write(next)
    requestAnimationFrame(() => {
      const area = field.current
      if (!area) return
      area.focus()
      area.setSelectionRange(next.length, next.length)
    })
  }

  useEffect(() => {
    if (!externalInsert || externalInsert.seq === lastInsertSeq.current) return
    lastInsertSeq.current = externalInsert.seq
    const snippet = externalInsert.text
    setText((current) => {
      const prefix = current.trim().length > 0 ? `${current.trimEnd()} ` : ""
      const next = `${prefix}${snippet}`
      keepDraft(draftKey, next)
      return next
    })
    setError("")
    requestAnimationFrame(() => {
      const area = field.current
      area?.focus()
      if (area) area.setSelectionRange(area.value.length, area.value.length)
      area?.scrollIntoView?.({ block: "nearest", behavior: "smooth" })
    })
  }, [externalInsert, draftKey])

  async function send(event?: FormEvent) {
    event?.preventDefault()
    if (!ready) return
    setBusy(true)
    let problem: string | null = null
    let path = ""
    try {
      if (file) {
        const kind = file.type === "text/plain" || /\.txt$/i.test(file.name) ? "txt" : "webp"
        const res = await request<{ data: { path: string } }>(
          "/me/attachments/" + kind,
          { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: file },
          true
        )
        path = res.data.path
      }
      problem = await onSend(
        path ? [text.trim(), "[file:" + path + "]"].filter(Boolean).join("\n") : payload
      )
    } catch {
      problem = "Không thể gửi bài. Hãy kiểm tra tệp và kết nối."
    }
    if (problem && path)
      await request("/me/attachments/" + path.split("/")[1], { method: "DELETE" }, true).catch(
        () => {}
      )
    if (!problem) select(null)
    setBusy(false)
    if (problem) {
      setError(problem)
      return
    }
    if (kind !== "edit") {
      write("")
      setMedia("")
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) void send()
    if (event.key === "Escape" && onCancel && !text.trim()) onCancel()
  }

  return (
    <form className="sota-pen" data-kind={kind} onSubmit={send}>
      {kind === "entry" && (signature || museumTag) && (
        <div className="sota-pen__head">
          {authorInitials && (
            <span
              className="sota-entry__mark sota-pen__avatar"
              aria-hidden="true"
              style={
                {
                  "--av-bg": palette.bg,
                  "--av-fg": palette.fg,
                  "--av-border": palette.border,
                } as CSSProperties
              }
            >
              {authorInitials}
            </span>
          )}
          <div className="sota-pen__identity">
            {signature && <span className="sota-pen__who">{signature}</span>}
            {museumTag && <span className="sota-pen__tag">{museumTag}</span>}
          </div>
        </div>
      )}

      {starters && !text && (
        <p className="sota-pen__starters">
          <span>Gợi ý mở lời</span>
          {STARTERS.map((starter) => (
            <button
              key={starter}
              type="button"
              onClick={() => {
                write(starter)
                field.current?.focus()
              }}
            >
              {`${starter.trim()}…`}
            </button>
          ))}
        </p>
      )}

      <textarea
        disabled={busy}
        ref={field}
        rows={kind === "entry" ? 3 : 2}
        value={text}
        aria-label={labels.field}
        aria-invalid={left < 0 || Boolean(error)}
        placeholder={labels.placeholder}
        onChange={(event) => write(event.target.value)}
        onKeyDown={onKeyDown}
      />

      {(text.includes("[sota:") || /[🥹🫶]/u.test(text)) && (
        <div className="sota-preview">
          <PostBody content={text} />
        </div>
      )}
      <PostTools
        media={media}
        attach={setMedia}
        busy={busy}
        file={file}
        select={select}
        onError={setError}
        insert={(value) => {
          const start = field.current?.selectionStart ?? text.length
          const end = field.current?.selectionEnd ?? start
          write(text.slice(0, start) + value + text.slice(end))
          requestAnimationFrame(() => {
            field.current?.focus()
            field.current?.setSelectionRange(start + value.length, start + value.length)
          })
        }}
      />
      {kind === "entry" && highlights && highlights.length > 0 && (
        <div className="sota-pen__mentions" aria-label="Nhắc đến hiện vật tiêu biểu">
          <span>Gắn hiện vật:</span>
          {highlights.map((item) => (
            <button
              key={item.name}
              type="button"
              className="sota-pen__chip"
              onClick={() => insertMention(`Nhắc đến ${item.name}: `)}
            >
              <span className="sota-pen__chip-thumb" aria-hidden="true">
                <Image src={item.image} alt="" fill sizes="24px" />
              </span>
              <span>{item.name}</span>
            </button>
          ))}
        </div>
      )}

      {error && (
        <p className="sota-pen__error" role="alert">
          {error}
        </p>
      )}

      <div className="sota-pen__foot">
        <p className="sota-pen__sign">
          {left <= 200 ? (
            <span data-over={left < 0}>
              {left >= 0 ? `Còn ${left} ký tự` : `Dài quá ${-left} ký tự`}
            </span>
          ) : kind !== "entry" && signature ? (
            <span>{signature}</span>
          ) : (
            <span className="sota-pen__shortcut">Ctrl + Enter để gửi</span>
          )}
        </p>
        <div className="sota-pen__actions">
          {onCancel && (
            <button type="button" className="sota-pen__cancel" onClick={onCancel} disabled={busy}>
              Thôi
            </button>
          )}
          <button type="submit" className="sota-pen__send" disabled={!ready}>
            {busy ? labels.sending : labels.send}
          </button>
        </div>
      </div>
    </form>
  )
}
