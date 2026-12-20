"use client"

import { GalleryDialog } from "@/components/site/gallery-dialog"
import { museumGuides } from "@/lib/museum-guides"
import { type MuseumVisit, museumPhotographs, museumVisits } from "@/lib/museum-visit"
import { Download, Feather, Save, Trash2 } from "lucide-react"
import Image from "next/image"
import { useEffect, useRef, useState } from "react"

export function Postmark() {
  return (
    <svg
      className="sota-postmark"
      viewBox="0 0 196 116"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <circle cx="135" cy="58" r="55" fill="#f7f4ec" fillOpacity=".94" />
      <circle cx="135" cy="58" r="51" />
      <circle cx="135" cy="58" r="33" />
      <path id="post-arc" d="M92 58a43 43 0 1 1 86 0a43 43 0 1 1-86 0" stroke="none" />
      <text fill="currentColor" stroke="none" fontSize="11" letterSpacing="2.5">
        <textPath href="#post-arc" startOffset="3%" textLength="260">
          WASHINGTON D.C. ✦ SMITHSONIAN ✦
        </textPath>
      </text>
      <text
        x="135"
        y="65"
        fontSize="28"
        textAnchor="middle"
        stroke="none"
        fill="currentColor"
        fontFamily="Georgia,serif"
        fontStyle="italic"
      >
        Sota
      </text>
      {[36, 46, 56, 66, 76].map((y) => (
        <path key={y} d={`M2 ${y}q 15 -9 30 0t30 0t30 0`} />
      ))}
    </svg>
  )
}

type Card = { slug: MuseumVisit["slug"]; picture: number; note: string; date: string }
const key = "sota:postcards:v1"
function pictures(slug: Card["slug"]) {
  return [
    museumPhotographs[slug],
    ...museumGuides[slug].highlights.map((item) => ({ src: item.image, alt: item.alt })),
  ]
}
function readCards(): Card[] {
  const data = JSON.parse(localStorage.getItem(key) ?? "[]")
  if (!Array.isArray(data)) throw new Error()
  return data.filter(
    (item) =>
      item &&
      museumVisits.some((m) => m.slug === item.slug) &&
      Number.isInteger(item.picture) &&
      pictures(item.slug)[item.picture] &&
      typeof item.note === "string" &&
      typeof item.date === "string"
  )
}

// The same local photograph and text are used for the preview and the downloaded print.
async function printCard(card: Card) {
  const photo = new window.Image()
  photo.src = pictures(card.slug)[card.picture].src
  await photo.decode()
  const canvas = document.createElement("canvas")
  canvas.width = 1500
  canvas.height = 1000
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error()
  ctx.fillStyle = "#f7f4ec"
  ctx.fillRect(0, 0, 1500, 1000)
  ctx.strokeStyle = "#ba9647"
  ctx.lineWidth = 2
  ctx.strokeRect(24, 24, 1452, 952)
  const scale = Math.max(670 / photo.width, 880 / photo.height)
  ctx.save()
  ctx.beginPath()
  ctx.rect(60, 60, 670, 880)
  ctx.clip()
  ctx.drawImage(
    photo,
    395 - (photo.width * scale) / 2,
    500 - (photo.height * scale) / 2,
    photo.width * scale,
    photo.height * scale
  )
  ctx.restore()
  ctx.fillStyle = "#886016"
  ctx.font = "bold 24px monospace"
  ctx.fillText("SOTA   /   WASHINGTON, D.C.", 790, 110)
  ctx.fillText(card.date, 1210, 890)
  ctx.fillStyle = "#08162b"
  ctx.font = "italic 54px Georgia, serif"
  ctx.fillText(museumVisits.find((m) => m.slug === card.slug)?.name ?? "", 790, 211, 620)
  ctx.fillRect(790, 260, 615, 2)
  ctx.font = "36px Georgia, serif"
  let line = ""
  let y = 340
  for (const word of card.note.split(/\s+/)) {
    if (line && ctx.measureText(line + " " + word).width > 605) {
      ctx.fillText(line, 790, y)
      line = ""
      y += 52
    }
    for (const char of (line ? " " : "") + word) {
      if (ctx.measureText(line + char).width > 605) {
        ctx.fillText(line, 790, y)
        line = ""
        y += 52
      }
      line += char
    }
  }
  ctx.fillText(line, 790, y)
  const link = document.createElement("a")
  link.href = canvas.toDataURL("image/png")
  link.download = "Sota-" + card.slug + ".png"
  link.click()
}

