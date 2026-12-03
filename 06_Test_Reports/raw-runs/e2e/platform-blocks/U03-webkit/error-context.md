# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: reservation-flow.spec.ts >> U-03 keyboard can move through authentication and booking
- Location: src/e2e/reservation-flow.spec.ts:92:1

# Error details

```
Error: After Tab, active element was body#.

expect(received).toBe(expected) // Object.is equality

Expected: true
Received: false
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - link "Skip to content" [ref=e2]:
    - /url: "#main-content"
  - banner [ref=e3]:
    - generic [ref=e4]:
      - link "StayWise home" [ref=e5]:
        - /url: /
        - generic [ref=e8]: staywise
      - navigation "Main navigation" [ref=e9]:
        - link "Find a stay" [ref=e10]:
          - /url: /search
      - link "Sign in" [ref=e12] [cursor=pointer]:
        - /url: /login
  - main [ref=e13]:
    - generic [ref=e14]:
      - generic [ref=e15]:
        - paragraph [ref=e16]: Your next stay
        - heading "A softer start to your next trip." [level=1] [ref=e17]
        - paragraph [ref=e18]: Make an account to keep your bookings close and your plans clear.
      - generic [ref=e23]:
        - paragraph [ref=e24]: Join StayWise
        - heading "Create your account" [level=2] [ref=e25]
        - paragraph [ref=e26]: Your details stay on this demo platform.
        - generic [ref=e27]:
          - generic [ref=e28]:
            - generic [ref=e29]: Name
            - textbox "Name" [ref=e30]: Keyboard Guest
          - generic [ref=e31]:
            - generic [ref=e32]: Email
            - textbox "Email" [ref=e33]: browser-78a14478-8442-49f8-8ac0-ee54c5115e34@example.test
          - generic [ref=e34]:
            - generic [ref=e35]: Password
            - textbox "Password" [ref=e36]: KeyboardGuestPass123!
            - generic [ref=e37]: Use at least 12 characters.
          - button "Create account" [ref=e38] [cursor=pointer]
        - paragraph [ref=e39]:
          - text: Already have an account?
          - link "Sign in" [ref=e40]:
            - /url: /login?returnTo=%2Fcheckout%2Fnew%3FhotelId%3Def6c00f1-7325-4d9c-a910-672a9ee54130%26roomTypeId%3D9b8680ac-1a68-4824-a27e-1a73b565ea7c%26checkIn%3D2026-11-21%26checkOut%3D2026-11-23%26rooms%3D1%26guests%3D1
        - paragraph [ref=e41]: Demo platform only. No real payment details are requested.
  - contentinfo [ref=e42]:
    - generic [ref=e43]:
      - generic [ref=e44]: staywise
      - generic [ref=e45]: Fictional stays. Clear prices. A calmer way to book.
      - generic [ref=e46]: Demo platform · No real payments
  - button "Open Next.js Dev Tools" [ref=e52] [cursor=pointer]
  - alert [ref=e56]
```

# Test source

