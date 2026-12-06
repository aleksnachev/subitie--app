// Източник: feverup.com/bg/plovdiv-bulgaria — Candlelight концерти и др. (чрез браузър).
// Страницата се сглобява с JavaScript; всяка карта има data-атрибути с id, име, цена и първа дата.
// robots.txt позволява страниците на градовете (забранени са профил, покупка и т.н.).
import { visit } from "../lib/browser.mjs";
import { sofiaIso } from "../lib/html.mjs";
import { guessCategory } from "../lib/normalize.mjs";

export const sourceName = "Fever";
export const needsBrowser = true;

export default async function () {
  const res = await visit("https://feverup.com/bg/plovdiv-bulgaria", () => false, {
    evaluate: () => [...document.querySelectorAll("a[data-plan-id]")].map((a) => ({
      id: a.dataset.planId, name: a.dataset.planName, price: a.dataset.planPrice, currency: a.dataset.planCurrency,
      date: a.dataset.planDate, title: a.getAttribute("title") || "", href: a.getAttribute("href"),
      img: a.querySelector("img")?.getAttribute("src"),
      text: a.innerText,
    })),
  });
  if (!res) { console.log("   (Playwright не е инсталиран — пропускам)"); return []; }

  const seen = new Set();
  return (res.result || []).filter((c) => c.id && c.date && !seen.has(c.id) && seen.add(c.id)).map((c) => {
    // Часът в data-plan-date е „стенен“ час на мястото (Fever го пише с +00:00) → тълкуваме го като българско време
    const m = c.date.match(/(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    const venue = c.title.includes(" - ") ? c.title.split(" - ").slice(1).join(" - ").trim() : "Пловдив";
    const range = (c.text.match(/\d{1,2}\s+[а-я]{3}\.?\s*-\s*\d{1,2}\s+[а-я]{3}\.?/i) || [])[0];
    const cat = guessCategory(c.name);
    return {
      id: `fever-${c.id}`,
      title: c.name,
      category: /candlelight/i.test(c.name) ? "classical" : cat === "other" ? "concert" : cat,
      start: sofiaIso(+m[1], +m[2], +m[3], +m[4], +m[5]),
      venue,
      price: c.price ? `от ${(+c.price).toFixed(0)} €` : undefined,
      url: "https://feverup.com" + c.href,
      image: c.img,
      description: range ? `Няколко дати: ${range}. Виж всички дати във Fever.` : undefined,
      sessions: range ? 2 : undefined,
      source: sourceName,
    };
  });
}
