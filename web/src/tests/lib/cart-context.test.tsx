// @vitest-environment jsdom
import { CartProvider, useCart } from "@/lib/cart-context"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { StrictMode, useEffect, useRef } from "react"
import { afterEach, beforeEach, expect, it } from "vitest"

const SAMPLE_ITEM = {
  productId: "p1",
  name: "Áo",
  price: 100000,
  image: "/a.webp",
  qty: 1,
  inventory: 50,
}

function Probe() {
  const { items, totalQty, hydrated } = useCart()
  return (
    <div>
      <span data-testid="hydrated">{String(hydrated)}</span>
      <span data-testid="total">{totalQty}</span>
      <span data-testid="qty">{items[0]?.qty ?? 0}</span>
    </div>
  )
}

function EarlyAddProbe() {
  const { items, totalQty, hydrated, addItem } = useCart()
  const added = useRef(false)
  useEffect(() => {
    if (added.current) return
    added.current = true
    addItem(
      {
        productId: SAMPLE_ITEM.productId,
        name: SAMPLE_ITEM.name,
        price: SAMPLE_ITEM.price,
        image: SAMPLE_ITEM.image,
        inventory: SAMPLE_ITEM.inventory,
      },
      1
    )
  }, [addItem])
  return (
    <div>
      <span data-testid="hydrated">{String(hydrated)}</span>
      <span data-testid="total">{totalQty}</span>
      <span data-testid="qty">{items[0]?.qty ?? 0}</span>
      <button
        type="button"
        onClick={() =>
          addItem(
            {
              productId: SAMPLE_ITEM.productId,
              name: SAMPLE_ITEM.name,
              price: SAMPLE_ITEM.price,
              image: SAMPLE_ITEM.image,
              inventory: SAMPLE_ITEM.inventory,
            },
            1
          )
        }
      >
        Thêm
      </button>
    </div>
  )
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  cleanup()
})

it("does not double cart quantities under React StrictMode", async () => {
  localStorage.setItem("sota_cart", JSON.stringify([SAMPLE_ITEM]))

  render(
    <StrictMode>
      <CartProvider>
        <Probe />
      </CartProvider>
    </StrictMode>
  )

  await waitFor(() => expect(screen.getByTestId("hydrated")).toHaveTextContent("true"))
  expect(screen.getByTestId("total")).toHaveTextContent("1")
  expect(screen.getByTestId("qty")).toHaveTextContent("1")
  expect(JSON.parse(localStorage.getItem("sota_cart") ?? "[]")[0]?.qty).toBe(1)
})

it("merges an item added before hydration cleanly once under React StrictMode", async () => {
  localStorage.setItem("sota_cart", JSON.stringify([SAMPLE_ITEM]))

  render(
    <StrictMode>
      <CartProvider>
        <EarlyAddProbe />
      </CartProvider>
    </StrictMode>
  )

  await waitFor(() => expect(screen.getByTestId("hydrated")).toHaveTextContent("true"))
  expect(screen.getByTestId("total")).toHaveTextContent("2")
  expect(screen.getByTestId("qty")).toHaveTextContent("2")
  expect(JSON.parse(localStorage.getItem("sota_cart") ?? "[]")[0]?.qty).toBe(2)

  fireEvent.click(screen.getByRole("button", { name: "Thêm" }))
  expect(screen.getByTestId("total")).toHaveTextContent("3")
  expect(JSON.parse(localStorage.getItem("sota_cart") ?? "[]")[0]?.qty).toBe(3)
})
