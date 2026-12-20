"use client"
import { Inbox } from "@/components/community/inbox"
import { Stamp, stamps } from "@/components/community/stamps"
import { useViewer } from "@/components/community/use-viewer"
import { initials } from "@/lib/guestbook"
import { createClient } from "@/lib/supabase/client"
import { LogOut, MessagesSquare, Settings2, Ticket, UserRound } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { PhotoEditor, usePhotos } from "./photos"

function subscribe(update: () => void) {
  window.addEventListener("storage", update)
  window.addEventListener("sota-change", update)
  return () => {
    window.removeEventListener("storage", update)
    window.removeEventListener("sota-change", update)
  }
}
function read(key: string) {
  try {
    return localStorage.getItem(key) ?? ""
  } catch {
    return ""
  }
}
function useValue(key: string) {
  return useSyncExternalStore(
    subscribe,
    () => read(key),
    () => ""
  )
}
function save(key: string, value: string) {
  localStorage.setItem(key, value)
  window.dispatchEvent(new Event("sota-change"))
}
export function Avatar({ name, id }: { name: string; id: string }) {
  const photo = usePhotos(id)?.avatar
  const icon = useValue("sota:avatar:" + id)
  return (
    <span className="sota-avatar" aria-hidden="true">
      {photo ? (
        <Image unoptimized src={photo} width={100} height={100} alt="" />
      ) : icon && stamps[Number(icon)] ? (
        <Stamp id={Number(icon)} />
      ) : (
        initials(name)
      )}
    </span>
  )
}
export function Preferences({ id, name }: { id: string; name: string }) {
  const icon = useValue("sota:avatar:" + id)
  const still = useValue("sota:still:" + id)
  const large = useValue("sota:large:" + id)
  const [status, setStatus] = useState("")
  const [saving, setSaving] = useState(false)
  async function update(key: string, value: string) {
    setSaving(true)
    try {
      if (id !== "demo") {
        const { error } = await createClient().auth.updateUser({ data: { ["sota_" + key]: value } })
        if (error) throw error
      }
      save("sota:" + key + ":" + id, value)
      setStatus(id === "demo" ? "Đã lưu trên trình duyệt." : "Đã đồng bộ với tài khoản.")
    } catch {
      setStatus("Chưa thể lưu. Vui lòng thử lại.")
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="sota-prefs">
      {id !== "demo" && <PhotoEditor id={id} />}
      <h3>Biểu tượng thay thế</h3>
      <p>Dùng khi bạn chưa tải ảnh đại diện.</p>
      <div>
        {["Chữ viết tắt", ...stamps].map((label, i) => (
          <button
            type="button"
            disabled={saving}
            key={label}
            aria-label={label}
            aria-pressed={icon === (i ? String(i - 1) : "")}
            onClick={() => update("avatar", i ? String(i - 1) : "")}
          >
            {i ? <Stamp id={i - 1} /> : initials(name)}
          </button>
        ))}
      </div>
      <h3>Tùy chọn hiển thị</h3>
      {(
        [
          ["still", "Giảm chuyển động", still],
          ["large", "Chữ lớn hơn", large],
        ] as const
      ).map(([key, label, value]) => (
        <label key={key}>
          {label}
          <input
            type="checkbox"
            disabled={saving}
            role="switch"
            aria-checked={value === "1"}
            checked={value === "1"}
            onChange={(event) => update(key, event.target.checked ? "1" : "")}
          />
        </label>
      ))}
      <p role="status">{status}</p>
    </div>
  )
}
export function MemberMenu({ close, current }: { close: () => void; current: boolean }) {
  const viewer = useViewer()
  const id = viewer.status === "member" ? viewer.id : "demo"
  useEffect(() => {
    if (id === "demo") return
    let active = true
    void createClient()
      .auth.getUser()
      .then(({ data }) => {
        if (!active || data.user?.id !== id) return
        for (const key of ["still", "large", "avatar"]) {
          const v = data.user.user_metadata?.["sota_" + key]
          if (typeof v === "string") save("sota:" + key + ":" + id, v)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [id])
  const still = useValue("sota:still:" + id)
  const large = useValue("sota:large:" + id)
  const localName = useValue("sota_user_name")
  const [open, setOpen] = useState(false)
  const [error, setError] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const html = document.documentElement
    html.toggleAttribute("data-sota-still", still === "1")
    html.toggleAttribute("data-sota-large", large === "1")
    return () => {
      html.removeAttribute("data-sota-still")
      html.removeAttribute("data-sota-large")
    }
  }, [still, large])
  useEffect(() => {
    if (!open) return
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("focusin", outside)
    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("focusin", outside)
    }
  }, [open])
  const demo = !process.env.NEXT_PUBLIC_SUPABASE_URL && localName
  if (viewer.status !== "member" && !demo)
    return (
      <Link
        href="/tai-khoan"
        className="sota-nav-link"
        aria-current={current ? "page" : undefined}
        onClick={close}
      >
        <UserRound size={20} aria-hidden="true" />
        <span className="sr-only">Tài khoản</span>
      </Link>
    )
  const name = viewer.status === "member" ? viewer.name || "Hội viên Sota" : localName

  async function logout() {
    try {
      if (viewer.status === "member" && (await createClient().auth.signOut()).error) throw Error()
      localStorage.removeItem("sota_user_name")
      // Clear all in-memory member data and cached account routes on sign-out.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      location.assign("/dang-nhap")
    } catch {
      setError(true)
    }
  }
  return (
    <>
      {viewer.status === "member" && (
        <Inbox
          key={id}
          close={() => {
            close()
            setOpen(false)
          }}
        />
      )}
      <div
        ref={root}
        className="sota-member"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false)
            trigger.current?.focus()
          }
        }}
      >
        <button
          ref={trigger}
          type="button"
          className="sota-nav-link"
          aria-label={"Tài khoản · " + name}
          title={name}
          aria-expanded={open}
          onClick={() => {
            close()
            setOpen(!open)
          }}
        >
          <Avatar name={name} id={id} />
        </button>
        {open && (
          <div className="sota-member-panel">
            <div>
              <Avatar name={name} id={id} />
              <strong>{name}</strong>
            </div>
            {(
              [
                ["profile", "Hồ sơ & bảo mật", UserRound],
                ["tickets", "Vé tham quan", Ticket],
                ["community", "Bài viết của tôi", MessagesSquare],
                ["settings", "Cài đặt", Settings2],
              ] as const
            ).map(([key, label, Icon]) => (
              <Link key={key} href={"/tai-khoan?tab=" + key} onClick={() => setOpen(false)}>
                <Icon size={17} />
                {label}
              </Link>
            ))}
            <button type="button" onClick={logout}>
              <LogOut size={17} />
              Đăng xuất
            </button>
            {error && <p role="alert">Chưa thể đăng xuất. Thử lại sau.</p>}
          </div>
        )}
      </div>
    </>
  )
}