```ts
  18  |     guests: "1",
  19  |     rooms: "1",
  20  |     sort: "price_asc"
  21  |   });
  22  |   return `/search?${query.toString()}`;
  23  | }
  24  | 
  25  | async function openFixtureHotel(page: import("@playwright/test").Page, fixture: RoomFixture): Promise<void> {
  26  |   await page.goto(searchURL(fixture));
  27  |   await page.getByRole("link", { name: `View ${fixture.hotelName} details`, exact: true }).click();
  28  |   await expect(page).toHaveURL(new RegExp(`/hotels/${fixture.hotelId}(?:\\?|$)`));
  29  |   await expect(page.getByRole("heading", { name: fixture.hotelName, level: 1 })).toBeVisible();
  30  |   await expect(page.getByRole("status").filter({ hasText: "Available for every night of your stay" })).toBeVisible();
  31  | }
  32  | 
  33  | test("U-01/U-06 desktop guest searches, retries a timeout, confirms and cancels", async ({ page, roomFixture, customerEmail }, testInfo) => {
  34  |   await page.goto("/");
  35  |   await expect(page.getByLabel("Where to?")).toHaveValue("Bengaluru");
  36  |   await capture(page, testInfo, "01_home_desktop.png");
  37  | 
  38  |   await page.goto(searchURL(roomFixture));
  39  |   await expect(page.getByRole("link", { name: `View ${roomFixture.hotelName} details`, exact: true })).toBeVisible();
  40  |   await capture(page, testInfo, "03_search_results.png");
  41  | 
  42  |   await page.getByRole("link", { name: `View ${roomFixture.hotelName} details`, exact: true }).click();
  43  |   await expect(page).toHaveURL(new RegExp(`/hotels/${roomFixture.hotelId}(?:\\?|$)`));
  44  |   await expect(page.getByRole("heading", { name: roomFixture.hotelName, level: 1 })).toBeVisible();
  45  |   await expect(page.getByRole("status").filter({ hasText: "Available for every night of your stay" })).toBeVisible();
  46  |   await page.getByRole("link", { name: /Continue to checkout/ }).click();
  47  |   await page.getByRole("link", { name: "Create account" }).click();
  48  |   await page.getByLabel("Name").fill("Browser Guest");
  49  |   await page.getByLabel("Email").fill(customerEmail);
  50  |   await page.getByLabel("Password").fill("BrowserGuestPass123!");
  51  |   await page.getByRole("button", { name: "Create account" }).click();
  52  |   await page.waitForURL(/\/checkout\/new/);
  53  |   await expect(page.getByRole("heading", { name: "Create a temporary hold" })).toBeVisible();
  54  |   await capture(page, testInfo, "04_checkout_start.png");
  55  |   await page.getByRole("button", { name: "Hold this room" }).click();
  56  |   await page.waitForURL(/\/checkout\/[0-9a-f-]+$/i);
  57  |   await expect(page.getByRole("button", { name: "Simulate timeout" })).toBeVisible();
  58  |   await capture(page, testInfo, "05_checkout_hold.png");
  59  | 
  60  |   await page.getByRole("button", { name: "Simulate timeout" }).click();
  61  |   await expect(page.getByRole("status").filter({ hasText: "simulated payment timed out" })).toBeVisible();
  62  |   await expect(page.getByRole("button", { name: "Simulate success" })).toBeEnabled();
  63  |   await capture(page, testInfo, "05b_timeout_retry.png");
  64  |   await page.getByRole("button", { name: "Simulate success" }).click();
  65  |   await page.waitForURL(/\/booking\/[0-9a-f-]+$/i);
  66  |   await expect(page.getByRole("heading", { name: "Your stay is confirmed." })).toBeVisible();
  67  |   await expect(page.getByText(roomFixture.hotelName)).toBeVisible();
  68  |   await capture(page, testInfo, "06_confirmation.png");
  69  | 
  70  |   await page.getByRole("link", { name: "View my bookings" }).click();
  71  |   await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
  72  |   await expect(page.getByText(roomFixture.hotelName)).toBeVisible();
  73  |   await capture(page, testInfo, "07_my_bookings.png");
  74  |   await page.getByRole("button", { name: "Cancel booking" }).click();
  75  |   const dialog = page.getByRole("dialog");
  76  |   await expect(dialog.getByRole("heading", { name: "Cancel this stay?" })).toBeVisible();
  77  |   await dialog.getByRole("button", { name: "Confirm cancellation" }).click();
  78  |   await expect(page.getByRole("status").filter({ hasText: "Booking cancelled." })).toBeVisible();
  79  |   await expect(page.getByText("cancelled", { exact: true })).toBeVisible();
  80  | });
  81  | 
  82  | test("U-02 mobile viewport 390px has no horizontal overflow", async ({ page }, testInfo) => {
  83  |   await page.setViewportSize({ width: 390, height: 844 });
  84  |   await page.goto("/");
  85  |   await expect(page.getByRole("button", { name: /Search stays/ })).toBeVisible();
  86  |   await expect(page.getByLabel("Check-in")).toBeVisible();
  87  |   const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
  88  |   expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  89  |   await capture(page, testInfo, "02_home_mobile.png");
  90  | });
  91  | 
  92  | test("U-03 keyboard can move through authentication and booking", async ({ page, roomFixture, customerEmail }) => {
  93  |   await page.goto(searchURL(roomFixture));
  94  |   const detailsLink = page.getByRole("link", { name: `View ${roomFixture.hotelName} details`, exact: true });
  95  |   await detailsLink.focus();
  96  |   await page.keyboard.press("Enter");
  97  |   await expect(page).toHaveURL(new RegExp(`/hotels/${roomFixture.hotelId}(?:\\?|$)`));
  98  |   await expect(page.getByRole("heading", { name: roomFixture.hotelName, level: 1 })).toBeVisible();
  99  |   await expect(page.getByRole("status").filter({ hasText: "Available for every night of your stay" })).toBeVisible();
  100 | 
  101 |   const continueLink = page.getByRole("link", { name: /Continue to checkout/ });
  102 |   await continueLink.focus();
  103 |   await page.keyboard.press("Enter");
  104 |   const createAccountLink = page.getByRole("link", { name: "Create account" });
  105 |   await createAccountLink.focus();
  106 |   await page.keyboard.press("Enter");
  107 | 
  108 |   await page.getByLabel("Name").fill("Keyboard Guest");
  109 |   await page.getByLabel("Email").fill(customerEmail);
  110 |   await page.getByLabel("Password").fill("KeyboardGuestPass123!");
  111 |   await page.getByLabel("Password").focus();
  112 |   await page.keyboard.press("Tab");
  113 |   const createButton = page.getByRole("button", { name: "Create account" });
  114 |   const activeElement = await page.evaluate(() => {
  115 |     const element = document.activeElement;
  116 |     return element instanceof HTMLElement ? `${element.tagName.toLowerCase()}#${element.id}.${element.className}` : String(element);
  117 |   });
