"use client"

import {
  type MediaKind,
  base64ToBlob,
  buildSafeHostedAttachmentUrl,
  splitMedia,
} from "@/lib/post-media"
import { Paperclip, Smile, Sticker, X } from "lucide-react"
import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { Stamp, stamps } from "./stamps"

const emojis =
  "😍 🥹 👏 ❤️ ✨ 😊 🤩 😮 🔥 🚀 🦖 🐘 💎 🎨 🌸 🌙 📸 👍 😡 😠 🤬 😤 😭 😢 🥺 😔 😂 🤣 😅 😆 😁 😉 🥰 😘 🤗 😎 🤔 🙄 😱 😴 🤯 🤫 🫶 🙏 💔 💛 💙 🏛️".split(
    " "
  )

function Emoji({ icon }: { icon: string }) {
  return (
    <Image
      unoptimized
      src={`/emoji/${icon.codePointAt(0)?.toString(16)}.svg`}
      alt={icon}
      width={24}
      height={24}
      className="sota-emoji"
    />
  )
}

const tokens = new RegExp(
  `(?<!\\u200d)(\\[sota:[0-5]\\]|${emojis.join("|")})(?!\\u200d|\\p{Emoji_Modifier})`,
  "gu"
)

function AttachmentView({
  hostedKey,
  inlineBase64,
  kind,
}: { hostedKey?: string; inlineBase64?: string; kind: MediaKind }) {
  const [blobUrl, setBlobUrl] = useState("")
  const hostedUrl = buildSafeHostedAttachmentUrl(hostedKey)

  useEffect(() => {
    if (hostedUrl || !inlineBase64) return
    const blob = base64ToBlob(inlineBase64, kind)
    if (!blob) return
    const objectUrl = URL.createObjectURL(blob)
    const frame = requestAnimationFrame(() => setBlobUrl(objectUrl))
    return () => {
      cancelAnimationFrame(frame)
      URL.revokeObjectURL(objectUrl)
    }
  }, [hostedUrl, inlineBase64, kind])

  const href = hostedUrl ?? blobUrl
  if (!href) return null
  const downloadName = kind === "webp" ? "Sota.webp" : "Sota.txt"

  return (
    <a href={href} download={downloadName} rel="noopener noreferrer">
      {kind === "webp" && (
        <Image unoptimized width={160} height={160} src={href} alt="Ảnh đính kèm" />
      )}
      Tải {kind === "webp" ? "ảnh" : "tệp TXT"}
    </a>
  )
}

export function PostBody({ content }: { content: string }) {
  const { text, kind, hostedKey, inlineBase64 } = splitMedia(content)
  const hasAttachment = Boolean(kind && (hostedKey || inlineBase64))
  if (!hasAttachment && !text.match(tokens)) return text
  return (
    <span className="sota-rich">
      {text
        .split(tokens)
        .map((part, i) =>
          /^\[sota:[0-5]\]$/.test(part) ? (
            <Stamp key={i} id={Number(part[6])} />
          ) : emojis.includes(part) ? (
            <Emoji key={i} icon={part} />
          ) : (
            part
          )
        )}
      {kind && (hostedKey || inlineBase64) && (
        <AttachmentView hostedKey={hostedKey} inlineBase64={inlineBase64} kind={kind} />
      )}
    </span>
  )
}

export function PostTools({
  insert,
  media,
  attach,
  busy,
  file,
  select,
  onError,
}: {
  insert: (value: string) => void
  media: string
  attach: (value: string) => void
  busy: boolean
  file: File | null
  select: (file: File | null) => void
  onError: (value: string) => void
}) {
  const [preview, setPreview] = useState("")
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    const frame = requestAnimationFrame(() => setPreview(url))
    return () => {
      cancelAnimationFrame(frame)
      URL.revokeObjectURL(url)
    }
  }, [file])
  const input = useRef<HTMLInputElement>(null)
  const [panel, setPanel] = useState("")
  return (
    <fieldset className="sota-tools" disabled={busy}>
      <button type="button" onClick={() => input.current?.click()}>
        <Paperclip size={17} />
        Đính kèm
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp,.txt"
        onChange={async (e) => {
          const picked = e.target.files?.[0]
          e.target.value = ""
          if (!picked) return
          const txt = picked.type === "text/plain" || /\.txt$/i.test(picked.name)
          if (
            !picked.size ||
            (!txt && !["image/png", "image/jpeg", "image/webp"].includes(picked.type)) ||
            picked.size > (txt ? 256000 : 8388608)
          ) {
            onError("Chọn ảnh JPG, PNG, WebP tối đa 8 MB hoặc TXT tối đa 256 KB.")
            return
          }
          onError("")
          attach("")
          select(picked)
        }}
      />
      {["Emoji", "Sticker"].map((label) => (
        <button
          key={label}
          type="button"
          aria-pressed={panel === label}
          onClick={() => setPanel(panel === label ? "" : label)}
        >
          {label === "Emoji" ? <Smile size={17} /> : <Sticker size={17} />}
          {label}
        </button>
      ))}
      {panel && (
        <div className={panel === "Emoji" ? "emoji-grid" : undefined}>
          {panel === "Emoji"
            ? emojis.map((icon) => (
                <button key={icon} type="button" onClick={() => insert(icon)}>
                  <Emoji icon={icon} />
                </button>
              ))
            : stamps.map((name, i) => (
                <button key={name} type="button" title={name} onClick={() => insert(`[sota:${i}]`)}>
                  <Stamp id={i} />
                </button>
              ))}
        </div>
      )}
      {(media || file) && (
        <div>
          {file ? (
            <>
              {file.type.startsWith("image/") && preview && (
                <Image unoptimized width={160} height={120} src={preview} alt="Xem trước" />
              )}
              <span>{file.name}</span>
            </>
          ) : (
            <PostBody content={media} />
          )}
          <button
            type="button"
            aria-label="Gỡ tệp"
            onClick={() => {
              attach("")
              select(null)
            }}
          >
            <X />
          </button>
          <small>Tệp sẽ công khai khi đăng bài.</small>
        </div>
      )}
    </fieldset>
  )
}
