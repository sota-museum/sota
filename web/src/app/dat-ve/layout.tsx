import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = {
  title: "Đặt vé tham quan",
  description: "Chọn bảo tàng, khung giờ và đặt vé điện tử tham quan trực tuyến tại SOTA.",
}

export default function BookingLayout({ children }: { children: ReactNode }) {
  return children
}
