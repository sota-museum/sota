import { VisitPlanner } from "@/components/booking/visit-planner"
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"

vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}))

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it("links directly to SOTA booking and renders date-specific hours and pricing", async () => {
  vi.setSystemTime(new Date("2026-12-21T15:00Z"))
  render(<VisitPlanner initialMuseum="hang-khong-vu-tru" />)
  expect(screen.getByRole("link", { name: "Đặt vé tham quan" })).toHaveAttribute(
    "href",
    "/dat-ve?museum=hang-khong-vu-tru"
  )
  const date = screen.getByLabelText(/Ngày tham quan/)
  await waitFor(() => expect(date).toHaveValue("2026-12-21"))
  fireEvent.change(date, { target: { value: "2026-12-25" } })
  expect(screen.getByRole("status")).toHaveTextContent("Đóng cửa ngày 25/12")
  fireEvent.click(screen.getByRole("radio", { name: /Lịch sử Tự nhiên/ }))
  expect(screen.getAllByText("Từ 80.000 ₫ · Đặt vé trực tuyến").length).toBeGreaterThan(0)
  expect(screen.getByRole("link", { name: "Đặt vé tham quan" })).toHaveAttribute(
    "href",
    "/dat-ve?museum=lich-su-tu-nhien"
  )
  expect(screen.queryByRole("link", { name: "Thử quy trình đặt vé" })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole("radio", { name: /Hirshhorn/ }))
  expect(screen.getByRole("radio", { name: /Hirshhorn/ })).toBeChecked()
  fireEvent.change(date, { target: { value: "2026-12-21" } })
  expect(screen.getByRole("status")).toHaveTextContent("12:00–17:30")
  fireEvent.change(date, { target: { value: "2026-12-20" } })
  expect(screen.getByRole("status")).toHaveTextContent("Vui lòng chọn ngày hôm nay")

  // the next two weeks as buttons: today first, Christmas closed, and a crowd estimate for an open day
  const days = within(screen.getByRole("group", { name: "Hai tuần tới" })).getAllByRole("button")
  expect(days).toHaveLength(14)
  expect(days[0]).toHaveTextContent("Hôm nay")
  expect(days[4]).toHaveTextContent("Đóng cửa")
  fireEvent.click(days[0])
  expect(days[0]).toHaveAttribute("aria-pressed", "true")
  expect(screen.getByRole("status")).toHaveTextContent("12:00–17:30")
  expect(screen.getByText(/Hôm nay mở lúc 12:00/)).toBeInTheDocument()
  expect(screen.getByRole("img", { name: /Mức đông khách ước tính/ })).toBeInTheDocument()
  fireEvent.click(days[1])
  expect(screen.queryByText(/Hôm nay mở lúc/)).not.toBeInTheDocument()
})

it("defaults to Vietnam today during Vietnam morning hours without marking it invalid", async () => {
  vi.setSystemTime(new Date("2026-12-21T03:00:00Z"))
  render(<VisitPlanner initialMuseum="hang-khong-vu-tru" />)
  const date = screen.getByLabelText(/Ngày tham quan/)
  await waitFor(() => expect(date).toHaveValue("2026-12-21"))
  expect(screen.getByRole("status")).not.toHaveTextContent("Vui lòng chọn ngày hôm nay")
})
