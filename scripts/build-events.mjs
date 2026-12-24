#!/usr/bin/env node
/**
 * Събира събитията от всички източници → data/events.json
 *
 *   node scripts/build-events.mjs
 *
 * Пуска се автоматично всяка неделя сутрин от GitHub Actions (.github/workflows/update-events.yml).
 * Ако events.json се промени, GitHub Action-ът го commit-ва и Netlify публикува наново.
 *
 * Всеки източник е отделен файл в scripts/sources/ и връща масив от „сурови“ събития.
 * Тук те се уеднаквяват, премахват се дубликати и стари събития.
 */
import { writeFile, readFile, readdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { normalize, dedupe } from "./lib/normalize.mjs";
import { carryOver } from "./lib/carry-over.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "data", "events.json");
const KEEP_AFTER_END_DAYS = 7;

const sourcesDir = path.join(ROOT, "scripts", "sources");
const files = (await readdir(sourcesDir)).filter((f) => f.endsWith(".mjs")).sort();

const all = [];
const failedSources = new Set(); // дали са грешка или 0 събития
const status = {}; // data/status.json — кой източник колко събития е дал и какви грешки е имал
for (const file of files) {
  const mod = await import(pathToFileURL(path.join(sourcesDir, file)).href);
  const name = file.replace(/\.mjs$/, "");
  if (mod.enabled === false) { console.log(`⏭  ${file} (изключен)`); status[name] = { status: "изключен" }; continue; }
  // Събираме предупрежденията на източника (напр. „страница X не се отвори“)
  const warnings = [];
  const origWarn = console.warn;
  console.warn = (...a) => { warnings.push(a.join(" ").trim().slice(0, 200)); origWarn(...a); };
  const t0 = Date.now();
  try {
    const raw = await mod.default();
    const ok = raw.map((r) => normalize(r, mod.sourceName || file)).filter(Boolean);
    console.log(`✓  ${file}: ${ok.length} събития`);
    all.push(...ok);
    if (!ok.length) failedSources.add(mod.sourceName || file);
    status[name] = { status: "ok", events: ok.length };
  } catch (e) {
    // Един счупен източник не трябва да спира останалите
    console.warn(`✗  ${file}: ${e.message}`);
    failedSources.add(mod.sourceName || file);
    status[name] = { status: "грешка", error: e.message.slice(0, 300) };
  } finally {
    console.warn = origWarn;
  }
  if (warnings.length) status[name].warnings = warnings.slice(0, 5);
  console.log(`   (${Math.round((Date.now() - t0) / 1000)} сек.)`);
}

// Затваряме браузъра (ако някой източник го е ползвал), иначе процесът не приключва
await (await import("./lib/browser.mjs")).closeBrowser();

const cutoff = Date.now() - KEEP_AFTER_END_DAYS * 86400000;
let previous = [];
try { previous = JSON.parse(await readFile(OUT, "utf8")).events || []; } catch {}
const kept = carryOver(previous, all, { now: Date.now(), cutoff, failedSources });
console.log(`↺  запазени от предишното обновяване: ${kept.length}`);

const events = dedupe([...all, ...kept])
  .filter((e) => new Date(e.end).getTime() >= cutoff)
  .sort((a, b) => a.start.localeCompare(b.start));

const out = {
  generatedAt: new Date().toISOString(),
  demo: events.some((e) => e.demo),
  count: events.length,
  events,
};
await writeFile(OUT, JSON.stringify(out, null, 2) + "\n");
await writeFile(path.join(ROOT, "data", "status.json"), JSON.stringify({ generatedAt: out.generatedAt, sources: status }, null, 2) + "\n");
console.log(`\n→ data/events.json: ${events.length} събития`);
