import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const POS = ['noun', 'verb', 'adj', 'adv', 'pron', 'other'];
const ARTICLES = ['ο', 'η', 'το', 'οι', 'τα'];
const LATIN = /[a-zA-Z]/;
/** Own pictures, drawn in src/ui/pictures.tsx. */
const PIC = /^(place:(on|above|under|in|out|next|front|behind|between|near|far|left|right)|obj:(table|shelf|wardrobe)|day:(today|tomorrow|yesterday)|time:(before|after|now|later)|pron:(1s|2s|3sm|3sf|3sn|1p|2p|3pm|3pf|3pn)(:acc)?|color:#[0-9a-f]{6}|ord:[1-9]|num:\d{1,3}|nat:\S+:(m|f)|lang:\S+|scene:(on|in|behind|between):(shelf|wardrobe|chair|sofa|table)(:(shelf|wardrobe|chair|sofa|table))?)$/u;

type Rec = Record<string, unknown>;

export interface ValidateInput {
  words: unknown;
  phrases: unknown;
  lessons: unknown;
  lock: string[];
  topics?: unknown;
}

export function validate({ words, phrases, lessons, lock, topics = [] }: ValidateInput): string[] {
  const errors: string[] = [];
  if (!Array.isArray(words)) return ['words.json must be an array'];
  if (!Array.isArray(phrases)) return ['phrases.json must be an array'];
  if (!Array.isArray(lessons)) return ['lessons.json must be an array'];

  const lessonIds = new Set<string>();
  for (const l of lessons as Rec[]) {
    if (typeof l.id !== 'string' || typeof l.title !== 'string' || !Array.isArray(l.pages)) {
      errors.push(`invalid lesson ${JSON.stringify(l.id)}`);
      continue;
    }
    if (lessonIds.has(l.id)) errors.push(`duplicate lesson ${l.id}`);
    if (typeof l.added !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(l.added)) errors.push(`${l.id}: added must be YYYY-MM-DD`);
    lessonIds.add(l.id);
  }

  const seen = new Set<string>();
  const check = (it: Rec, kind: 'word' | 'phrase') => {
    const id = String(it.id);
    const prefix = kind === 'word' ? 'w-' : 'p-';
    if (typeof it.id !== 'string' || !/^[a-z0-9-]+$/.test(id) || !id.startsWith(prefix)) {
      errors.push(`bad id ${id}: expected ${prefix}[a-z0-9-]+`);
    }
    if (seen.has(id)) errors.push(`duplicate id ${id}`);
    seen.add(id);
    if (it.type !== kind) errors.push(`${id}: type must be ${kind}`);
    if (typeof it.el !== 'string' || !it.el.trim()) errors.push(`${id}: el is empty`);
    else if (LATIN.test(it.el)) errors.push(`${id}: el contains latin letters: ${it.el}`);
    if (!Array.isArray(it.ru) || it.ru.length === 0 || it.ru.some((r) => typeof r !== 'string' || !r.trim())) {
      errors.push(`${id}: ru must be a non-empty list of strings`);
    }
    if (!Array.isArray(it.tags)) errors.push(`${id}: tags must be a list`);
    if (!lessonIds.has(String(it.lesson))) errors.push(`${id}: unknown lesson ${String(it.lesson)}`);
    if (kind === 'word') {
      if (!POS.includes(String(it.pos))) errors.push(`${id}: bad pos ${String(it.pos)}`);
      if (it.article !== undefined) {
        if (it.pos !== 'noun') errors.push(`${id}: article only allowed on nouns`);
        if (!ARTICLES.includes(String(it.article))) errors.push(`${id}: bad article ${String(it.article)}`);
      }
      const ex = it.example as Rec | undefined;
      if (ex !== undefined && (typeof ex.el !== 'string' || typeof ex.ru !== 'string' || LATIN.test(ex.el))) {
        errors.push(`${id}: bad example`);
      }
    } else if (it.tiles !== undefined) {
      if (!Array.isArray(it.tiles) || it.tiles.length < 2) errors.push(`${id}: tiles must have 2+ entries`);
    }
  };
  for (const w of words as Rec[]) check(w, 'word');
  for (const p of phrases as Rec[]) check(p, 'phrase');

  // pictures, hints and opposites
  const wordIds = new Set((words as Rec[]).map((w) => String(w.id)));
  const exactSeen = new Map<string, string>();
  for (const it of [...(words as Rec[]), ...(phrases as Rec[])]) {
    const id = String(it.id);
    if (it.pic !== undefined && (typeof it.pic !== 'string' || !PIC.test(it.pic))) errors.push(`${id}: bad pic ${String(it.pic)}`);
    if (it.hint !== undefined && (typeof it.hint !== 'string' || !it.hint.trim())) errors.push(`${id}: bad hint`);
    if (it.exact !== undefined) {
      const key = it.pic ? `pic:${String(it.pic)}` : it.emoji ? `emoji:${String(it.emoji)}` : null;
      if (it.type !== 'word' || it.exact !== true || !key) errors.push(`${id}: exact needs a word with a picture`);
      else if (!it.retired) {
        // an exact picture is a question with one answer: no two words may share it
        if (exactSeen.has(key)) errors.push(`${id}: exact picture ${key} is also ${exactSeen.get(key)}`);
        exactSeen.set(key, id);
      }
    }
    if (it.opposite !== undefined) {
      const o = (words as Rec[]).find((w) => w.id === it.opposite);
      if (it.type !== 'word' || !wordIds.has(String(it.opposite)) || it.opposite === it.id) errors.push(`${id}: bad opposite ${String(it.opposite)}`);
      else if (o && o.opposite !== it.id) errors.push(`${id}: opposite ${String(it.opposite)} does not point back`);
    }
  }

  if (!Array.isArray(topics)) errors.push('topics.json must be an array');
  else {
    const topicIds = new Set<string>();
    const all = [...(words as Rec[]), ...(phrases as Rec[])];
    for (const t of topics as Rec[]) {
      const tags = (t.tags ?? []) as unknown[];
      const pos = (t.pos ?? []) as unknown[];
      if (typeof t.id !== 'string' || typeof t.title !== 'string' || !Array.isArray(tags) || !Array.isArray(pos)) {
        errors.push(`invalid topic ${JSON.stringify(t.id)}`);
        continue;
      }
      if (topicIds.has(t.id)) errors.push(`duplicate topic ${t.id}`);
      topicIds.add(t.id);
      const hits = all.filter((i) => (i.tags as string[]).some((g) => tags.includes(g)) || pos.includes(i.pos));
      if (!hits.length) errors.push(`topic ${t.id} matches no items`);
    }
  }

  for (const id of lock) {
    if (!seen.has(id)) errors.push(`missing locked id ${id} (use retired: true)`);
  }
  return errors;
}

function main() {
  const root = resolve(import.meta.dirname, '..');
  const read = (p: string) => JSON.parse(readFileSync(resolve(root, p), 'utf8'));
  const words = read('content/items/words.json');
  const phrases = read('content/items/phrases.json');
  const lessons = read('content/lessons.json');
  const topics = read('content/topics.json');
  const lock: string[] = read('content/ids.lock.json');
  const errors = validate({ words, phrases, lessons, lock, topics });
  if (errors.length) {
    for (const e of errors) console.error('✗', e);
    console.error(`${errors.length} error(s)`);
    process.exit(1);
  }
  const ids = [...(words as Rec[]), ...(phrases as Rec[])].map((i) => String(i.id));
  if (process.argv.includes('--update-lock')) {
    const merged = [...lock, ...ids.filter((id) => !lock.includes(id))];
    writeFileSync(resolve(root, 'content/ids.lock.json'), JSON.stringify(merged, null, 2) + '\n');
    console.log(`lock: ${merged.length} ids (${merged.length - lock.length} new)`);
  }
  console.log(`✓ ${ids.length} items, ${(lessons as unknown[]).length} lessons`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
