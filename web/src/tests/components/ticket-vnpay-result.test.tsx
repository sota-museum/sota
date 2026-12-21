import TicketVnpayResultPage from "@/app/dat-ve/ket-qua-vnpay/page"
import { readTicketVnpayDraft, saveTicketVnpayDraft } from "@/lib/vnpay-checkout"
// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ get: vi.fn(), link: vi.fn(), museums: vi.fn() }))
const id = "ec90895e-efa1-4f6a-8f88-63c340e4de61"

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))
vi.mock("@/lib/api/client", () => ({
  ApiClientError: class extends Error {
    status = 401
  },
  api: {
    museums: { list: mocks.museums },
    ticketOrders: { get: mocks.get, vnpayLink: mocks.link },
  },
}))

function open(query = `?vnp_TxnRef=${id.replaceAll("-", "")}&vnp_ResponseCode=00`) {
  window.history.replaceState(null, "", `/dat-ve/ket-qua-vnpay${query}`)
  render(<TicketVnpayResultPage />)
}

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

it("polls an unpaid ticket order, validates resume link, and renders the QR pass once paid", async () => {
  saveTicketVnpayDraft({ fingerprint: "m1|2026-12-22|11:00-13:00|80000.00|t1:1", orderId: id })
  mocks.museums.mockResolvedValue({
    data: [{ id: "m1", slug: "national-air-and-space-museum", name: "Air and Space" }],
  })
  mocks.get.mockResolvedValueOnce({
    data: {
      order: {
        id,
        museum_id: "m1",
        visit_date: "2026-12-22",
        time_slot: "11:00-13:00",
        total_amount: "80000.00",
        entry_code: null,
        payment_method: "vnpay_sandbox",
        payment_status: "unpaid",
      },
      invoice: null,
    },
  })
  mocks.link.mockResolvedValue({ data: { payment_url: "https://invalid.example/payment" } })
  mocks.get.mockResolvedValueOnce({
    data: {
      order: {
        id,
        museum_id: "m1",
        visit_date: "2026-12-22",
        time_slot: "11:00-13:00",
        total_amount: "80000.00",
        entry_code: "ENT-VNPAY-1",
        payment_method: "vnpay_sandbox",
        payment_status: "paid",
      },
      invoice: { invoice_number: "TKT-VNPAY-1" },
    },
  })
  URL.createObjectURL = vi.fn(() => "blob:ticket")
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
  vi.spyOn(window, "print").mockImplementation(() => {})

  open()
  expect(await screen.findByText("Đang chờ VNPay xác nhận")).toBeInTheDocument()
  fireEvent.click(screen.getByRole("button", { name: "Tiếp tục tại VNPay" }))
  expect(await screen.findByRole("alert")).toHaveTextContent("Chưa mở được phiên")

  fireEvent.click(screen.getByRole("button", { name: "Kiểm tra lại" }))
  expect(await screen.findByText("Thanh toán VNPay thành công")).toBeInTheDocument()
  expect(screen.getByText(/TKT-VNPAY-1/)).toBeInTheDocument()
  expect(screen.getByText("ENT-VNPAY-1")).toBeInTheDocument()
  expect(screen.getByText("Bảo tàng Hàng không và Vũ trụ")).toBeInTheDocument()

  fireEvent.click(screen.getByRole("button", { name: "Tải lịch tham quan" }))
  expect(URL.createObjectURL).toHaveBeenCalled()
  fireEvent.click(screen.getByRole("button", { name: "In vé" }))
  expect(window.print).toHaveBeenCalled()
  await waitFor(() => expect(readTicketVnpayDraft()).toBeNull())
})

it("stops checking after about 20 seconds and explains next steps", async () => {
  vi.useFakeTimers()
  try {
    mocks.get.mockResolvedValue({
      data: {
        order: { id, payment_method: "vnpay_sandbox", payment_status: "unpaid" },
      },
    })
    open()
    for (let i = 0; i < 12; i += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2500)
      })
    }
    expect(mocks.get).toHaveBeenCalledTimes(10)
    expect(screen.getByText("VNPay chưa gửi kết quả")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Xem vé của tôi" })).toHaveAttribute(
      "href",
      "/tai-khoan?tab=tickets"
    )
  } finally {
    vi.useRealTimers()
  }
})

it("shows a failed payment state and clears the pending ticket draft", async () => {
  saveTicketVnpayDraft({ fingerprint: "m1|2026-12-22|11:00-13:00|80000.00|t1:1", orderId: id })
  mocks.get.mockResolvedValue({
    data: {
      order: { id, payment_method: "vnpay_sandbox", payment_status: "failed" },
    },
  })
  open()
  expect(await screen.findByRole("alert")).toHaveTextContent("Thanh toán VNPay chưa hoàn tất")
  expect(screen.getByRole("link", { name: "Đặt lại vé" })).toHaveAttribute("href", "/dat-ve")
  await waitFor(() => expect(readTicketVnpayDraft()).toBeNull())
})

it("rejects missing references and non-VNPay ticket orders", async () => {
  open("?order=invalid")
  expect(screen.getByRole("alert")).toHaveTextContent("Thiếu mã đơn vé thanh toán VNPay")
  expect(mocks.get).not.toHaveBeenCalled()
  cleanup()
  mocks.get.mockResolvedValue({
    data: {
      order: { id, payment_method: "simulation", payment_status: "paid" },
    },
  })
  open(`?order=${id}`)
  expect(await screen.findByRole("alert")).toHaveTextContent("Chưa xem được trạng thái vé")
})

