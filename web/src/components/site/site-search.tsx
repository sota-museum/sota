"use client"

import { museumPhotographs, museumVisits } from "@/lib/museum-visit"
import { ArrowUpRight, Search } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { GalleryDialog } from "./gallery-dialog"

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replaceAll("đ", "d")
    .trim()
}

const destinations: SearchItem[] = museumVisits.flatMap((museum) => {
  const image = museumPhotographs[museum.slug].src
  return [
    { title: museum.name, label: "Bảo tàng", href: museum.detail, image, keywords: museum.nameEn },
    { title: museum.name, label: "Phòng 3D", href: museum.tour, image, keywords: museum.subject },
  ]
})

export type SearchItem = {
  title: string
  label: string
  href: string
  image: string
  keywords: string
}
export function SiteSearch({
  onOpen,
  collectionIndex,
}: { onOpen: () => void; collectionIndex: SearchItem[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const term = normalize(query)
  const results = term
    ? destinations
        .concat(collectionIndex)
        .filter((item) =>
          normalize([item.title, item.label, item.keywords].join(" ")).includes(term)
        )
        .sort(
          (a, b) =>
            Number(normalize(b.title).includes(term)) - Number(normalize(a.title).includes(term))
        )
    : destinations.filter((item) => item.label === "Bảo tàng")

  useEffect(() => {
    if (open) {
      dialog.current?.showModal()
      field.current?.focus()
    }
  }, [open])

  return (
    <>
      <button
        type="button"
        className="sota-nav-link sota-search-trigger"
        aria-label="Tìm kiếm"
        aria-haspopup="dialog"
        onClick={() => {
          onOpen()
          setOpen(true)
        }}
      >
        <Search size={20} aria-hidden="true" />
      </button>
      {open && (
        <GalleryDialog
          dialogRef={dialog}
          title="Tìm trong Sota"
          onClose={() => {
            setOpen(false)
            setQuery("")
          }}
        >
          <label className="sota-search-field">
            <Search size={19} aria-hidden="true" />
            <input
              ref={field}
              type="search"
              value={query}
              placeholder="Bảo tàng, phòng 3D, hiện vật…"
              aria-label="Từ khóa"
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing)
                  dialog.current?.querySelector<HTMLAnchorElement>(".sota-results a")?.click()
              }}
            />
          </label>
          <p className="sota-meta" role="status">
            {term
              ? results.length
                ? results.length + " kết quả"
                : "Không tìm thấy. Thử tên khác hoặc từ khóa ngắn hơn."
              : "Sáu bảo tàng"}
          </p>
          <ul className="sota-results" key={term}>
            {results.map((item) => (
              <li key={item.href}>
                <Link href={item.href} onClick={() => dialog.current?.close()}>
                  <Image src={item.image} alt="" width={52} height={48} />
                  <span>
                    <small>{item.label}</small>
                    {item.title}
                  </span>
                  <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </GalleryDialog>
      )}
    </>
  )
}
