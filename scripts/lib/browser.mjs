// Истински браузър без екран (Playwright/Chromium) за сайтове, които се сглобяват с JavaScript.
//
// Правила, които спазваме:
//  - Представяме се честно (UA съдържа „subitie-bot“) — не се маскираме като човек.
//  - Не заобикаляме защити: ако сайтът върне 403/429 или „проверка дали сте човек“ → спираме.
//  - Не приемаме бисквитки, не влизаме в профили, не пращаме форми.
//  - Малко страници, с пауза между тях.
//
// Ако Playwright не е инсталиран (напр. локално без `npm install`), helper-ът връща null
// и източниците, които зависят от него, просто се пропускат.

export const BOT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 subitie-bot/1.0 (+https://subitie-plus.netlify.app)";

let shared = null;

export async function getBrowser() {
  if (shared) return shared;
  let chromium;
  try { ({ chromium } = await import("playwright")); } catch { return null; }
  const browser = await chromium.launch({ headless: true });
  shared = browser;
  process.on("exit", () => { try { browser.close(); } catch {} });
  return browser;
}

export async function closeBrowser() {
  if (shared) { await shared.close().catch(() => {}); shared = null; }
}

/**
 * Отваря страница като посетител и събира JSON отговорите, които самата страница зарежда.
 * @param {string} url
 * @param {(responseUrl: string) => boolean} want – кои отговори ни интересуват
 * @returns {{ html: string, json: Array<{url: string, data: any}> } | null}
 */
export async function visit(url, want = () => false, { waitMs = 4000 } = {}) {
  const browser = await getBrowser();
  if (!browser) return null;
  const ctx = await browser.newContext({ userAgent: BOT_UA, locale: "bg-BG", timezoneId: "Europe/Sofia" });
  const page = await ctx.newPage();
  const json = [];
  page.on("response", async (res) => {
    try {
      if (want(res.url()) && /json/.test(res.headers()["content-type"] || "")) json.push({ url: res.url(), data: await res.json() });
    } catch {}
  });
  try {
    const res = await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
    const status = res?.status() || 0;
    if (status === 403 || status === 429) throw new Error(`Сайтът отказа достъп (${status}) — не заобикаляме`);
    const html = await page.content();
    if (/cf-chl|challenge-platform|captcha/i.test(html)) throw new Error("Сайтът иска проверка „човек ли сте“ — не заобикаляме");
    await page.waitForTimeout(waitMs);
    return { html: await page.content(), json };
  } finally {
    await ctx.close();
  }
}
