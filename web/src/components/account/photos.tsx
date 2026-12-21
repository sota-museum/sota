"use client"
import { request } from "@/lib/api/client"
import Image from "next/image"
import { useEffect, useState, useSyncExternalStore } from "react"

type Photos = { avatar: string | null; cover: string | null }
const cache = new Map<string, Photos>()
const pending = new Set<string>()
const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
function publish(id: string, data: Photos) {
  cache.set(id, data)
  listeners.forEach((fn) => fn())
}
export function usePhotos(id: string) {
  const photos = useSyncExternalStore(
    subscribe,
    () => cache.get(id),
    () => undefined
  )
  useEffect(() => {
    if (!/^[a-f0-9-]{36}$/i.test(id) || pending.has(id) || cache.has(id)) return
    pending.add(id)
    request<{ data: Photos }>(`/members/${id}/photos`)
      .then(({ data }) => {
        if (!cache.has(id)) publish(id, data)
      })
      .catch(() => {})
      .finally(() => pending.delete(id))
  }, [id])
  return photos
}
const ALLOWED_PHOTO_TYPES = new Set(["image/jpeg", "image/webp", "image/png"])
const MAX_PHOTO_BYTES = 12_000_000

export function PhotoEditor({ id }: { id: string }) {
  const photos = usePhotos(id)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState("")
  async function change(kind: keyof Photos, file: File | null) {
    setBusy(true)
    setStatus("Đang cập nhật…")
    try {
      let data: Photos
      if (file) {
        if (!ALLOWED_PHOTO_TYPES.has(file.type) || file.size > MAX_PHOTO_BYTES) {
          throw new Error("invalid photo")
        }
        const form = new FormData()
        form.append("file", file)
        const res = await request<{ data: Photos }>(
          `/me/photos/${kind}`,
          { method: "PUT", body: form },
          true
        )
        data = res.data
      } else {
        const res = await request<{ data: Photos }>(
          `/me/photos/${kind}`,
          { method: "DELETE" },
          true
        )
        data = res.data
      }
      publish(id, data)
      setStatus(file ? "Đã cập nhật ảnh." : "Đã gỡ ảnh.")
    } catch {
      setStatus("Không cập nhật được. Hãy kiểm tra ảnh và kết nối rồi thử lại.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="photo-editor">
      <h3>Ảnh hồ sơ công khai</h3>
      <p>
        Chọn JPG, PNG hoặc WebP tối đa 12 MB. Ảnh được cắt từ giữa và hiển thị trên hồ sơ cộng đồng.
      </p>
      {(["avatar", "cover"] as const).map((kind) => (
        <section key={kind}>
          <strong>{kind === "avatar" ? "Ảnh đại diện · 1:1" : "Ảnh bìa · 5:2"}</strong>
          {photos?.[kind] && (
            <Image
              unoptimized
              src={photos[kind]}
              alt=""
              width={kind === "avatar" ? 80 : 200}
              height={80}
            />
          )}
          <input
            type="file"
            disabled={busy}
            aria-label={kind === "avatar" ? "Tải ảnh đại diện" : "Tải ảnh bìa"}
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ""
              if (file) void change(kind, file)
            }}
          />
          {photos?.[kind] && (
            <button
              disabled={busy}
              type="button"
              onClick={() => {
                if (confirm("Gỡ ảnh này khỏi hồ sơ công khai?")) void change(kind, null)
              }}
            >
              Gỡ ảnh
            </button>
          )}
        </section>
      ))}
      <p role="status">{status}</p>
    </section>
  )
}
