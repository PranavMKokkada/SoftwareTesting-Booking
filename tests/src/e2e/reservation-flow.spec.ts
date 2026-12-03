import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "../support/browser-fixture.js";
import { searchDates } from "../support/api.js";
import type { RoomFixture } from "../support/inventory-fixture.js";

async function capture(page: import("@playwright/test").Page, testInfo: import("@playwright/test").TestInfo, name: string): Promise<void> {
  const path = testInfo.outputPath(name);
  await page.screenshot({ path, fullPage: true });
  await testInfo.attach(name, { path, contentType: "image/png" });
}

function searchURL(fixture: RoomFixture): string {
  const query = new URLSearchParams({
    city: "Bengaluru",
    checkIn: fixture.checkIn,
    checkOut: fixture.checkOut,
    guests: "1",
    rooms: "1",
    sort: "price_asc"
  });
  return `/search?${query.toString()}`;
}

function fixtureDetailsLink(page: import("@playwright/test").Page, fixture: RoomFixture) {
  return page.getByRole("article").filter({ hasText: fixture.hotelName }).getByRole("link", { name: /^View .* details/ });
}

async function submitRegistrationForm(
  page: import("@playwright/test").Page,
  nameValue: string,
  emailValue: string,
  passwordValue: string
): Promise<void> {
  const createButton = page.getByRole("button", { name: "Create account" });
  await createButton.click();
  await expect(page.getByRole("alert").filter({ hasText: "Check the submitted fields." })).toBeVisible();

  const name = page.getByLabel("Name");
  const email = page.getByLabel("Email");
  const password = page.getByLabel("Password");
  await name.fill(nameValue);
  await expect(name).toHaveValue(nameValue);
  await email.fill(emailValue);
  await expect(email).toHaveValue(emailValue);
  await password.fill(passwordValue);
  await expect(password).toHaveValue(passwordValue);

  const requestPromise = page.waitForRequest((request) =>
    request.method() === "POST" && new URL(request.url()).pathname.endsWith("/api/v1/auth/register")
  );
  const responsePromise = page.waitForResponse((response) =>
    response.request().method() === "POST" && new URL(response.url()).pathname.endsWith("/api/v1/auth/register")
  );
  await createButton.click();
  const [request, response] = await Promise.all([requestPromise, responsePromise]);
  expect(request.postDataJSON()).toMatchObject({ name: nameValue, email: emailValue });
  expect(response.status()).toBe(201);
}

async function submitLoginForm(
  page: import("@playwright/test").Page,
  emailValue: string,
  passwordValue: string
): Promise<void> {
  await page.waitForLoadState("networkidle");
  const email = page.getByLabel("Email");
  const password = page.getByLabel("Password");
  await email.fill(emailValue);
  await expect(email).toHaveValue(emailValue);
  await password.fill(passwordValue);
  await expect(password).toHaveValue(passwordValue);

  const signInButton = page.getByRole("button", { name: "Sign in" });
  const requestPromise = page.waitForRequest((request) =>
    request.method() === "POST" && new URL(request.url()).pathname.endsWith("/api/v1/auth/login")
  );
  const responsePromise = page.waitForResponse((response) =>
    response.request().method() === "POST" && new URL(response.url()).pathname.endsWith("/api/v1/auth/login")
  );
  await signInButton.click();
  const [request, response] = await Promise.all([requestPromise, responsePromise]);
  expect(request.postDataJSON()).toMatchObject({ email: emailValue });
  expect(response.status()).toBe(200);
}

