import { expect, test } from "@playwright/test";
import { signInAsCouple } from "../fixtures";

test("only the couple gets into the admin", { tag: "@critical" }, async ({ page }) => {
  await page.goto("/admin/guests");
  await expect(page).toHaveURL(/signin/);
  for (const path of ["guests", "gifts", "expenses", "settings", "team"]) expect((await page.request.get(`/api/v1/admin/${path}`)).status(), path).toBe(401);

  await page.getByRole("button", { name: "Need an account? Register" }).click();
  await page.getByLabel("Email").fill("stranger@example.com");
  await page.getByLabel("Password").fill("e2e-password-1");
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page.getByRole("alert").or(page.locator(".text-error")).first()).toBeVisible();
  expect((await page.request.get("/api/v1/admin/guests")).status()).toBe(401);
});

test("the couple adds a family", async ({ page }) => {
  const name = `Familia Teles ${Date.now()}`;
  await signInAsCouple(page);
  await page.goto("/admin/guests");
  await page.getByRole("button", { name: "+ Add Guest" }).click();
  await page.getByLabel("Family Name").fill(name);
  await page.getByRole("button", { name: "Create Guest" }).click();
  await expect(page.getByText(name)).toBeVisible();
});
