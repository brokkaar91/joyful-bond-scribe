// Copies the app's facts and manual into the website before every build.
// The manual leaves out the chapters and articles of modules the app ships
// without (its "off" list, kept in step with src/config/features.ts by
// src/lib/__tests__/manual.test.ts), so /help never explains a switch that
// isn't in the app.
import fs from 'node:fs';

fs.copyFileSync('../src/data/facts.json', 'src/data/facts.json');

const manual = JSON.parse(fs.readFileSync('../src/data/manual.json', 'utf8'));
const shipped = (item) => !item.module || !manual.off.includes(item.module);
const chapters = manual.chapters
  .filter(shipped)
  .map((c) => ({ ...c, articles: c.articles.filter(shipped).map((a) => ({ ...a, steps: a.steps.filter(shipped) })) }))
  .filter((c) => c.articles.length > 0);
const keys = new Set(chapters.flatMap((c) => c.articles.map((a) => `${c.id}/${a.id}`)));
const spots = Object.fromEntries(Object.entries(manual.spots).filter(([, key]) => keys.has(key)));
fs.writeFileSync('src/data/manual.json', JSON.stringify({ off: manual.off, chapters, spots }, null, 1) + '\n');
