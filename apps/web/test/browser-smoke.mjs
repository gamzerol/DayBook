import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const origin = process.env.APP_ORIGIN ?? "http://localhost:3000";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {}),
  args: ["--no-sandbox"],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 960 },
});
const page = await context.newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const email = `smoke-${Date.now()}@example.com`;
const password = "DayBookSmoke123!";
const waitText = async (text) =>
  page.getByText(text, { exact: true }).first().waitFor();
async function shot(name) {
  if (process.env.SMOKE_SCREENSHOT_DIR) {
    await mkdir(process.env.SMOKE_SCREENSHOT_DIR, { recursive: true });
    await page.screenshot({
      path: path.join(process.env.SMOKE_SCREENSHOT_DIR, name + ".png"),
      fullPage: true,
    });
  }
}
try {
  await page.goto(origin + "/overview");
  await page.waitForURL("**/login");
  await page.goto(origin + "/register");
  await page.getByLabel("First name").fill("DayBook");
  await page.getByLabel("Last name").fill("Smoke");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/login?registered=true");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/overview");
  await page
    .getByRole("heading", { name: /Good (morning|afternoon|evening), DayBook/ })
    .waitFor();
  const cookies = await context.cookies();
  assert(cookies.some((c) => c.name === "daybook_access_token" && c.httpOnly));
  assert(cookies.some((c) => c.name === "daybook_refresh_token" && c.httpOnly));
  assert(
    !(await page.evaluate(() => document.cookie)).includes(
      "daybook_access_token",
    ),
  );
  const oldRefresh = cookies.find(
    (c) => c.name === "daybook_refresh_token",
  )?.value;
  await context.clearCookies({ name: "daybook_access_token" });
  await page.reload();
  await page
    .getByRole("heading", { name: /Good (morning|afternoon|evening), DayBook/ })
    .waitFor();
  const rotated = await context.cookies();
  assert(rotated.some((c) => c.name === "daybook_access_token" && c.httpOnly));
  assert.notEqual(
    rotated.find((c) => c.name === "daybook_refresh_token")?.value,
    oldRefresh,
  );
  const invalid = await context.request.post(origin + "/api/tasks", {
    headers: { Origin: "https://wrong.example" },
    data: { title: "blocked" },
  });
  assert.equal(invalid.status(), 403);
  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  await page.getByRole("button", { name: "New task", exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill("Browser smoke task");
  await page.getByRole("button", { name: "Save task", exact: true }).click();
  await waitText("Browser smoke task");
  await page
    .getByRole("button", { name: "Complete Browser smoke task" })
    .click();
  await page
    .getByRole("button", { name: "Reopen Browser smoke task" })
    .waitFor();
  await page.getByRole("link", { name: "Habits", exact: true }).click();
  await page.getByRole("button", { name: "New habit", exact: true }).click();
  await page.getByLabel("Habit name").fill("Read");
  await page.getByRole("button", { name: "Save habit", exact: true }).click();
  await waitText("Read");
  await page
    .getByRole("button", { name: /Read .* not completed/, disabled: false })
    .first()
    .click();
  await page
    .getByRole("button", { name: /Read .* completed$/, pressed: true })
    .first()
    .waitFor();
  await page.getByRole("link", { name: "Calendar", exact: true }).click();
  await page.getByRole("button", { name: "New event", exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill("Smoke event");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await waitText("Smoke event");
  await shot("calendar");
  await page.getByRole("link", { name: "Insights", exact: true }).click();
  await waitText("Tasks completed");
  await page.getByText("Routine adherence", { exact: true }).waitFor();
  await page.getByRole("link", { name: "AI Planner", exact: true }).click();
  await page.getByLabel("What matters most?").fill("Plan the day.");
  // Do not call a paid external provider in smoke tests; verify configuration/error separately.
  await page
    .getByRole("heading", { name: "Your suggested schedule" })
    .waitFor();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByLabel("Time zone").fill("Europe/Istanbul");
  await page.getByRole("button", { name: "Save profile" }).click();
  await waitText("Profile saved.");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/overview");
  await page
    .getByRole("heading", { name: /Good (morning|afternoon|evening), DayBook/ })
    .waitFor();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
    "Mobile overview horizontally overflows",
  );
  await shot("mobile-overview");
  await page.goto(origin + "/settings");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL("**/login");
  await page.goto(origin + "/overview");
  await page.waitForURL("**/login");
  assert.deepEqual(errors, []);
  console.log(
    "Browser smoke passed: registration, login, HttpOnly cookies, CSRF rejection, tasks, habits, calendar, insights, settings, mobile, logout.",
  );
} finally {
  await browser.close();
}
