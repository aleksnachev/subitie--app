/**
 * Кои събития от предишното обновяване да запазим, въпреки че сайтът вече не ги връща:
 *  1. Приключилите — повечето сайтове ги свалят веднага, а ние ги показваме още 7 дни.
 *  2. Предстоящите от източник, който този път е дал грешка или 0 събития — обновяваме
 *     веднъж седмично и един временен проблем не трябва да ги скрие за цяла седмица.
 * Ръчно въведените (data/manual.json) не се пазят: ако ги няма там, някой ги е изтрил нарочно.
 */
const MANUAL = "съБИТИЕ+";

export function carryOver(previous, fresh, { now, cutoff, failedSources }) {
  const freshIds = new Set(fresh.map((e) => e.id));
  return previous.filter((e) => {
    if (freshIds.has(e.id) || e.demo || e.source === MANUAL) return false;
    const end = new Date(e.end).getTime();
    if (end < cutoff) return false;
    return end < now || failedSources.has(e.source);
  });
}
