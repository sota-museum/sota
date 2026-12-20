"use client"
import { splitMedia } from "@/lib/post-media"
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
      src={"/emoji/" + icon.codePointAt(0)?.toString(16) + ".svg"}
      alt={icon}
      width={24}
      height={24}
      className="sota-emoji"
    />
  )
}
const tokens = new RegExp(
  "(?<!\\u200d)(\\[sota:[0-5]\\]|" + emojis.join("|") + ")(?!\\u200d|\\p{Emoji_Modifier})",
  "gu"
)
export function PostBody({ content }: { content: string }) {
  const { text, url, kind } = splitMedia(content)
  if (!url && !text.match(tokens)) return text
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
      {url && (
        <a href={url} download={"Sota." + kind}>
          {kind === "webp" && (
            <Image unoptimized width={160} height={160} src={url} alt="Ảnh đính kèm" />
          )}
          Tải {kind === "webp" ? "ảnh" : "tệp TXT"}
        </a>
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
          const file = e.target.files?.[0]
          e.target.value = ""
          if (!file) return
          const txt = file.type === "text/plain" || /\.txt$/i.test(file.name)
          if (
            !file.size ||
            (!txt && !["image/png", "image/jpeg", "image/webp"].includes(file.type)) ||
            file.size > (txt ? 256000 : 8388608)
          ) {
            onError("Chọn ảnh JPG, PNG, WebP tối đa 8 MB hoặc TXT tối đa 256 KB.")
            return
          }
          onError("")
          attach("")
          select(file)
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
                <button
                  key={name}
                  type="button"
                  title={name}
                  onClick={() => insert("[sota:" + i + "]")}
                >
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
