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
 * @param {{ waitMs?: number, evaluate?: Function }} opts – evaluate: функция, която се изпълнява
 *        в страницата (напр. чете таблица) и резултатът ѝ се връща като `result`
 * @returns {{ html: string, json: Array<{url: string, data: any}>, result?: any } | null}
 */
export async function visit(url, want = () => false, { waitMs = 4000, evaluate } = {}) {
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
    // Истинска проверка „човек ли сте“ = страницата показва САМО нея (заглавие/текст/iframe на captcha).
    // Само споменаване на captcha в кода (напр. ключ за reCAPTCHA или фонов скрипт на Cloudflare) не е проверка.
    const gate = await page.evaluate(() => {
      const t = (document.title + " " + (document.body?.innerText || "").slice(0, 2000)).toLowerCase();
      const iframe = !!document.querySelector('iframe[src*="challenges.cloudflare.com"], iframe[src*="hcaptcha.com"], iframe[src*="recaptcha"][src*="anchor"]');
      return iframe || /just a moment|attention required|verify you are human|checking your browser|проверка дали сте човек|потвърдете, че сте човек/.test(t);
    });
    if (gate) throw new Error("Сайтът иска проверка „човек ли сте“ — не заобикаляме");
    await page.waitForTimeout(waitMs);
    const result = evaluate ? await page.evaluate(evaluate) : undefined;
    return { html: await page.content(), json, result };
  } finally {
    await ctx.close();
  }
}
