#!/usr/bin/env node
/**
 * Решава дали автоматичното пускане трябва да обнови събитията: само в неделя
 * (българско време) и само веднъж.
 *
 * Защо е нужно: GitHub пуска разписанията със закъснение от 1 до 20 часа. Затова
 * update-events.yml има няколко опита около неделя сутрин; първият, който се падне
 * в неделя, обновява, а останалите спират тук за няколко секунди.
 */
import { readFileSync, appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const TZ = "Europe/Sofia";
const day = (d) => d.toLocaleDateString("en-CA", { timeZone: TZ });
const weekday = (d) => d.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" });

export function shouldUpdate(now, lastUpdate) {
  if (weekday(now) !== "Sun") return false;
  return !lastUpdate || day(new Date(lastUpdate)) !== day(now);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let last = null;
  try { last = JSON.parse(readFileSync(new URL("../data/events.json", import.meta.url), "utf8")).generatedAt; } catch {}
  const run = shouldUpdate(new Date(), last);
  console.log(run ? "Неделя е и още не е обновявано → обновяваме." : `Пропускаме (последно обновяване: ${last}).`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `run=${run}\n`);
}
