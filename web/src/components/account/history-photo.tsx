"use client"

import { api } from "@/lib/api/client"
import { resolveProductImage } from "@/lib/shop-media"
import Image from "next/image"
import { useEffect, useState } from "react"

const museums = [
  ["Lịch sử Tự nhiên", "deep-time-poster"],
  ["Hàng không", "air-space"],
  ["Lịch sử Hoa Kỳ", "american-history"],
  ["Chân dung", "portrait"],
  ["Hirshhorn", "hirshhorn"],
  ["Nghệ thuật Châu Á", "asian-art"],
] as const

export function HistoryPhoto({
  museum = "",
  item,
}: { museum?: string; item?: { name: string; image: string; productId?: string } }) {
  const [photo, setPhoto] = useState<{ id: string; src: string } | null>(null)
  const [failed, fail] = useState("")
  const id = item?.productId
  const initial = item?.image
  useEffect(() => {
    if (!id || initial) return
    let active = true
    resolveProductImage(id, (key) => api.media("souvenir", key))
      .then((src) => {
        if (active && src) setPhoto({ id, src })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [id, initial])
  const slug = museums.find(([key]) => museum.toLowerCase().includes(key.toLowerCase()))?.[1]
  const fallback = item
    ? "/souvenirs-editorial.webp"
    : slug
      ? "/museum-photos/" + slug + ".webp"
      : "/rotunda.svg"
  const src = initial || (photo && photo.id === id ? photo.src : "")
  const product = src && failed !== src
  return (
    <Image
      unoptimized
      className="history-photo"
      data-product={!!product}
      src={product ? src : fallback}
      onError={() => fail(src)}
      width={240}
      height={180}
      alt={product ? (item?.name ?? "") : item ? "Quà lưu niệm" : museum}
    />
  )
}
