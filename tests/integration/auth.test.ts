import { test, expect } from "@playwright/test";

test.describe("Authentication", () => {
  test("unauthenticated visit to / redirects to /login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
  });

  test("login with valid credentials redirects to dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[name="username"]', process.env.APP_USERNAME!);
    await page.fill('input[name="password"]', process.env.APP_PASSWORD!);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL("/");
  });

  test("logout redirects to /login and blocks access to /", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[name="username"]', process.env.APP_USERNAME!);
    await page.fill('input[name="password"]', process.env.APP_PASSWORD!);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL("/");

    const dialog = page.getByRole("dialog", { name: "Sign out?" });
    await page.getByRole("button", { name: "Settings menu" }).click();
    await page.getByRole("button", { name: "Sign Out" }).click();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL("/");

    await page.getByRole("button", { name: "Settings menu" }).click();
    await page.getByRole("button", { name: "Sign Out" }).click();
    await dialog.getByRole("button", { name: "Sign Out" }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
  });
});