async function openFixtureHotel(page: import("@playwright/test").Page, fixture: RoomFixture): Promise<void> {
  await page.goto(searchURL(fixture));
  await fixtureDetailsLink(page, fixture).click();
  await expect(page).toHaveURL(new RegExp(`/hotels/${fixture.hotelId}(?:\\?|$)`));
  await expect(page.getByRole("heading", { name: fixture.hotelName, level: 1 })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Available for every night of your stay" })).toBeVisible();
}

test("U-01/U-06 desktop guest searches, retries a timeout, confirms and cancels", async ({ page, roomFixture, customerEmail }, testInfo) => {
  await page.goto("/");
  await expect(page.getByLabel("Where to?")).toHaveValue("Bengaluru");
  await capture(page, testInfo, "01_home_desktop.png");

  await page.goto(searchURL(roomFixture));
  await expect(fixtureDetailsLink(page, roomFixture)).toBeVisible();
  await capture(page, testInfo, "03_search_results.png");

  await fixtureDetailsLink(page, roomFixture).click();
  await expect(page).toHaveURL(new RegExp(`/hotels/${roomFixture.hotelId}(?:\\?|$)`));
  await expect(page.getByRole("heading", { name: roomFixture.hotelName, level: 1 })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Available for every night of your stay" })).toBeVisible();
  await page.getByRole("link", { name: /Continue to checkout/ }).click();
  await page.getByRole("link", { name: "Create account" }).click();
  await submitRegistrationForm(page, "Browser Guest", customerEmail, "BrowserGuestPass123!");
  await page.waitForURL(/\/checkout\/new/);
  await expect(page.getByRole("heading", { name: "Create a temporary hold" })).toBeVisible();
  await capture(page, testInfo, "04_checkout_start.png");
  await page.getByRole("button", { name: "Hold this room" }).click();
  await page.waitForURL(/\/checkout\/[0-9a-f-]+$/i);
  await expect(page.getByRole("button", { name: "Simulate timeout" })).toBeVisible();
  await capture(page, testInfo, "05_checkout_hold.png");

  await page.getByRole("button", { name: "Simulate timeout" }).click();
  await expect(page.getByRole("status").filter({ hasText: "simulated payment timed out" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Simulate success" })).toBeEnabled();
  await capture(page, testInfo, "05b_timeout_retry.png");
  await page.getByRole("button", { name: "Simulate success" }).click();
  await page.waitForURL(/\/booking\/[0-9a-f-]+$/i);
  await expect(page.getByRole("heading", { name: "Your stay is confirmed." })).toBeVisible();
  await expect(page.getByText(roomFixture.hotelName)).toBeVisible();
  await capture(page, testInfo, "06_confirmation.png");

  await page.getByRole("link", { name: "View my bookings" }).click();
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
  await expect(page.getByText(roomFixture.hotelName)).toBeVisible();
  await capture(page, testInfo, "07_my_bookings.png");
  await page.getByRole("button", { name: "Cancel booking" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Cancel this stay?" })).toBeVisible();
  await dialog.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Booking cancelled." })).toBeVisible();
  await expect(page.getByText("cancelled", { exact: true })).toBeVisible();
});

test("U-02 mobile viewport 390px has no horizontal overflow", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Search stays/ })).toBeVisible();
  await expect(page.getByLabel("Check-in")).toBeVisible();
  const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  await capture(page, testInfo, "02_home_mobile.png");
});

test("U-03 keyboard can move through authentication and booking", async ({ page, roomFixture, customerEmail }, testInfo) => {
  test.skip(
    testInfo.project.name === "webkit",
    "BLOCKED: On this macOS WebKit runtime, Tab from Password moved focus to body instead of the submit button; rerun when WebKit keyboard access includes buttons."
  );
  await page.goto(searchURL(roomFixture));
  const detailsLink = fixtureDetailsLink(page, roomFixture);
  await detailsLink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/hotels/${roomFixture.hotelId}(?:\\?|$)`));
  await expect(page.getByRole("heading", { name: roomFixture.hotelName, level: 1 })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Available for every night of your stay" })).toBeVisible();

  const continueLink = page.getByRole("link", { name: /Continue to checkout/ });
  await continueLink.focus();
  await page.keyboard.press("Enter");
  const createAccountLink = page.getByRole("link", { name: "Create account" });
  await createAccountLink.focus();
  await page.keyboard.press("Enter");

  await page.getByLabel("Name").fill("Keyboard Guest");
  await expect(page.getByLabel("Name")).toHaveValue("Keyboard Guest");
  await page.getByLabel("Email").fill(customerEmail);
  await expect(page.getByLabel("Email")).toHaveValue(customerEmail);
  await page.getByLabel("Password").fill("KeyboardGuestPass123!");
  await expect(page.getByLabel("Password")).toHaveValue("KeyboardGuestPass123!");
  await page.getByLabel("Password").focus();
  await page.keyboard.press("Tab");
  const createButton = page.getByRole("button", { name: "Create account" });
  const activeElement = await page.evaluate(() => {
    const element = document.activeElement;
    return element instanceof HTMLElement ? `${element.tagName.toLowerCase()}#${element.id}.${element.className}` : String(element);
  });
  expect(await createButton.evaluate((button) => button === document.activeElement), `After Tab, active element was ${activeElement}`).toBe(true);
  expect(await createButton.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
  const requestPromise = page.waitForRequest((request) =>
    request.method() === "POST" && new URL(request.url()).pathname.endsWith("/api/v1/auth/register")
  );
  const responsePromise = page.waitForResponse((response) =>
    response.request().method() === "POST" && new URL(response.url()).pathname.endsWith("/api/v1/auth/register")
  );
  await page.keyboard.press("Enter");
  const [request, response] = await Promise.all([requestPromise, responsePromise]);
  expect(request.postDataJSON()).toMatchObject({ name: "Keyboard Guest", email: customerEmail });
  expect(response.status()).toBe(201);
  await page.waitForURL(/\/checkout\/new/);
  const holdButton = page.getByRole("button", { name: "Hold this room" });
  await holdButton.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/checkout\/[0-9a-f-]+$/i);
  const payButton = page.getByRole("button", { name: "Simulate success" });
  await payButton.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/booking\/[0-9a-f-]+$/i);
  await expect(page.getByRole("heading", { name: "Your stay is confirmed." })).toBeVisible();
});

