// Източник: platform.rowingbulgaria.com/public/competitions — състезания на Федерацията по гребане.
// Почти всички се провеждат на Гребния канал в Пловдив. Страницата е JavaScript приложение →
// отваряме я с браузър и четем таблицата (не викаме /api/ — той е забранен в robots.txt).
import { visit } from "../lib/browser.mjs";
import { sofiaIso } from "../lib/html.mjs";
import { PLOVDIV_AREA } from "../lib/jsonld.mjs";

export const sourceName = "Федерация по гребане";
export const needsBrowser = true;
const URL = "https://platform.rowingbulgaria.com/public/competitions";

export default async function () {
  const res = await visit(URL, () => false, {
    evaluate: () => [...document.querySelectorAll("tbody tr")].map((tr) => [...tr.querySelectorAll("td")].map((td) => td.innerText.trim())),
  });
  if (!res) { console.log("   (Playwright не е инсталиран — пропускам)"); return []; }
  return (res.result || [])
    .filter((c) => c.length >= 5 && !/Завършено|Отменено/i.test(c[2]) && PLOVDIV_AREA.test(c[4]))
    .map(([short, name, status, date, place]) => {
      const m = date.match(/(\d{2})\.(\d{2})\.(\d{4})/);
      if (!m) return null;
      return {
        id: `rowing-${short}-${m[3]}${m[2]}${m[1]}`,
        title: name || short,
        category: "rowing",
        start: sofiaIso(+m[3], +m[2], +m[1], 0, 0),
        allDay: true,
        venue: /гребен|rowing/i.test(place) ? "Гребна база Пловдив" : place,
        url: URL,
        description: `Статус: ${status}`,
        source: sourceName,
      };
    })
    .filter(Boolean);
}
