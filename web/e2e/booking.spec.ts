import { expect, test } from "@playwright/test"

test("renders the primary booking flow with live museum selection and no external redirect", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-21T03:00:00Z"))
  await page.route("**/api/v1/**", async (route) => {
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "content-type,authorization",
    }
    const path = new URL(route.request().url()).pathname
    if (path === "/api/v1/museums") {
      return route.fulfill({
        headers,
        json: {
          data: [
            {
              id: "museum-air",
              slug: "national-air-and-space-museum",
              name: "National Air and Space Museum",
            },
            {
              id: "museum-nhm",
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
          data: [
            {
              id: "tier-1",
              name: "Vé tham quan tiêu chuẩn",
              price: "90000.00",
              is_available: true,
            },
          ],
        },
      })
    }
    return route.fallback()
  })

  await page.goto("/dat-ve?museum=hang-khong-vu-tru")
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Đặt vé tham quan")
  await expect(page.getByRole("button", { name: /Hàng không và Vũ trụ/ })).toHaveAttribute(
    "aria-pressed",
    "true"
  )
  await expect(page.locator('.sota-bk-root a[href*="si.edu"]')).toHaveCount(0)
  await page
    .getByRole("button", { name: "Chọn ngày và giờ" })
    .filter({ visible: true })
    .first()
    .click()
  const dateInput = page.getByLabel(/Hoặc chọn ngày khác/)
  await dateInput.fill("2026-12-25")
  await expect(page.getByRole("status").filter({ hasText: "đóng cửa ngày 25/12" })).toBeVisible()
  await dateInput.fill("2026-12-21")
  await expect(page.getByRole("button", { name: "11:00-13:00" })).toBeVisible()
})

test("restores an API-backed booking with live VND pricing after returning from sign-in", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-21T03:00:00Z"))
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "content-type,authorization",
    }
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers })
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
    if (path === "/api/v1/ticket-orders" && request.method() === "POST") {
      return route.fulfill({
        status: 401,
        headers,
        json: { error: { code: "unauthorized", message: "Login required" } },
      })
    }
    return route.fallback()
  })

  await page.goto("/dat-ve?museum=lich-su-tu-nhien")
  await page
    .getByRole("button", { name: "Chọn ngày và giờ" })
    .filter({ visible: true })
    .first()
    .click()
  const schedule = page.getByRole("region", { name: "Chọn ngày và khung giờ" })
  await expect(schedule.getByRole("button", { name: "09:00-11:00" })).toHaveCount(0)
  await schedule.getByRole("button", { name: "11:00-13:00" }).click()
  await page.getByRole("button", { name: "Chọn loại vé" }).filter({ visible: true }).first().click()
  await expect(page.getByText(/80\.000\s*₫/).first()).toBeVisible()
  await page.getByRole("button", { name: "Tăng Vé tiêu chuẩn" }).click()
  const confirm = page
    .getByRole("button", { name: /Xác nhận đặt vé|Hoàn tất đặt vé/ })
    .filter({ visible: true })
    .first()
  await confirm.click()
  const signIn = page.getByRole("link", { name: /Đăng nhập ngay/ })
  await expect(signIn).toBeVisible()
  const next = new URL((await signIn.getAttribute("href"))!, page.url()).searchParams.get("next")
  expect(next).toBe("/dat-ve?resume=1")
  await signIn.click()
  await expect(page).toHaveURL(/\/dang-nhap\?next=/)
  // Reproduce the return navigation without creating a user or a real order.
  await page.goto(next!)
  await expect(page.getByText(/Đã khôi phục lựa chọn/)).toBeVisible()
  const preview = page.getByRole("complementary", { name: "Bản xem trước vé điện tử" })
  await expect(preview.getByText("11:00-13:00")).toBeVisible()
  await expect(preview.getByText("2 khách")).toBeVisible()
  await expect(preview.getByText(/160\.000\s*₫/).first()).toBeVisible()
  await expect(confirm).toBeEnabled()
})
