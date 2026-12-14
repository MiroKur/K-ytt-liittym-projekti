import { test, expect } from "@playwright/test";

const recommendations = [
  {
    title: "Tulinen pasta",
    reason: "Chili tuo lämpöä.",
    recipe: { id: "52771", name: "Spicy Arrabiata Penne" },
  },
  { title: "Tomaattikeitto", reason: "Saat tomaatit käytettyä.", recipe: null },
  {
    title: "Sienirisotto",
    reason: "Valmistuu puolessa tunnissa.",
    recipe: null,
    lookupFailed: true,
  },
];

test.beforeEach(async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (route) => route.abort());
  await page.route("**/categories.php", (route) =>
    route.fulfill({ json: { categories: [] } }),
  );
  await page.route("**/api/recommendations/status", (route) =>
    route.fulfill({ json: { configured: true } }),
  );
});

test("mobiilissa kolme ideaa, vahvistettu resepti ja paluu ilman uutta mallikutsua", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests = [];
  await page.route("**/api/recommendations", (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { recommendations } });
  });
  await page.route("**/lookup.php?i=52771", (route) =>
    route.fulfill({
      json: { meals: [{ idMeal: "52771", strMeal: "Spicy Arrabiata Penne" }] },
    }),
  );
  await page.goto("/");
  await page.getByRole("link", { name: "Ruokaideat" }).click();
  await page.getByLabel("Millaista ruokaa haluat?").fill("Tulista");
  await page.getByLabel("Valmistusaika enintään").fill("30");
  await page.getByLabel("Mitä jääkaapista löytyy?").fill("chili");
  await page.getByLabel("Ruokavalio").fill("kasvis");
  await page.getByLabel("Muita toiveita?").fill("Edullista");
  await page.getByRole("button", { name: /Ehdota/ }).click();
  await expect(page.getByRole("article")).toHaveCount(3);
  await expect(
    page.getByRole("heading", { name: "Kolme ruokaideaa" }),
  ).toBeFocused();
  await expect(page.getByRole("article").first()).toBeInViewport();
  await expect(page.getByText(/allergioita/)).toBeVisible();
  await expect(page.getByRole("article").getByRole("link")).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "Spicy Arrabiata Penne" }).click();
  await expect(
    page.getByRole("heading", { name: "Spicy Arrabiata Penne" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Takaisin ruokaideoihin" }).click();
  await expect(page.getByLabel("Millaista ruokaa haluat?")).toHaveValue(
    "Tulista",
  );
  await expect(page.getByRole("article")).toHaveCount(3);
  expect(requests).toEqual([
    {
      craving: "Tulista",
      minutes: 30,
      ingredients: "chili",
      diet: "kasvis",
      wishes: "Edullista",
    },
  ]);
});

test("puuttuva konfiguraatio ei estä muuta sovellusta", async ({ page }) => {
  await page.route("**/api/recommendations/status", (route) =>
    route.fulfill({ json: { configured: false } }),
  );
  await page.goto("/#/recommendations");
  await expect(page.getByText(/Geminiä ei ole määritetty/)).toBeVisible();
  await page.getByRole("link", { name: "Reseptit", exact: true }).click();
  await expect(page.getByRole("searchbox")).toBeEnabled();
});

test("virheen jälkeen toiveet säilyvät ja haun voi uusia", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/recommendations", (route) =>
    ++calls === 1
      ? route.fulfill({ status: 429, json: { error: "Odota hetki." } })
      : route.fulfill({ json: { recommendations } }),
  );
  await page.goto("/#/recommendations");
  await page.getByLabel("Millaista ruokaa haluat?").fill("Keittoa");
  const button = page.getByRole("button", { name: /Ehdota/ });
  await button.click();
  await expect(page.getByRole("alert")).toHaveText("Odota hetki.");
  await button.click();
  await expect(page.getByRole("article")).toHaveCount(3);
});