> 118 |   expect(await createButton.evaluate((button) => button === document.activeElement), `After Tab, active element was ${activeElement}`).toBe(true);
      |                                                                                                                                        ^ Error: After Tab, active element was body#.
  119 |   expect(await createButton.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
  120 |   await page.keyboard.press("Enter");
  121 |   await page.waitForURL(/\/checkout\/new/);
  122 |   const holdButton = page.getByRole("button", { name: "Hold this room" });
  123 |   await holdButton.focus();
  124 |   await page.keyboard.press("Enter");
  125 |   await page.waitForURL(/\/checkout\/[0-9a-f-]+$/i);
  126 |   const payButton = page.getByRole("button", { name: "Simulate success" });
  127 |   await payButton.focus();
  128 |   await page.keyboard.press("Enter");
  129 |   await page.waitForURL(/\/booking\/[0-9a-f-]+$/i);
  130 |   await expect(page.getByRole("heading", { name: "Your stay is confirmed." })).toBeVisible();
  131 | });
  132 | 
  133 | test("U-04 form labels connect validation errors to the field and alert", async ({ page }) => {
  134 |   await page.goto("/register");
  135 |   expect(await page.getByLabel("Name").count()).toBe(1);
  136 |   expect(await page.getByLabel("Email").getAttribute("type")).toBe("email");
  137 |   expect(await page.getByLabel("Password").getAttribute("type")).toBe("password");
  138 |   await page.getByLabel("Name").fill("Validation Guest");
  139 |   await page.getByLabel("Email").fill("not-an-email");
  140 |   await page.getByLabel("Password").fill("BrowserGuestPass123!");
  141 |   await page.getByRole("button", { name: "Create account" }).click();
  142 |   await expect(page.getByRole("alert").filter({ hasText: "Check the submitted fields." })).toBeVisible();
  143 |   const email = page.getByLabel("Email");
  144 |   await expect(email).toHaveAttribute("aria-invalid", "true");
  145 |   const errorId = await email.getAttribute("aria-describedby");
  146 |   expect(errorId).toBe("email-error");
  147 |   await expect(page.locator(`#${errorId}`)).toBeVisible();
  148 | });
  149 | 
  150 | test("U-06 empty, network retry, timeout and test-injected conflict show distinct states", async ({ page, roomFixture, customerEmail }) => {
  151 |   const dates = searchDates();
  152 |   const emptyQuery = new URLSearchParams({ city: `No stay ${randomUUID()}`, ...dates, guests: "1", rooms: "1", sort: "price_asc" });
  153 |   await page.goto(`/search?${emptyQuery}`);
  154 |   await expect(page.getByRole("heading", { name: "No stays match those dates yet." })).toBeVisible();
  155 | 
  156 |   let attempts = 0;
  157 |   await page.route((url) => url.pathname === "/api/v1/hotels", async (route) => {
  158 |     attempts += 1;
  159 |     if (attempts === 1) {
  160 |       await route.fulfill({
  161 |         status: 503,
  162 |         contentType: "application/json",
  163 |         body: JSON.stringify({ error: { code: "TEMPORARY_FAILURE", message: "The search service is temporarily unavailable.", requestId: "e2e-test" } })
  164 |       });
  165 |       return;
  166 |     }
  167 |     await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ results: [] }) });
  168 |   });
  169 |   const retryQuery = new URLSearchParams({ city: "Bengaluru", ...dates, guests: "1", rooms: "1", sort: "price_asc" });
  170 |   await page.goto(`/search?${retryQuery}`);
  171 |   await expect(page.getByRole("alert").filter({ hasText: "temporarily unavailable" })).toBeVisible();
  172 |   expect(attempts).toBe(1);
  173 |   await page.getByRole("button", { name: "Try again" }).click();
  174 |   await expect(page.getByRole("heading", { name: "No stays match those dates yet." })).toBeVisible();
  175 |   expect(attempts).toBeGreaterThanOrEqual(2);
  176 | 
  177 |   const xssPayload = '<img src=x onerror="window.__hotelXss=true">';
  178 |   await page.addInitScript(() => { (window as Window & { __hotelXss?: boolean }).__hotelXss = false; });
  179 |   const xssQuery = new URLSearchParams({ city: xssPayload, ...dates, guests: "1", rooms: "1", sort: "price_asc" });
  180 |   await page.goto(`/search?${xssQuery}`);
  181 |   await expect(page.getByLabel("City")).toHaveValue(xssPayload);
  182 |   expect(await page.evaluate(() => (window as Window & { __hotelXss?: boolean }).__hotelXss)).toBe(false);
  183 |   await expect(page.locator('img[src="x"]')).toHaveCount(0);
  184 | 
  185 |   await page.goto("/register");
  186 |   await page.getByLabel("Name").fill("Conflict Guest");
  187 |   await page.getByLabel("Email").fill(customerEmail);
  188 |   await page.getByLabel("Password").fill("BrowserGuestPass123!");
  189 |   await page.getByRole("button", { name: "Create account" }).click();
  190 |   await page.waitForURL(/\/my-bookings$/);
  191 |   const checkoutQuery = new URLSearchParams({
  192 |     hotelId: roomFixture.hotelId,
  193 |     roomTypeId: roomFixture.roomTypeId,
  194 |     checkIn: roomFixture.checkIn,
  195 |     checkOut: roomFixture.checkOut,
  196 |     rooms: "1",
  197 |     guests: "1"
  198 |   });
  199 |   await page.route("**/api/v1/bookings/holds", (route) => route.fulfill({
  200 |     status: 409,
  201 |     contentType: "application/json",
  202 |     body: JSON.stringify({ error: { code: "ROOMS_UNAVAILABLE", message: "The selected room type is no longer available for every night.", requestId: "e2e-test" } })
  203 |   }));
  204 |   await page.goto(`/checkout/new?${checkoutQuery}`);
  205 |   await page.getByRole("button", { name: "Hold this room" }).click();
  206 |   await expect(page.getByRole("alert").filter({ hasText: "no longer available" })).toBeVisible();
  207 | });
  208 | 
  209 | test("U-07 expired holds stop offering payment while the checkout is open", async ({ page, roomFixture, customerEmail, prisma }) => {
  210 |   await page.goto("/register");
  211 |   await page.getByLabel("Name").fill("Expiry Guest");
  212 |   await page.getByLabel("Email").fill(customerEmail);
  213 |   await page.getByLabel("Password").fill("BrowserGuestPass123!");
  214 |   await page.getByRole("button", { name: "Create account" }).click();
  215 |   await page.waitForURL(/\/my-bookings$/);
  216 |   await openFixtureHotel(page, roomFixture);
  217 |   await page.getByRole("link", { name: /Continue to checkout/ }).click();
  218 |   await page.getByRole("button", { name: "Hold this room" }).click();
```