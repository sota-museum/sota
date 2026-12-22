"use client"

import { ContentState } from "@/components/site/content-state"
import { EntryQr } from "@/components/site/entry-qr"
import { GalleryMasthead } from "@/components/site/gallery-masthead"
import { ApiClientError, api } from "@/lib/api/client"
import type { PaymentStatus } from "@/lib/api/types"
import { DEFAULT_MUSEUMS, buildVisitIcsContent, formatVisitDate } from "@/lib/booking-utils"
import {
  isSandboxPaymentUrl,
  readTicketVnpayDraft,
  saveTicketVnpayDraft,
  ticketVnpayResultHref,
  vnpayOrderId,
} from "@/lib/vnpay-checkout"
import { CalendarPlus, CheckCircle2, Printer } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Suspense, useEffect, useState } from "react"

type TicketResult = {
  state: PaymentStatus | "loading" | "error" | "sign-in"
  invoice?: string
  entryCode?: string | null
  museumName?: string
  address?: string
  visitDate?: string
  timeSlot?: string
  totalAmount?: string
  expired?: boolean
  stalled?: boolean
}

const DB_MUSEUM_VI_NAMES: Record<string, string> = {
  "national-museum-of-natural-history": "Bảo tàng Lịch sử Tự nhiên",
  "national-air-and-space-museum": "Bảo tàng Hàng không và Vũ trụ",
  "national-museum-of-american-history": "Bảo tàng Lịch sử Hoa Kỳ",
  "national-portrait-gallery": "Phòng tranh Chân dung Quốc gia",
  "hirshhorn-museum-and-sculpture-garden": "Bảo tàng và Vườn điêu khắc Hirshhorn",
  "national-museum-of-asian-art": "Bảo tàng Nghệ thuật Châu Á",
}

const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" })

/** automatic checks after the first one, 2.5 s apart (about 22 s in all) */
const VNPAY_POLL_LIMIT = 9
const VNPAY_POLL_MS = 2500

