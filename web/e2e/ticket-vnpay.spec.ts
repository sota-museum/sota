import { expect, test } from "@playwright/test"

const orderId = "ec90895e-efa1-4f6a-8f88-63c340e4de61"
const reference = orderId.replaceAll("-", "")
const gateway = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"

test("starts VNPay ticket checkout and displays the QR pass after confirmation", async ({
  page,
}) => {
  test.skip(
    process.env.NEXT_PUBLIC_VNPAY_SANDBOX_ENABLED !== "true",
    "Requires the sandbox-enabled frontend build"
  )
  await page.clock.setFixedTime(new Date("2026-12-21T03:00:00Z"))
  await page.route(`${gateway}**`, (route) =>
    route.fulfill({ body: "VNPay Ticket fixture", contentType: "text/html" })
  )

  let paid = false
  let submitted = 0
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request()
    const method = request.method()
    const path = new URL(request.url()).pathname
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "content-type,authorization",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    }
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers })
    if (path === "/api/v1/museums") {
      return route.fulfill({
        headers,
        json: {
          data: [
            {
              id: "museum-1",
              slug: "national-museum-of-natural-history",
              name: "National Museum of Natural History",
            },
          ],
        },
      })
    }
    if (path.endsWith("/ticket-types")) {
      return route.fulfill({
        headers,
        json: {
          data: [{ id: "tier-1", name: "Vé tiêu chuẩn", price: "80000.00", is_available: true }],
        },
      })
    }
    if (path === "/api/v1/ticket-orders/vnpay-checkout" && method === "POST") {
      expect(request.postDataJSON()).toMatchObject({
        museum_id: "museum-1",
        expected_total: "80000.00",
      })
      submitted += 1
      return route.fulfill({
        headers,
        json: { data: { order_id: orderId, payment_url: `${gateway}?vnp_TxnRef=${reference}` } },
      })
    }
    if (path.endsWith(`/ticket-orders/${orderId}`)) {
      return route.fulfill({
        headers,
        json: {
          data: {
            order: {
              id: orderId,
              museum_id: "museum-1",
              visit_date: "2026-12-21",
              time_slot: "11:00-13:00",
              total_amount: "80000.00",
              entry_code: paid ? "ENT-SANDBOX-1" : null,
              payment_method: "vnpay_sandbox",
              payment_status: paid ? "paid" : "unpaid",
            },
            invoice: paid ? { invoice_number: "TKT-SANDBOX-1" } : null,
          },
        },
      })
    }
    return route.fallback()
  })

  const returnUrl = new URL(
    `/dat-ve/ket-qua-vnpay?vnp_TxnRef=${reference}&vnp_ResponseCode=00`,
    test.info().project.use.baseURL
  )
  await page.goto("/dat-ve?museum=lich-su-tu-nhien")
  await page
    .getByRole("button", { name: "Chọn ngày và giờ" })
    .filter({ visible: true })
    .first()
    .click()
  await page
    .getByRole("region", { name: "Chọn ngày và khung giờ" })
    .getByRole("button", { name: "11:00-13:00" })
    .click()
  await page.getByRole("button", { name: "Chọn loại vé" }).filter({ visible: true }).first().click()
  await expect(page.getByText("Phương thức thanh toán")).toBeVisible()
  await page
    .getByRole("button", { name: "Thanh toán qua VNPay" })
    .filter({ visible: true })
    .first()
    .click()
  await expect(page).toHaveURL(new RegExp(`vnp_TxnRef=${reference}`))
  await expect(page.getByText("VNPay Ticket fixture")).toBeVisible()

  await page.goto(returnUrl.href)
  await expect(page.getByText("Đang chờ VNPay xác nhận")).toBeVisible()
  expect(submitted).toBe(1)

  paid = true
  await page.getByRole("button", { name: "Kiểm tra lại" }).click()
  await expect(page.getByText("Thanh toán VNPay thành công")).toBeVisible()
  await expect(page.getByText(/TKT-SANDBOX-1/)).toBeVisible()
  await expect(page.getByText("ENT-SANDBOX-1")).toBeVisible()
})

