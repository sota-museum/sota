"use client"

import Link from "next/link"
import type { FormEventHandler } from "react"

export function CheckoutForm({
  onSubmit,
  busy,
  submitting,
  hasChanges,
  error,
  subtotal,
  shippingFee,
  formatTotal,
  sandboxAvailable,
}: {
  onSubmit: FormEventHandler<HTMLFormElement>
  busy: boolean
  submitting: boolean
  hasChanges: boolean
  error: string
  subtotal: number
  shippingFee: number
  formatTotal: (amount: number) => string
  sandboxAvailable: boolean
}) {
  return (
    <form
      onSubmit={onSubmit}
      className="gallery-sheet relative !bg-[#f7f7f5] p-5 sm:p-7 lg:sticky lg:top-24"
    >
      <h2 className="font-heading text-3xl font-semibold text-black">Thông tin giao hàng</h2>
      <p className="mt-2 text-sm text-stone-700">
        Điền thông tin người nhận để hoàn tất đơn hàng lưu niệm từ cửa hàng bảo tàng.
      </p>
      <fieldset disabled={busy} className="mt-5 min-w-0 space-y-4">
        <label className="grid gap-1.5 text-sm font-semibold">
          Họ và tên
          <input
            name="name"
            autoComplete="name"
            required
            className="gallery-control w-full px-3 text-base font-normal"
          />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          Số điện thoại
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            className="gallery-control w-full px-3 text-base font-normal"
          />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          Địa chỉ giao hàng
          <textarea
            name="address"
            autoComplete="street-address"
            rows={2}
            required
            className="gallery-control w-full p-3 text-base font-normal"
          />
        </label>
      </fieldset>
      <dl className="mt-6 space-y-2 border-t border-[#e5e5e5] pt-4">
        <div className="flex justify-between gap-3">
          <dt>Tạm tính</dt>
          <dd className="tabular-nums">{formatTotal(subtotal)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Phí vận chuyển</dt>
          <dd className="tabular-nums">{formatTotal(shippingFee)}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-3 border-t border-[#e5e5e5] pt-3 text-lg font-semibold text-black">
          <dt>Tổng thanh toán</dt>
          <dd className="tabular-nums">{formatTotal(subtotal + shippingFee)}</dd>
        </div>
      </dl>
      {error && (
        <p
          role="alert"
          className="mt-4 border-l-2 border-[#c81e1e] bg-rose-50 p-3 text-sm text-rose-900"
        >
          {error}{" "}
          {error.includes("đăng nhập") && (
            <Link href="/dang-nhap?next=%2Fgio-hang" className="font-semibold underline">
              Đăng nhập
            </Link>
          )}
        </p>
      )}
      {hasChanges && (
        <p className="mt-3 text-sm text-stone-700">
          Cập nhật hoặc bỏ các vật phẩm được đánh dấu trong giỏ để tiếp tục.
        </p>
      )}
      {sandboxAvailable && (
        <div className="mt-5 border border-[#d7d7d7] bg-white p-3.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex shrink-0 items-center bg-[#08162b] px-2 py-1 font-mono text-[11px] font-bold tracking-wider text-[#d4af37]">
              VNPAY
            </span>
            <p className="text-xs font-semibold text-black">VNPay QR · ATM nội địa · Thẻ quốc tế</p>
          </div>
          <p className="mt-1.5 text-xs text-stone-500">
            Bảo mật HMAC-SHA512 · Phiên thanh toán giữ trong 15 phút
          </p>
        </div>
      )}
      {sandboxAvailable ? (
        <>
          <button
            type="submit"
            name="payment"
            value="vnpay"
            disabled={busy || hasChanges}
            className="gallery-action mt-4 min-h-12 w-full disabled:opacity-60"
          >
            {submitting ? "Đang chuyển VNPay…" : "Thanh toán qua VNPay"}
          </button>
          <button
            type="submit"
            name="payment"
            value="simulation"
            disabled={busy || hasChanges}
            className="gallery-action gallery-action-muted mt-2 min-h-12 w-full disabled:opacity-60"
          >
            {submitting ? "Đang xác nhận…" : "Xác nhận đặt hàng"}
          </button>
        </>
      ) : (
        <button
          type="submit"
          name="payment"
          value="simulation"
          disabled={busy || hasChanges}
          className="gallery-action mt-5 min-h-12 w-full disabled:opacity-60"
        >
          {submitting ? "Đang xác nhận…" : "Xác nhận đặt hàng"}
        </button>
      )}
    </form>
  )
}