function TicketPaymentResult({ orderId }: { orderId: string }) {
  const [result, setResult] = useState<TicketResult>({ state: "loading" })
  const [attempt, retry] = useState(0)
  const [opening, setOpening] = useState(false)
  const [openingFailed, setOpeningFailed] = useState(false)

  useEffect(() => {
    if (!["paid", "failed"].includes(result.state)) return
    const draft = readTicketVnpayDraft()
    if (draft?.orderId === orderId) saveTicketVnpayDraft(null)
  }, [orderId, result.state])

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout>
    let remaining = VNPAY_POLL_LIMIT

    async function resolveMuseum(museumId: string) {
      try {
        const res = await api.museums.list({ limit: 20 })
        const match = res?.data?.find((m) => m.id === museumId)
        if (!match)
          return { name: "Bảo tàng Smithsonian", address: "National Mall, Washington, D.C." }
        const viName = DB_MUSEUM_VI_NAMES[match.slug] ?? match.name
        const fallback = DEFAULT_MUSEUMS.find((m) =>
          match.slug.includes("natural-history")
            ? m.slug === "lich-su-tu-nhien"
            : match.slug.includes("air-and-space")
              ? m.slug === "hang-khong-vu-tru"
              : match.slug.includes("american-history")
                ? m.slug === "lich-su-hoa-ky"
                : match.slug.includes("portrait")
                  ? m.slug === "phong-tranh-chan-dung"
                  : match.slug.includes("hirshhorn")
                    ? m.slug === "hirshhorn"
                    : match.slug.includes("asian-art")
                      ? m.slug === "nghe-thuat-chau-a"
                      : false
        )
        return { name: viName, address: fallback?.address ?? "National Mall, Washington, D.C." }
      } catch {
        return { name: "Bảo tàng Smithsonian", address: "National Mall, Washington, D.C." }
      }
    }

    async function check() {
      try {
        const { data } = await api.ticketOrders.get(orderId)
        if (!active) return
        const order = data.order ?? data
        const invoice = data.invoice ?? order.invoice ?? null
        if (order.payment_method !== "vnpay_sandbox") {
          setResult({ state: "error" })
          return
        }
        const expired = Boolean(
          order.payment_expires_at && Date.parse(order.payment_expires_at) <= Date.now()
        )
        const unpaid = order.payment_status === "unpaid"
        const keepChecking = unpaid && remaining-- > 0
        const museum =
          order.payment_status === "paid"
            ? await resolveMuseum(order.museum_id)
            : { name: undefined, address: undefined }
        if (!active) return
        setResult({
          state: order.payment_status,
          invoice: invoice?.invoice_number,
          entryCode: order.entry_code,
          museumName: museum.name,
          address: museum.address,
          visitDate: order.visit_date,
          timeSlot: order.time_slot,
          totalAmount: order.total_amount,
          expired,
          stalled: unpaid && !keepChecking,
        })
        if (keepChecking) timer = setTimeout(check, VNPAY_POLL_MS)
      } catch (error) {
        if (active) {
          setResult({
            state: error instanceof ApiClientError && error.status === 401 ? "sign-in" : "error",
          })
        }
      }
    }

    void check()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [attempt, orderId])

  const refresh = (
    <button
      type="button"
      className="gallery-action gallery-action-muted"
      onClick={() => {
        setResult({ state: "loading" })
        retry((n) => n + 1)
      }}
    >
      Kiểm tra lại
    </button>
  )
  const history = (
    <Link href="/tai-khoan?tab=tickets" className="gallery-action">
      Xem vé trong Tài khoản
    </Link>
  )

  async function resumePayment() {
    setOpening(true)
    setOpeningFailed(false)
    try {
      const { data } = await api.ticketOrders.vnpayLink(orderId)
      if (!isSandboxPaymentUrl(data.payment_url)) throw new Error()
      window.location.assign(data.payment_url)
    } catch {
      setOpeningFailed(true)
      setOpening(false)
    }
  }

  function downloadCalendar() {
    if (!result.entryCode || !result.visitDate || !result.timeSlot) return
    const ics = buildVisitIcsContent({
      museumName: result.museumName ?? "Bảo tàng Smithsonian",
      address: result.address ?? "National Mall, Washington, D.C.",
      date: result.visitDate,
      slot: result.timeSlot,
      code: result.entryCode,
    })
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = `sota-pass-${result.entryCode}.ics`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  switch (result.state) {
    case "loading":
      return <ContentState state="loading" title="Đang kiểm tra trạng thái vé…" />
    case "sign-in":
      return (
        <ContentState
          state="error"
          title="Đăng nhập để xem kết quả"
          action={
            <Link
              className="gallery-action"
              href={`/dang-nhap?next=${encodeURIComponent(ticketVnpayResultHref(orderId))}`}
            >
              Đăng nhập
            </Link>
          }
        />
      )
    case "error":
      return (
        <ContentState state="error" title="Chưa xem được trạng thái vé" action={refresh}>
          Hãy kiểm tra lại bằng tài khoản đã đặt vé hoặc mở danh sách vé trong Tài khoản.
        </ContentState>
      )
    case "paid":
      return (
        <section
          className="sota-ticket-print mx-auto max-w-2xl border border-[#e2ded5] bg-white p-6 shadow-sm sm:p-10"
          aria-labelledby="ticket-vnpay-success-title"
        >
          <style>{`@media print {
            body > * { visibility: hidden; }
            .sota-ticket-print, .sota-ticket-print * { visibility: visible; }
            .sota-ticket-print { position: fixed; inset: 0; border: 0; box-shadow: none; max-width: none; }
            .sota-ticket-no-print { display: none !important; }
          }`}</style>
          <div className="flex items-start gap-3 border-b border-[#e5e5e5] pb-5">
            <CheckCircle2 className="mt-0.5 size-7 shrink-0 text-[#08162b]" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9a7820]">
                Vé điện tử SOTA
              </p>
              <h2
                id="ticket-vnpay-success-title"
                className="mt-1 font-heading text-3xl font-semibold text-[#08162b]"
              >
                Thanh toán VNPay thành công
              </h2>
              {result.invoice && (
                <p className="mt-1 font-mono text-sm text-stone-600">Hóa đơn {result.invoice}</p>
              )}
            </div>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-[1fr_auto] sm:items-center">
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Bảo tàng
                </dt>
                <dd className="mt-0.5 font-heading text-xl font-semibold text-black">
                  {result.museumName ?? "Bảo tàng Smithsonian"}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Ngày tham quan
                  </dt>
                  <dd className="mt-0.5 font-semibold text-black">
                    {result.visitDate ? formatVisitDate(result.visitDate) : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Khung giờ
                  </dt>
                  <dd className="mt-0.5 font-semibold text-black">{result.timeSlot ?? "—"}</dd>
                </div>
              </div>
              {result.totalAmount && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Tổng thanh toán
                  </dt>
                  <dd className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#08162b]">
                    {vnd.format(Number(result.totalAmount))}
                  </dd>
                </div>
              )}
              {result.entryCode && (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Mã vào cổng
                  </dt>
                  <dd className="mt-0.5 break-all font-mono text-lg font-bold text-black">
                    {result.entryCode}
                  </dd>
                </div>
              )}
            </dl>
            {result.entryCode && (
              <div className="w-fit border border-[#e2ded5] bg-[#f7f4ec] p-3">
                <EntryQr value={result.entryCode} />
              </div>
            )}
          </div>

          <p className="mt-6 text-xs text-stone-500">
            Vui lòng xuất trình mã QR tại cổng vào đúng khung giờ đã chọn (giờ Việt Nam, UTC+7).
          </p>

          <div className="sota-ticket-no-print mt-6 flex flex-wrap gap-2.5 border-t border-[#e5e5e5] pt-5">
            {history}
            {result.entryCode && (
              <button
                type="button"
                className="gallery-action gallery-action-muted"
                onClick={() => window.print()}
              >
                <Printer className="size-4" aria-hidden="true" />
                In vé
              </button>
            )}
            {result.entryCode && result.visitDate && result.timeSlot && (
              <button
                type="button"
                className="gallery-action gallery-action-muted"
                onClick={downloadCalendar}
              >
                <CalendarPlus className="size-4" aria-hidden="true" />
                Tải lịch tham quan
              </button>
            )}
          </div>
        </section>
      )
    case "failed":
      return (
        <ContentState
          state="error"
          title="Thanh toán VNPay chưa hoàn tất"
          action={
            <div className="flex flex-wrap gap-2">
              <Link href="/dat-ve" className="gallery-action">
                Đặt lại vé
              </Link>
              <Link href="/tai-khoan?tab=tickets" className="gallery-action gallery-action-muted">
                Xem vé của tôi
              </Link>
            </div>
          }
        >
          Đơn vé đã được hủy hoặc quá hạn thanh toán. Bạn có thể đặt lại khung giờ mới.
        </ContentState>
      )
    default:
      return (
        <ContentState
          state={result.stalled ? "empty" : "loading"}
          title={result.stalled ? "VNPay chưa gửi kết quả" : "Đang chờ VNPay xác nhận"}
          action={
            <div className="flex flex-wrap gap-2">
              {refresh}
              {result.stalled && (
                <Link href="/tai-khoan?tab=tickets" className="gallery-action">
                  Xem vé của tôi
                </Link>
              )}
              {!result.expired && (
                <button
                  type="button"
                  className="gallery-action"
                  disabled={opening}
                  onClick={resumePayment}
                >
                  {opening ? "Đang mở VNPay…" : "Tiếp tục tại VNPay"}
                </button>
              )}
              {openingFailed && (
                <p role="alert" className="w-full text-sm text-rose-900">
                  Chưa mở được phiên VNPay. Vui lòng kiểm tra lại trạng thái.
                </p>
              )}
            </div>
          }
        >
          {result.stalled
            ? "Sota đã tự kiểm tra trong khoảng 20 giây nhưng máy chủ chưa nhận thông báo từ VNPay. Nếu bạn đã thanh toán, hãy bấm Kiểm tra lại sau ít phút hoặc xem vé trong Tài khoản."
            : result.expired
              ? "Liên kết đã hết hạn. Máy chủ vẫn chờ kết quả đối soát từ VNPay."
              : "Trạng thái vé và mã QR sẽ cập nhật ngay khi máy chủ nhận xác nhận từ VNPay."}
        </ContentState>
      )
  }
}

function TicketResultContent() {
  const params = useSearchParams()
  const orderId = vnpayOrderId(params.get("order") ?? params.get("vnp_TxnRef"))
  return orderId ? (
    <TicketPaymentResult key={orderId} orderId={orderId} />
  ) : (
    <ContentState
      state="error"
      title="Thiếu mã đơn vé thanh toán VNPay"
      action={
        <Link href="/tai-khoan?tab=tickets" className="gallery-action">
          Xem vé của tôi
        </Link>
      }
    />
  )
}

export default function TicketVnpayResultPage() {
  return (
    <div className="gallery-page sota-workspace">
      <GalleryMasthead title="Kết quả thanh toán vé VNPay" />
      <div className="gallery-wrap py-8 md:py-12">
        <Suspense fallback={<ContentState state="loading" title="Đang mở kết quả…" />}>
          <TicketResultContent />
        </Suspense>
      </div>
    </div>
  )
}
