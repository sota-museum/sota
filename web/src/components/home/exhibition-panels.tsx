"use client"

import { type MuseumSlug, museumAccents, museumBySlug } from "@/lib/discovery"
import { ArrowUpRight } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { type CSSProperties, useRef, useState } from "react"
import "./exhibition-panels.css"

type Exhibition = {
  museum: MuseumSlug
  title: string
  text: string
  image: string
  anchor: string
  focus?: string
}

/** One room worth the trip in each of the six museums. */
const exhibitions: Exhibition[] = [
  {
    museum: "lich-su-tu-nhien",
    title: "Hóa thạch và lịch sử sự sống",
    text: "Đi qua các kỷ địa chất, từ những sinh vật biển cổ đại đến thời đại khủng long.",
    image: "/nhm/01.webp",
    anchor: "trien-lam",
  },
  {
    museum: "hang-khong-vu-tru",
    title: "Hành trình đến Mặt Trăng",
    text: "Theo dấu Apollo 11 qua khoang chỉ huy Columbia và những hiện vật của chuyến đổ bộ.",
    image: "/air-space/eagle-return.webp",
    anchor: "apollo-11",
  },
  {
    museum: "lich-su-hoa-ky",
    title: "Lá cờ của quốc ca",
    text: "Lá cờ năm 1814 đã cho ra đời bài Star-Spangled Banner, trong căn phòng giữ ánh sáng rất thấp.",
    image: "/museum-photos/highlights/star-spangled-banner.webp",
    anchor: "trien-lam",
  },
  {
    museum: "phong-tranh-chan-dung",
    title: "Những gương mặt tổng thống",
    text: "Từ bức Lansdowne của Washington đến chân dung Lincoln, mỗi khuôn mặt là một thời kỳ.",
    image: "/museum-photos/highlights/lansdowne.webp",
    focus: "50% 12%",
    anchor: "trien-lam",
  },
  {
    museum: "hirshhorn",
    title: "Vườn điêu khắc",
    text: "Rodin và Henry Moore ngoài trời, ngay bên cạnh National Mall.",
    image: "/museum-photos/highlights/rodin.webp",
    anchor: "trien-lam",
  },
  {
    museum: "nghe-thuat-chau-a",
    title: "Phòng Chim Công",
    text: "Căn phòng ăn phủ xanh lam và vàng của Whistler, nơi hai con công đang đánh nhau.",
    image: "/museum-photos/highlights/peacock-room.webp",
    anchor: "trien-lam",
  },
]

/** Six panels side by side; the one you point at opens. On phones they become a swipeable row. */
export function ExhibitionPanels() {
  const rail = useRef<HTMLUListElement>(null)
  const [position, setPosition] = useState(0)
  function go(index: number) {
    const list = rail.current
    if (!list) return
    const item = list.children[index] as HTMLElement
    if (!item) return
    list.scrollTo({
      left: item.offsetLeft - (list.children[0] as HTMLElement).offsetLeft,
      behavior:
        document.documentElement.hasAttribute("data-sota-still") ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
    })
  }
  const [active, setActive] = useState(0)

  return (
    <>
      <ul
        className="sota-panels"
        ref={rail}
        onScroll={(event) => {
          const list = event.currentTarget
          const step =
            (list.children[1] as HTMLElement).offsetLeft -
            (list.children[0] as HTMLElement).offsetLeft
          if (step)
            setPosition(
              Math.max(0, Math.min(exhibitions.length - 1, Math.round(list.scrollLeft / step)))
            )
        }}
      >
        {exhibitions.map((item, index) => {
          const museum = museumBySlug(item.museum)
          return (
            <li
              key={item.title}
              className="sota-panel"
              data-active={index === active || undefined}
              style={{ "--accent": museumAccents[item.museum].accent } as CSSProperties}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setActive(index)
              }}
            >
              <Link
                href={`${museum.detail}#${item.anchor}`}
                className="sota-panel__link"
                onFocus={() => setActive(index)}
              >
                <span className="sota-panel__photo">
                  <Image
                    src={item.image}
                    alt=""
                    fill
                    sizes="(min-width: 960px) 44vw, 82vw"
                    style={{ objectPosition: item.focus }}
                  />
                </span>
                <span className="sota-panel__spine" aria-hidden="true">
                  {museum.name}
                </span>
                <span className="sota-panel__copy">
                  <span className="sota-panel__museum">{museum.name}</span>
                  <span className="sota-panel__title">{item.title}</span>
                  <span className="sota-panel__text">{item.text}</span>
                  <span className="sota-panel__cta">
                    Xem triển lãm <ArrowUpRight size={17} aria-hidden="true" />
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      <div className="exhibition-steps">
        <button disabled={!position} onClick={() => go(position - 1)} aria-label="Triển lãm trước">
          ←
        </button>
        <span aria-live="polite">
          {position + 1} / {exhibitions.length}
        </span>
        <button
          disabled={position === exhibitions.length - 1}
          onClick={() => go(position + 1)}
          aria-label="Triển lãm tiếp theo"
        >
          →
        </button>
      </div>
    </>
  )
}
