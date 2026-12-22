const RETURN_PATH = "/gio-hang/ket-qua-vnpay"
const DRAFT_KEY = "sota_vnpay_checkout"
const TICKET_RETURN_PATH = "/dat-ve/ket-qua-vnpay"
const TICKET_DRAFT_KEY = "sota_vnpay_ticket"

type VnpayDraft = { fingerprint: string; cartId: string; orderId?: string }
export type TicketVnpayDraft = { fingerprint: string; orderId: string }

export function readVnpayDraft(): VnpayDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const draft = JSON.parse(raw) as Partial<VnpayDraft> | null
    if (!draft || typeof draft.fingerprint !== "string" || typeof draft.cartId !== "string")
      return null
    return {
      fingerprint: draft.fingerprint,
      cartId: draft.cartId,
      orderId: vnpayOrderId(draft.orderId ?? null) ?? undefined,
    }
  } catch {
    return null
  }
}

export function saveVnpayDraft(draft: VnpayDraft | null) {
  try {
    if (draft) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    else sessionStorage.removeItem(DRAFT_KEY)
  } catch {
    // Session storage can be disabled while checkout still works.
  }
}

export function readTicketVnpayDraft(): TicketVnpayDraft | null {
  try {
    const raw = sessionStorage.getItem(TICKET_DRAFT_KEY)
    if (!raw) return null
    const draft = JSON.parse(raw) as Partial<TicketVnpayDraft> | null
    const orderId = vnpayOrderId(draft?.orderId ?? null)
    if (!draft || typeof draft.fingerprint !== "string" || !orderId) return null
    return { fingerprint: draft.fingerprint, orderId }
  } catch {
    return null
  }
}

export function saveTicketVnpayDraft(draft: TicketVnpayDraft | null) {
  try {
    if (draft) sessionStorage.setItem(TICKET_DRAFT_KEY, JSON.stringify(draft))
    else sessionStorage.removeItem(TICKET_DRAFT_KEY)
  } catch {
    // Session storage can be disabled while checkout still works.
  }
}

export function cartFingerprint(items: { productId: string; price: number; qty: number }[]) {
  return items
    .map(({ productId, price, qty }) => `${productId}:${price}:${qty}`)
    .sort()
    .join(",")
}

export function ticketFingerprint(input: {
  museumId: string
  date: string
  slot: string
  items: { id: string; qty: number }[]
  total: number
}) {
  const lines = input.items
    .map(({ id, qty }) => `${id}:${qty}`)
    .sort()
    .join(",")
  return `${input.museumId}|${input.date}|${input.slot}|${input.total.toFixed(2)}|${lines}`
}

export function vnpayOrderId(reference: string | null) {
  const parts =
    /^([a-f0-9]{8})-?([a-f0-9]{4})-?([a-f0-9]{4})-?([a-f0-9]{4})-?([a-f0-9]{12})$/i.exec(
      reference ?? ""
    )
  return parts ? parts.slice(1).join("-").toLowerCase() : null
}

export function vnpayResultHref(orderId: string) {
  return `${RETURN_PATH}?order=${encodeURIComponent(orderId)}`
}

export function ticketVnpayResultHref(orderId: string) {
  return `${TICKET_RETURN_PATH}?order=${encodeURIComponent(orderId)}`
}

const SANDBOX_PAYMENT_ORIGINS = new Set([
  "https://sandbox.vnpayment.vn",
  "https://sandbox.vnpaytest.vn",
])

export function isSandboxPaymentUrl(value: string) {
  try {
    const url = new URL(value)
    return (
      SANDBOX_PAYMENT_ORIGINS.has(url.origin) &&
      url.pathname === "/paymentv2/vpcpay.html" &&
      !url.username &&
      !url.password
    )
  } catch {
    return false
  }
}
