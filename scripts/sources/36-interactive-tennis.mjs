// Източник: interactive-tennis.com/tournaments — любителски тенис турнири (чрез браузър).
// Страницата зарежда предстоящите турнири с града им; взимаме само тези в Пловдив.
// robots.txt забранява директни заявки с „?page=“, затова не викаме API-то им —
// отваряме само страницата, която е позволена, и четем каквото тя сама зарежда.
import { visit } from "../lib/browser.mjs";

export const sourceName = "Interactive Tennis";
export const needsBrowser = true;

export default async function () {
  const res = await visit("https://interactive-tennis.com/tournaments", (u) => /\/api\/tournaments\/pages/.test(u));
  if (!res) { console.log("   (Playwright не е инсталиран — пропускам)"); return []; }
  return res.json.flatMap((j) => j.data?.data || [])
    .filter((t) => /Пловдив/.test(`${t.city?.name} ${t.court?.city?.name || ""}`))
    .map((t) => {
      const r = t.registrationCriteria || {};
      return {
        id: `itennis-${t.id}`,
        title: t.name,
        category: "tennis",
        start: `${t.startDate}T00:00:00+02:00`,
        end: t.endDate && t.endDate !== t.startDate ? `${t.endDate}T23:59:00+02:00` : undefined,
        allDay: true,
        venue: t.court?.name ? `${t.court.name}, Пловдив` : "Пловдив",
        price: r.price ? `${(+r.price).toFixed(0)} € такса` : undefined,
        url: `https://interactive-tennis.com/tournaments/${t.id}`,
        description: [
          t.category?.name && `Категория: ${t.category.name}`,
          r.itnFrom && `Ниво ИТН: ${(+r.itnTo).toFixed(0)}–${(+r.itnFrom).toFixed(0)}`,
          t.surface?.name && `Настилка: ${t.surface.name}`,
          r.endDate && `Записване до ${r.endDate.split("-").reverse().join(".")}`,
        ].filter(Boolean).join("\n"),
        source: sourceName,
      };
    });
}
