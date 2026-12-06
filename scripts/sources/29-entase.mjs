// Източник: entase.com — билетна платформа на театри (ДКТ, Театър „Хамелеон“, „Кутията“ и др.).
// Чрез браузър: страницата „Събития за Пловдив“ зарежда списък с постановки; страницата на всяка
// постановка зарежда датите ѝ. Четем само това, което страниците сами показват на посетител.
// robots.txt не забранява нищо.
import { visit } from "../lib/browser.mjs";
import { sofiaIso, sleep } from "../lib/html.mjs";
import { guessCategory } from "../lib/normalize.mjs";

export const sourceName = "Entase";
export const needsBrowser = true;
const BASE = "https://www.entase.com";

export default async function () {
  const list = await visit(`${BASE}/explore/bg/plovdiv`, (u) => /\/api\/upcoming\/productions/.test(u));
  if (!list) { console.log("   (Playwright не е инсталиран — пропускам)"); return []; }
  const allProductions = list.json.flatMap((j) => j.data?.productions || []);
  const productions = allProductions
    .filter((p) => p.upcomingEvents?.some((e) => /Пловдив|Plovdiv/i.test(`${e.location?.cityName} ${e.location?.stateName}`)));
  if (!productions.length) console.warn(`   entase: ${list.json.length} отговора, ${allProductions.length} постановки, 0 в Пловдив`);
  let empty = 0;

  const out = [];
  for (const p of productions.slice(0, 40)) {
    try {
      const page = await visit(BASE + p.url, (u) => /\/api\/embed\/getevents/.test(u), { waitMs: 2000 });
      const events = page.json.flatMap((j) => j.data?.events || [])
        .filter((e) => e.production?.id === p.id && /Пловдив|Plovdiv/i.test(`${e.location?.cityName} ${e.location?.stateName}`));
      if (!events.length && ++empty === 1) console.warn(`   entase: ${p.url} — ${page.json.length} отговора с дати, 0 събития`);
      const tags = (p.tagRefs || []).map((t) => t.alias).join(" ");
      const cat = guessCategory(`${p.title} ${tags}`);
      for (const e of events) {
        const m = (e.dateStart || "").match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
        if (!m) continue;
        const start = sofiaIso(+m[1], +m[2], +m[3], +m[4], +m[5]);
        out.push({
          id: `entase-${e.id}`,
          title: p.title,
          category: cat === "other" ? "theatre" : cat,
          ages: p.minAgeRestriction >= 16 ? ["18-40", "40plus"] : p.minAgeRestriction && p.minAgeRestriction <= 6 ? ["all", "under18"] : undefined,
          start,
          // Продължителността е известна → точен край (за баджовете „На живо“/„Приключило“)
          end: p.length ? new Date(new Date(start).getTime() + p.length * 60000).toISOString() : undefined,
          venue: e.location?.placeName && !/^(Пловдив|Plovdiv),/i.test(e.location.placeName) ? e.location.placeName : e.location?.address,
          address: e.location?.address,
          price: e.isFree ? "Безплатно" : e.priceRange?.min ? `от ${e.priceRange.min} €` : undefined,
          url: BASE + p.url,
          image: p.photos?.poster?.medium || p.photos?.postersquare?.medium,
          description: [tags && `С участието на: ${tags}`, p.minAgeRestriction ? `Възраст: ${p.minAgeRestriction}+` : "", p.length ? `Продължителност: ${p.length} мин.` : ""].filter(Boolean).join("\n") || undefined,
          source: sourceName,
        });
      }
    } catch (err) { console.warn(`   entase ${p.url}: ${err.message}`); }
    await sleep(500);
  }
  return out;
}