test("U-04 form labels connect validation errors to the field and alert", async ({ page }) => {
  await page.goto("/register");
  expect(await page.getByLabel("Name").count()).toBe(1);
  expect(await page.getByLabel("Email").getAttribute("type")).toBe("email");
  expect(await page.getByLabel("Password").getAttribute("type")).toBe("password");
  await page.getByLabel("Name").fill("Validation Guest");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password").fill("BrowserGuestPass123!");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Check the submitted fields." })).toBeVisible();
  const email = page.getByLabel("Email");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  const errorId = await email.getAttribute("aria-describedby");
  expect(errorId).toBe("email-error");
  await expect(page.locator(`#${errorId}`)).toBeVisible();
});

test("U-06 empty, network retry, timeout and test-injected conflict show distinct states", async ({ page, roomFixture, customerEmail }) => {
  const dates = searchDates();
  const emptyQuery = new URLSearchParams({ city: `No stay ${randomUUID()}`, ...dates, guests: "1", rooms: "1", sort: "price_asc" });
  await page.goto(`/search?${emptyQuery}`);
  await expect(page.getByRole("heading", { name: "No stays match those dates yet." })).toBeVisible();

  let attempts = 0;
  let retryRequested = false;
  const searchRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith("/api/v1/hotels")) searchRequests.push(request.url());
  });
  await page.route(/\/api\/v1\/hotels(?:\?.*)?$/, async (route) => {
    attempts += 1;
    if (!retryRequested) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "TEMPORARY_FAILURE", message: "The search service is temporarily unavailable.", requestId: "e2e-test" } })
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ results: [] }) });
  });
  const retryQuery = new URLSearchParams({ city: "Bengaluru", ...dates, guests: "1", rooms: "1", sort: "price_asc" });
  await page.goto(`/search?${retryQuery}`);
  await expect.poll(() => attempts, { message: `No search requests were intercepted; observed ${searchRequests.join(", ")}` }).toBeGreaterThan(0);
  await expect(page.getByRole("alert").filter({ hasText: "temporarily unavailable" })).toBeVisible();
  const initialAttempts = attempts;
  retryRequested = true;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "No stays match those dates yet." })).toBeVisible();
  expect(attempts).toBeGreaterThan(initialAttempts);

  const xssPayload = '<img src=x onerror="window.__hotelXss=true">';
  await page.addInitScript(() => { (window as Window & { __hotelXss?: boolean }).__hotelXss = false; });
  const xssQuery = new URLSearchParams({ city: xssPayload, ...dates, guests: "1", rooms: "1", sort: "price_asc" });
  await page.goto(`/search?${xssQuery}`);
  await expect(page.getByLabel("City")).toHaveValue(xssPayload);
  expect(await page.evaluate(() => (window as Window & { __hotelXss?: boolean }).__hotelXss)).toBe(false);
  await expect(page.locator('img[src="x"]')).toHaveCount(0);

  await page.goto("/register");
  await submitRegistrationForm(page, "Conflict Guest", customerEmail, "BrowserGuestPass123!");
  await page.waitForURL(/\/my-bookings$/);
  const checkoutQuery = new URLSearchParams({
    hotelId: roomFixture.hotelId,
    roomTypeId: roomFixture.roomTypeId,
    checkIn: roomFixture.checkIn,
    checkOut: roomFixture.checkOut,
    rooms: "1",
    guests: "1"
  });
  await page.route("**/api/v1/bookings/holds", (route) => route.fulfill({
    status: 409,
    contentType: "application/json",
    body: JSON.stringify({ error: { code: "ROOMS_UNAVAILABLE", message: "The selected room type is no longer available for every night.", requestId: "e2e-test" } })
  }));
  await page.goto(`/checkout/new?${checkoutQuery}`);
  await page.getByRole("button", { name: "Hold this room" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "no longer available" })).toBeVisible();
});

