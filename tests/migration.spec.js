import { test, expect } from "@playwright/test";
const key = "recipebox.favorites.v1";
const meal = { id: "52771", name: "Spicy Arrabiata Penne", image: "" };
const raw = JSON.stringify([meal, meal]);

test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.goto("/#/favorites");
  await page.evaluate(
    ([key, raw]) => localStorage.setItem(key, raw),
    [key, raw],
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Tuo suosikit" }),
  ).toBeVisible();
});
const read = (page) => page.evaluate((key) => localStorage.getItem(key), key);
test("tuo vain pyynnöstä ja poista selaimen varmuuskopio vasta vahvistuksella", async ({
  page,
}) => {
  await expect(page.getByText("Ei vielä suosikkeja")).toBeVisible();
  await page.getByText("Tuo suosikit").click();
  await expect(page.getByRole("article")).toHaveCount(1);
  expect(await read(page)).toBe(raw);
  await page.reload();
  await expect(page.getByText("Tuo suosikit")).toHaveCount(0);
  await page.getByText("Poista varmuuskopio").click();
  await page.getByText("Peruuta").click();
  expect(await read(page)).toBe(raw);
  await page.getByText("Poista varmuuskopio").click();
  await page.getByText("Vahvista poisto").click();
  await expect(
    page.getByText("Selaimen varmuuskopio", { exact: true }),
  ).toHaveCount(0);
  expect(await read(page)).toBeNull();
  await page.reload();
  await expect(page.getByRole("article")).toHaveCount(1);
});

test("keskeytynyt tuonti ja myöhemmin muuttunut varmuuskopio säilyttävät paikallisen datan", async ({
  page,
}) => {
  await page.route(
    "**/api/favorites/import",
    (r) => r.fulfill({ status: 503, json: { error: "offline" } }),
    { times: 1 },
  );
  await page.getByText("Tuo suosikit").click();
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await read(page)).toBe(raw);
  await expect(page.getByText("Poista varmuuskopio")).toHaveCount(0);
  await page.getByText("Tuo suosikit").click();
  await page.getByText("Poista varmuuskopio").click();
  await page.evaluate((key) => localStorage.setItem(key, "changed"), key);
  await page.getByText("Vahvista poisto").click();
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await read(page)).toBe("changed");
});

test("palvelinvirhe ei näytä tallentamatonta muutosta onnistuneena", async ({
  page,
}) => {
  await page.getByText("Tuo suosikit").click();
  await page.route("**/api/favorites/52771", (r) => r.abort());
  await page.getByRole("button", { name: /Poista suosikeista/ }).click();
  await expect(page.getByRole("alert")).toContainText("ei voitu vahvistaa");
  await expect(page.getByRole("article")).toHaveCount(1);
  expect(await read(page)).toBe(raw);
});
