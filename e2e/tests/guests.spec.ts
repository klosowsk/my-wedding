import { expect, test } from "@playwright/test";
import { signInAsCouple } from "../fixtures";

test("a family answers its invitation and the couple sees it", { tag: "@critical" }, async ({ page, browser }) => {
  await page.goto("/pt-BR/rsvp/santos-couple-token-003");
  await expect(page.getByText("Olá, Familia Santos!")).toBeVisible();
  await page.getByText("Não vai comparecer").nth(1).click();
  await page.getByRole("button", { name: "Confirmar Presença" }).click();
  await expect(page.getByText("Presença confirmada!")).toBeVisible();

  const couple = await (await browser.newContext()).newPage();
  await signInAsCouple(couple);
  const guests = (await (await couple.request.get("/api/v1/admin/guests?search=Santos")).json()) as unknown;
  expect(JSON.stringify(guests)).toContain("confirmed");
  await couple.goto("/admin/guests");
  await expect(couple.getByText("Familia Santos")).toBeVisible();
});

test("a guest gives a present by PIX", async ({ page }) => {
  await page.goto("/pt-BR/gifts");
  await page.getByRole("button", { name: "Presentear" }).first().click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Seu nome").fill("Nina Teles");
  await form.getByRole("button", { name: "PIX", exact: true }).last().click();
  await expect(form.getByRole("button", { name: "Copiar Código PIX" })).toBeVisible();
  await form.getByRole("button", { name: "Já transferi" }).click();
  await expect(form.getByText("Sua contribuição foi registrada!")).toBeVisible();
});

test("the site opens in the three languages", async ({ page }) => {
  for (const [locale, gifts] of [["pt-BR", "Jogo de Panelas"], ["en", "Cookware Set"], ["es", "Juego de Ollas"]]) {
    await page.goto(`/${locale}/gifts`);
    await expect(page.getByText(gifts)).toBeVisible();
  }
  const icon = await page.locator('link[rel="icon"]').first().getAttribute("href");
  expect((await page.request.get(icon!)).headers()["content-type"]).toContain("image/");
});