export function Postcards({
  writing,
  onClose,
  onWrite,
}: { writing: MuseumVisit | null; onClose: () => void; onWrite: () => void }) {
  const modal = useRef<HTMLDialogElement>(null)
  const album = useRef<HTMLElement>(null)
  const [cards, setCards] = useState<Card[]>([])
  const [error, setError] = useState("")
  const [deleting, setDeleting] = useState<number | null>(null)
  const [notice, setNotice] = useState("")
  useEffect(() => {
    function refresh() {
      try {
        setCards(readCards())
        setDeleting(null)
      } catch {
        setError("Không đọc được bộ sưu tập trên thiết bị này.")
      }
    }
    refresh()
    window.addEventListener("storage", refresh)
    return () => window.removeEventListener("storage", refresh)
  }, [])
  useEffect(() => {
    if (writing) modal.current?.showModal()
  }, [writing])

  function store(next: Card[], message: string) {
    localStorage.setItem(key, JSON.stringify(next))
    setCards(next)
    setNotice(message)
    setError("")
    setDeleting(null)
  }
  function save(draft: Card) {
    if (!draft.note.trim()) return
    try {
      store(
        [{ ...draft, note: draft.note.trim() }, ...readCards()],
        "Đã lưu bưu thiếp trên thiết bị này."
      )
      modal.current?.close()
      requestAnimationFrame(() => album.current?.scrollIntoView?.({ block: "start" }))
    } catch {
      setError("Không lưu được trên trình duyệt này. Bạn vẫn có thể tải ảnh.")
    }
  }
  function download(card: Card) {
    void printCard(card).catch(() => setError("Chưa tải được ảnh. Vui lòng thử lại."))
  }
  return (
    <>
      {writing && (
        <GalleryDialog dialogRef={modal} title="Viết bưu thiếp" onClose={onClose}>
          <PostcardForm writing={writing} save={save} error={error} download={download} />
        </GalleryDialog>
      )}
      {!writing && error && <p role="alert">{error}</p>}
      <p className="sr-only" role="status">
        {notice}
      </p>
      {cards.length > 0 && (
        <section ref={album} className="sota-album">
          <div className="sota-commons__section-head">
            <h2>Bưu thiếp của tôi</h2>
            <button type="button" className="sota-link" onClick={onWrite}>
              <Feather size={16} />
              Viết thêm
            </button>
          </div>
          <p>Chỉ lưu trên trình duyệt này.</p>
          <ul>
            {cards.map((card, index) => {
              const photo = pictures(card.slug)[card.picture]
              return (
                <li key={card.date + card.note + index}>
                  <Image src={photo.src} alt={photo.alt} width={230} height={300} />
                  <div>
                    <small>{card.date}</small>
                    <h3>{museumVisits.find((m) => m.slug === card.slug)?.name}</h3>
                    <p>{card.note}</p>
                    {deleting === index ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              store(
                                cards.filter((_, i) => i !== index),
                                "Đã xóa bưu thiếp."
                              )
                            } catch {
                              setError("Không thể xóa bưu thiếp.")
                            }
                          }}
                        >
                          Xác nhận xóa
                        </button>
                        <button type="button" onClick={() => setDeleting(null)}>
                          Hủy
                        </button>
                      </>
                    ) : (
                      <>
                        <button type="button" onClick={() => download(card)}>
                          <Download size={16} /> Tải ảnh
                        </button>
                        <button
                          type="button"
                          aria-label="Xóa bưu thiếp"
                          onClick={() => setDeleting(index)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}

function PostcardForm({
  writing,
  save,
  download,
  error,
}: {
  writing: MuseumVisit
  save: (draft: Card) => void
  download: (draft: Card) => void
  error: string
}) {
  const [draft, setDraft] = useState<Card>(() => ({
    slug: writing.slug,
    picture: writing.slug === "nghe-thuat-chau-a" ? 1 : 0,
    note: "",
    date: new Date().toLocaleDateString("vi-VN"),
  }))
  return (
    <form
      className="sota-post-editor"
      onSubmit={(event) => {
        event.preventDefault()
        save(draft)
      }}
    >
      <select
        className="gallery-control"
        aria-label="Bảo tàng trên bưu thiếp"
        value={draft.slug}
        onChange={(event) =>
          setDraft({ ...draft, slug: event.target.value as Card["slug"], picture: 0 })
        }
      >
        {museumVisits.map((m) => (
          <option key={m.slug} value={m.slug}>
            {m.name}
          </option>
        ))}
      </select>
      <fieldset aria-label="Chọn ảnh bưu thiếp">
        {pictures(draft.slug).map((photo, index) => (
          <button
            key={photo.src + index}
            type="button"
            aria-pressed={draft.picture === index}
            onClick={() => setDraft({ ...draft, picture: index })}
          >
            <Image src={photo.src} alt={photo.alt} fill sizes="100px" />
          </button>
        ))}
      </fieldset>
      <label>
        Lời nhắn <small>{draft.note.length}/140</small>
        <textarea
          placeholder="Mình vẫn nhớ khoảnh khắc…"
          required
          maxLength={140}
          value={draft.note}
          onChange={(event) => setDraft({ ...draft, note: event.target.value })}
        />
      </label>
      <p>Bưu thiếp lưu riêng trong trình duyệt này. Bạn có thể tải ảnh để chia sẻ.</p>
      {error && <p role="alert">{error}</p>}
      <div>
        <button className="gallery-action" disabled={!draft.note.trim()} type="submit">
          <Save size={16} />
          Lưu bưu thiếp
        </button>
        <button
          type="button"
          disabled={!draft.note.trim()}
          className="gallery-action gallery-action-muted"
          onClick={() => download(draft)}
        >
          <Download size={16} />
          Tải ảnh
        </button>
      </div>
    </form>
  )
}
