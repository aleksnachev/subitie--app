// Източник: endurance.bg/races — бягане, колоездене, триатлон (национален календар).
// В списъка всеки ред е „Име – дати, Град, Вид, дистанции“ → филтрираме по Пловдивска област.
// Страницата на всяко състезание има schema.org SportsEvent (описание, снимка, цени, организатор).
import { getHtml, sleep, text, decode } from "../lib/html.mjs";
import { eventsFromJsonLd, fromSchema, PLOVDIV_AREA } from "../lib/jsonld.mjs";

export const sourceName = "Endurance.bg";
const BASE = "https://endurance.bg";

const SPORT = { Running: "running", Cycling: "cycling", Triathlon: "running", Swimming: "sport-other" };

export default async function () {
  const html = await getHtml(BASE + "/races");
  const rows = [...html.matchAll(/<li><a href="(\/races\/[^"]+)">([\s\S]*?)<\/a>\s*–\s*([^<]+)<\/li>/g)]
    .map((m) => ({ path: m[1], name: text(m[2]), info: decode(m[3]) }))
    .filter((r) => PLOVDIV_AREA.test(r.info.split(",").slice(0, 2).join(",")));

  const out = [];
  for (const r of rows) {
    try {
      const page = await getHtml(BASE + r.path);
      const e = eventsFromJsonLd(page)[0];
      if (!e) continue;
      const raw = fromSchema(e, sourceName);
      const offers = (Array.isArray(e.offers) ? e.offers : e.offers ? [e.offers] : []).map((o) => +o.price).filter((p) => p > 0);
      const kind = r.info.split(",")[2]?.trim(); // напр. „Шосейно бягане“
      const dist = r.info.split(",").slice(3).join(",").trim();
      out.push({
        ...raw,
        id: `end-${r.path.split("/").pop()}`,
        url: BASE + r.path,
        category: /колоезд|вело|MTB|XCM/i.test(kind || "") ? "cycling" : SPORT[e.sport] || "running",
        price: offers.length ? `от ${Math.min(...offers)} €` : undefined,
        venue: raw.venue && raw.venue !== "Пловдив" ? raw.venue : r.info.split(",")[1]?.trim() || "Пловдив",
        description: [kind && `Вид: ${kind}`, dist && `Дистанции: ${dist}`, raw.description].filter(Boolean).join("\n"),
      });
    } catch (err) { console.warn(`   endurance ${r.path}: ${err.message}`); }
    await sleep(300);
  }
  return out;
}