test("U-07 expired holds stop offering payment while the checkout is open", async ({ page, roomFixture, customerEmail, prisma }) => {
  await page.goto("/register");
  await submitRegistrationForm(page, "Expiry Guest", customerEmail, "BrowserGuestPass123!");
  await page.waitForURL(/\/my-bookings$/);
  await openFixtureHotel(page, roomFixture);
  await page.getByRole("link", { name: /Continue to checkout/ }).click();
  await page.getByRole("button", { name: "Hold this room" }).click();
  await page.waitForURL(/\/checkout\/([0-9a-f-]+)$/i);
  const holdId = new URL(page.url()).pathname.split("/").at(-1);
  if (!holdId) throw new Error("Hold route did not include a booking id.");
  await prisma.booking.update({ where: { id: holdId }, data: { holdExpiresAt: new Date(Date.now() - 1000) } });
  await expect.poll(async () => (await prisma.booking.findUnique({ where: { id: holdId } }))?.status, { timeout: 15_000, intervals: [500, 1000, 1500] }).toBe("EXPIRED");
  await page.reload();
  await expect(page.getByRole("status").filter({ hasText: "This hold has expired" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Simulate success" })).toHaveCount(0);
});

test("U-08 cancellation dialog exposes refund policy and dismisses with Escape", async ({ page, roomFixture, customerEmail }) => {
  await page.goto("/register");
  await submitRegistrationForm(page, "Dialog Guest", customerEmail, "BrowserGuestPass123!");
  await page.waitForURL(/\/my-bookings$/);

  const holdURL = new URL("/api/v1/bookings/holds", page.url()).toString();
  const hold = await page.context().request.post(holdURL, {
    headers: { origin: "http://localhost:3000", "Idempotency-Key": `u08-hold-${randomUUID()}` },
    data: { roomTypeId: roomFixture.roomTypeId, checkIn: roomFixture.checkIn, checkOut: roomFixture.checkOut, rooms: 1, guests: 1 }
  });
  expect(hold.status()).toBe(201);
  const { booking } = await hold.json();
  const payment = await page.context().request.post(new URL(`/api/v1/bookings/${booking.id}/pay`, page.url()).toString(), {
    headers: { origin: "http://localhost:3000", "Idempotency-Key": `u08-pay-${randomUUID()}` },
    data: { outcome: "SUCCESS" }
  });
  expect(payment.status()).toBe(200);

  await page.goto("/my-bookings");
  await page.getByRole("button", { name: "Cancel booking" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Estimated mock refund")).toBeVisible();
  await expect(dialog.getByText(/Cancel by .* hotel time for a full mock refund/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Cancel booking" })).toBeVisible();
});

test("U-09 search, login and booking history smoke across configured browsers", async ({ page }, testInfo) => {
  const dates = searchDates();
  const query = new URLSearchParams({ city: "Bengaluru", ...dates, guests: "1", rooms: "1", sort: "price_asc" });
  await page.goto(`/search?${query}`);
  const deluxeRoomCard = page.getByRole("article").filter({ hasText: "Deluxe Room" });
  await expect(deluxeRoomCard.getByRole("link", { name: /^View Malgudi House Bengaluru details/ })).toBeVisible();
  const email = process.env.DEMO_CUSTOMER_EMAIL;
  const password = process.env.DEMO_CUSTOMER_PASSWORD;
  test.skip(!email || !password, "Demo customer credentials are not configured.");
  await page.goto("/login");
  await submitLoginForm(page, email!, password!);
  await page.waitForURL(/\/my-bookings$/);
  await page.goto("/my-bookings");
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
  await capture(page, testInfo, `09_${testInfo.project.name}_booking_history.png`);
});

test("U-10 desktop and mobile screenshots show key content without clipping", async ({ page }, testInfo) => {
  for (const viewport of [{ width: 1440, height: 1000, name: "desktop" }, { width: 390, height: 844, name: "mobile" }]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: /Search stays/ })).toBeVisible();
    const layout = await page.evaluate(() => {
      const viewportWidth = document.documentElement.clientWidth;
      const clipped = Array.from(document.querySelectorAll("main h1, main .search-form, main .search-form button"))
        .filter((element) => element.getClientRects().length > 0)
        .filter((element) => {
          const bounds = element.getBoundingClientRect();
          return bounds.left < -1 || bounds.right > viewportWidth + 1;
        }).length;
      return { viewportWidth, documentWidth: document.documentElement.scrollWidth, clipped };
    });
    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
    expect(layout.clipped).toBe(0);
    await capture(page, testInfo, `10_${viewport.name}.png`);
  }
});

test("administrator can open management and inventory workflows", async ({ page }, testInfo) => {
  const email = process.env.DEMO_ADMIN_EMAIL;
  const password = process.env.DEMO_ADMIN_PASSWORD;
  test.skip(!email || !password, "Demo administrator credentials are not configured in the local test environment.");
  await page.goto("/login");
  await submitLoginForm(page, email!, password!);
  await page.waitForURL(/\/my-bookings$/);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Manage your stays." })).toBeVisible();
  await expect(page.getByText("Current catalog", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hotels and rooms" })).toBeVisible();
  await expect(page.getByText("Adjust nightly capacity", { exact: true }).first()).toBeVisible();
  await capture(page, testInfo, "08_admin_inventory.png");
});

test("U-05 @a11y key pages have no critical or serious axe violations", async ({ page }, testInfo) => {
  const dates = searchDates();
  const pages = [
    { path: "/", name: "home" },
    { path: "/login", name: "login" },
    { path: `/search?${new URLSearchParams({ city: "Bengaluru", ...dates, guests: "1", rooms: "1", sort: "price_asc" })}`, name: "search" }
  ];
  for (const target of pages) {
    await page.goto(target.path);
    const results = await new AxeBuilder({ page }).analyze();
    const report = JSON.stringify(results, null, 2);
    await testInfo.attach(`axe-${target.name}.json`, { body: report, contentType: "application/json" });
    const significantViolations = results.violations.filter((violation) => ["critical", "serious"].includes(violation.impact ?? ""));
    expect(significantViolations, `${target.name} axe violations: ${significantViolations.map(({ id }) => id).join(", ")}`).toEqual([]);
  }
});
