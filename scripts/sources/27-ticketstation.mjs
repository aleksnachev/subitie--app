// Източник: ticketstation.bg — чрез истински браузър (Playwright).
//
// Сайтът е JavaScript приложение: обикновената заявка вижда празна страница, а данните
// идват от API-то на платформата им (urboapp), което работи само от самия сайт.
// Затова отваряме страницата „Концерти“ като посетител и четем списъка, който страницата
// сама зарежда (всички събития в каталога, с град и дати). Не викаме API-то директно,
// не ползваме ключове и не заобикаляме нищо — виждаме същото, което вижда всеки посетител.
// Сайтът няма robots.txt, т.е. не забранява автоматичен достъп.
import { visit } from "../lib/browser.mjs";
import { sofiaIso } from "../lib/html.mjs";
import { PLOVDIV_AREA } from "../lib/jsonld.mjs";

export const sourceName = "Ticketstation";
export const needsBrowser = true;

const CATEGORY = {
  "Концерти": "concert", "Фестивали": "festival", "Театър": "theatre", "Култура": "theatre",
  "Спорт": "sport-other", "Стендъп": "standup", "Детски": "kids", "Изложби": "exhibition",
};
// Постоянни места (музеи, атракции, турове) не са събития
const SKIP = /Атракции|Преживявания|Турове|Екстремни|Активности|Музеи|Дарения/i;

export default async function () {
  const res = await visit("https://ticketstation.bg/bg/concerts", (u) => /urboapp\.com\/api\/events\/autocomplete/.test(u));
  if (!res) { console.log("   (Playwright не е инсталиран — пропускам)"); return []; }
  const items = res.json.flatMap((j) => (Array.isArray(j.data) ? j.data : j.data?.data || []));
  const maxYear = new Date().getFullYear() + 2;

  return items
    .filter((e) => PLOVDIV_AREA.test(`${e.city} ${e.event_location || ""}`))
    .filter((e) => !SKIP.test(e.cat_name || ""))
    .filter((e) => {
      const a = new Date(e.first_date?.replace(" ", "T")), b = new Date(e.last_date?.replace(" ", "T"));
      return !isNaN(a) && a.getFullYear() <= maxYear && (b - a) < 45 * 86400000;
    })
    .map((e) => {
      const iso = (s) => { const [d, t] = s.split(" "); const [y, m, dd] = d.split("-").map(Number); const [hh, mm] = t.split(":").map(Number); return sofiaIso(y, m, dd, hh, mm); };
      const multi = e.first_date.slice(0, 10) !== e.last_date.slice(0, 10);
      return {
        id: `ts-${e.id}`,
        title: e.name || e.place_name,
        category: CATEGORY[e.cat_name] || (e.festival ? "festival" : "concert"),
        start: iso(e.first_date),
        end: multi ? iso(e.last_date.slice(0, 10) + " 23:59:00") : undefined,
        venue: (e.event_location || "").replace(/^Пловдив\s*/i, "").replace(/ROWING CANAL/i, "Гребна база").trim() || "Пловдив",
        price: e.min_price ? `от ${(+e.min_price).toFixed(0)} €` : undefined,
        url: `https://ticketstation.bg/bg/e${e.id}-${e.slug}`,
        image: e.image || undefined,
        source: sourceName,
      };
    });
}
