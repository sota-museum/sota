"use client"

import { EntryQr } from "@/components/site/entry-qr"
import { GalleryDialog } from "@/components/site/gallery-dialog"
import { buildVisitIcsContent, formatVisitDate } from "@/lib/booking-utils"
import {
  type DeviceOrder,
  type DeviceTicket,
  clearDeviceHistory,
  readDeviceOrders,
  readDeviceTickets,
  subscribeDeviceHistory,
} from "@/lib/device-history"
import { formatPrice } from "@/lib/mock-data"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"

export function DeviceDemoHistory({ hideWhenEmpty = false }: { hideWhenEmpty?: boolean }) {
  const params = useSearchParams()
  const ordersSelected = params.get("tab") === "orders"
  const [history, setHistory] = useState<{ tickets: DeviceTicket[]; orders: DeviceOrder[] }>()
  const [ticket, setTicket] = useState<DeviceTicket>()
  const [order, setOrder] = useState<DeviceOrder>()
  const ticketDialog = useRef<HTMLDialogElement>(null)
  const orderDialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const update = () => setHistory({ tickets: readDeviceTickets(), orders: readDeviceOrders() })
    queueMicrotask(update)
    return subscribeDeviceHistory(update)
  }, [])

  const hasRecords = Boolean(history && (history.tickets.length > 0 || history.orders.length > 0))
  if (hideWhenEmpty && !hasRecords) return null

  function downloadCalendar() {
    if (!ticket) return
    const content = buildVisitIcsContent({
      museumName: ticket.museum,
      address: "",
      date: ticket.date,
      slot: ticket.time,
      code: ticket.code,
    })
    const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = `sota-ticket-${ticket.code}.ics`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function renderHistory() {
    if (!history) return <p role="status">Đang đọc lịch sử trên thiết bị…</p>
    if (ordersSelected) {
      if (!history.orders.length)
        return <p role="status">Chưa có đơn hàng nào lưu trên thiết bị này.</p>
      return (
        <ul className="grid gap-3">
          {[...history.orders].reverse().map((item) => (
            <li
              key={item.id}
              className="gallery-sheet flex flex-wrap items-center justify-between gap-4 p-5"
            >
              <div>
                <p className="break-all font-mono font-semibold">{item.id}</p>
                <p className="mt-1 text-sm text-stone-600">
                  {item.items.length} loại vật phẩm · {formatPrice(item.total)}
                </p>
              </div>
              <button
                type="button"
                className="gallery-action gallery-action-muted"
                onClick={() => {
                  setOrder(item)
                  orderDialog.current?.showModal()
                }}
              >
                Xem đơn {item.id}
              </button>
            </li>
          ))}
        </ul>
      )
    }
    if (!history.tickets.length) return <p role="status">Chưa có vé nào lưu trên thiết bị này.</p>
    return (
      <ul className="grid gap-3">
        {[...history.tickets].reverse().map((item) => (
          <li
            key={item.code}
            className="gallery-sheet flex flex-wrap items-center justify-between gap-4 p-5"
          >
            <div>
              <p className="font-heading text-xl font-semibold">{item.museum}</p>
              <p className="mt-1 text-sm text-stone-600">
                {formatVisitDate(item.date)} · {item.time} · {item.adults + item.children} khách
              </p>
              <p className="mt-1 font-mono text-sm">{item.code}</p>
            </div>
            <button
              type="button"
              className="gallery-action gallery-action-muted"
              onClick={() => {
                setTicket(item)
                ticketDialog.current?.showModal()
              }}
            >
              Xem vé {item.code}
            </button>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section
      id="luu-tren-thiet-bi"
      className="scroll-mt-24 border-t border-[#e2ded5] bg-[#f7f4ec] py-10 text-[#0a0a0a]"
      aria-labelledby="device-history-title"
    >
      <style>{`@media print {
        body:has(dialog[open] .sota-device-ticket-print) > * { visibility: hidden; }
        body:has(dialog[open] .sota-device-ticket-print) #main-content { height: 0; min-height: 0; padding: 0; }
        body:has(dialog[open] .sota-device-ticket-print) :is(.sota-header, .sota-footer) { display: none; }
        dialog[open]:has(.sota-device-ticket-print) { visibility: visible; position: fixed; inset: 0; margin: 0; width: 100%; max-height: none; border: 0; }
        dialog[open]:has(.sota-device-ticket-print) .sota-dialog-head, .sota-device-ticket-print button { display: none; }
        .sota-device-ticket-print, .sota-device-ticket-print * { visibility: visible; }
      }`}</style>
      <div className="gallery-wrap">
        <div className="border border-[#e2ded5] bg-white p-6 shadow-sm sm:p-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9a7820]">
            Tra cứu khách vãng lai
          </p>
          <h2
            id="device-history-title"
            className="mt-1 font-heading text-3xl font-semibold text-[#08162b]"
          >
            Tra cứu nhanh trên trình duyệt
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-stone-600">
            Các vé tham quan và đơn hàng đặt không cần đăng nhập trên thiết bị này. Đăng nhập tài
            khoản SOTA để đồng bộ trên mọi thiết bị.
          </p>
          <nav
            aria-label="Lịch sử lưu trên thiết bị"
            className="my-5 flex flex-wrap items-center gap-2"
          >
            <Link
              href="/tai-khoan?tab=tickets#luu-tren-thiet-bi"
              aria-current={!ordersSelected ? "page" : undefined}
              className={`gallery-action${ordersSelected ? " gallery-action-muted" : ""}`}
            >
              Vé trên thiết bị ({history?.tickets.length ?? 0})
            </Link>
            <Link
              href="/tai-khoan?tab=orders#luu-tren-thiet-bi"
              aria-current={ordersSelected ? "page" : undefined}
              className={`gallery-action${ordersSelected ? "" : " gallery-action-muted"}`}
            >
              Đơn trên thiết bị ({history?.orders.length ?? 0})
            </Link>
            {hasRecords && (
              <button
                type="button"
                className="ml-auto inline-flex min-h-10 cursor-pointer items-center text-xs font-semibold text-stone-500 underline underline-offset-4 transition-colors hover:text-[#c81e1e]"
                onClick={() => clearDeviceHistory()}
              >
                Xóa lịch sử trình duyệt
              </button>
            )}
          </nav>
          {renderHistory()}
        </div>
      </div>
      <GalleryDialog dialogRef={ticketDialog} title="Vé tham quan trên thiết bị">
        {ticket && (
          <div className="sota-device-ticket-print space-y-4 text-black">
            <p>
              {ticket.museum} · {formatVisitDate(ticket.date)} · {ticket.time}
            </p>
            <p className="text-sm">
              {ticket.adults} người lớn · {ticket.children} trẻ em
            </p>
            <EntryQr value={ticket.code} />
            <p className="break-all font-mono">{ticket.code}</p>
            <p className="text-sm text-stone-600">Mã QR vào cổng SOTA.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="gallery-action" onClick={() => window.print()}>
                In vé
              </button>
              <button
                type="button"
                className="gallery-action gallery-action-muted"
                onClick={downloadCalendar}
              >
                Tải lịch tham quan
              </button>
            </div>
          </div>
        )}
      </GalleryDialog>
      <GalleryDialog dialogRef={orderDialog} title="Đơn hàng trên thiết bị">
        {order && (
          <div className="space-y-3 text-black">
            <p className="break-all font-mono">{order.id}</p>
            <ul className="divide-y divide-stone-200">
              {order.items.map((item) => (
                <li key={item.productId} className="flex justify-between gap-3 py-3">
                  <span>
                    {item.name} × {item.qty}
                  </span>
                  <span>{formatPrice(item.price * item.qty)}</span>
                </li>
              ))}
            </ul>
            <p className="font-semibold">Tổng thanh toán · {formatPrice(order.total)}</p>
            <p className="text-sm text-stone-600">
              Người nhận · {order.name} · {order.address}
            </p>
          </div>
        )}
      </GalleryDialog>
    </section>
  )
}
