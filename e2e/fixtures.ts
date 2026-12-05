// Families, gifts and pages come from packages/db/src/seed.ts and are shared by all tests.
import { expect, type Page } from "@playwright/test";

/** The couple: the first sign-in creates the account (SUPERADMIN_EMAILS in compose.test.yaml), the next ones use it. */
export async function signInAsCouple(page: Page) {
  const account = { email: "admin@example.com", password: "e2e-password-1", name: "Admin" };
  const headers = { Origin: "http://localhost:3333" };
  const made = await page.request.post("/api/auth/sign-up/email", { headers, data: account });
  if (!made.ok()) expect((await page.request.post("/api/auth/sign-in/email", { headers, data: account })).status()).toBe(200);
  await page.goto("/admin");
}
