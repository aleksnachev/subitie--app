// Източник: bvf.bg (volleyball.bg пренасочва тук) — Българска федерация по волейбол.
// Календарът им се зарежда от публичен адрес без ключ (/competition-api/games), който самата
// страница „Календар“ ползва; сайтът няма robots.txt. Взимаме мачовете в зали в Пловдив
// за следващите 3 месеца. В момента там са основно юношеските първенства.
import { getHtml, sleep } from "../lib/html.mjs";

export const sourceName = "Федерация по волейбол";
const API = "https://www.bvf.bg/competition-api/games";

export default async function () {
  const from = new Date();
  const to = new Date(Date.now() + 90 * 86400000);
  const d = (x) => x.toISOString().slice(0, 10);
  const games = [];
  for (let page = 1; page <= 10; page++) {
    const j = JSON.parse(await getHtml(`${API}?season=${from.getFullYear()}&from=${d(from)}&to=${d(to)}&page=${page}&pageSize=100`));
    games.push(...(j.data || []));
    if (page >= (j.meta?.pagination?.pageCount || 1)) break;
    await sleep(300);
  }
  return games
    .filter((g) => /Пловдив|Plovdiv/i.test(`${g.hall?.name} ${g.hall?.address}`) && g.status !== "cancelled")
    .map((g) => {
      const [hh, mm] = (g.begTime || "00:00").split(":").map(Number);
      const [y, m, dd] = g.begDate.split("-").map(Number);
      return {
        id: `bvf-${g.id}`,
        title: `${g.homeTeam?.displayName} – ${g.awayTeam?.displayName}`,
        category: "volleyball",
        start: `${g.begDate}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00+02:00`,
        allDay: !hh && !mm ? true : undefined,
        venue: g.hall?.name,
        address: g.hall?.address,
        url: g.ticketUrl || "https://www.bvf.bg/calendarMatch",
        description: [g.championship?.label, g.championship?.ageGroup?.name, g.competition?.name].filter(Boolean).join(" · "),
        tentative: g.postponed || undefined,
        source: sourceName,
      };
    });
}
