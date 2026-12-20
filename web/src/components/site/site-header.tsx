"use client"

import { MemberMenu } from "@/components/account/member"
import { Menu, Ticket, X } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { CartIcon } from "./cart-icon"
import { MuseumMark } from "./museum-mark"
import { ACCOUNT_LINK, CART_LINK, NAV, VISIT_LINK, isNavCurrent } from "./nav"
import { type SearchItem, SiteSearch } from "./site-search"

/** The shop takes a moment to answer: start asking while the visitor is still reaching for its link. */
function warmShop() {
  void import("@/lib/shop-warmup").then(({ warmShopCatalog }) => warmShopCatalog()).catch(() => {})
}

export function SiteHeader({ collectionIndex = [] }: { collectionIndex?: SearchItem[] }) {
  const pathname = usePathname()
  const [openedOn, setOpenedOn] = useState<string | null>(null)
  const root = useRef<HTMLElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const menuOpen = openedOn === pathname

  useEffect(() => {
    if (!menuOpen) return
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpenedOn(null)
    }
    document.addEventListener("pointerdown", closeOutside)
    return () => document.removeEventListener("pointerdown", closeOutside)
  }, [menuOpen])

  if (pathname.startsWith("/admin")) return null

  const closeMenu = () => setOpenedOn(null)
  const current = (href: string) => (isNavCurrent(pathname, href) ? "page" : undefined)

  return (
    <header
      ref={root}
      className="sota-header"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) closeMenu()
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && menuOpen) {
          closeMenu()
          menuButton.current?.focus()
        }
      }}
    >
      <div className="wrap gallery-wrap sota-header-bar">
        <Link href="/" className="sota-wordmark" aria-label="Sota — Trang chủ" onClick={closeMenu}>
          <MuseumMark />
          Sota
        </Link>
        <button
          ref={menuButton}
          type="button"
          className="sota-menu-toggle"
          aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
          aria-controls="site-navigation"
          aria-expanded={menuOpen}
          onClick={() => setOpenedOn(menuOpen ? null : pathname)}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <nav
          className="sota-nav"
          id="site-navigation"
          data-open={menuOpen}
          aria-label="Điều hướng chính"
        >
          {[
            { href: "/", label: "Trang chủ" },
            NAV[0],
            { href: "/#trien-lam", label: "Triển lãm" },
            ...NAV.slice(1),
          ].map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="sota-nav-link"
              aria-current={current(href)}
              onClick={closeMenu}
              onPointerEnter={href === "/cua-hang" ? warmShop : undefined}
              onFocus={href === "/cua-hang" ? warmShop : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <SiteSearch onOpen={closeMenu} collectionIndex={collectionIndex} />
        <div className="sota-utilities">
          <CartIcon current={Boolean(current(CART_LINK.href))} onNavigate={closeMenu} />
          <MemberMenu current={Boolean(current(ACCOUNT_LINK.href))} close={closeMenu} />
        </div>
        <Link
          href={VISIT_LINK.href}
          className="gallery-action sota-ticket-link"
          aria-current={current(VISIT_LINK.href)}
          onClick={closeMenu}
        >
          <Ticket size={18} aria-hidden="true" />
          {VISIT_LINK.label}
        </Link>
      </div>
    </header>
  )
}
