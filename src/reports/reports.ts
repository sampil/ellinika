import { get, update } from 'idb-keyval';
import { getDeviceId, type ProfileId } from '../profiles/profiles';
import type { Item } from '../content/types';
import type { Exercise } from '../session/exercises';

export const REASONS = [
  { id: 'picture', label: 'Картинка не та' },
  { id: 'text', label: 'Ошибка в слове или переводе' },
  { id: 'example', label: 'Плохой пример' },
  { id: 'exercise', label: 'Неправильное задание' },
  { id: 'remove', label: 'Удалить слово' },
  { id: 'other', label: 'Другое' },
] as const;
export type Reason = (typeof REASONS)[number]['id'];

/** A complaint about an item, its card or an exercise; fixed later in bulk by Claude. */
export interface Report {
  id: string;
  profileId: ProfileId;
  itemId: string;
  /** Where it was raised: an exercise kind, or «list» for the word list. */
  where: string;
  reasons: Reason[];
  comment: string;
  /** What was on the screen: the item and the exercise's options. */
  context: string;
  at: string;
  deviceId: string;
}

const key = (p: ProfileId) => `reports:${p}`;
const sentKey = (p: ProfileId) => `reports-sent:${p}`;

const brief = (i: Item) => `${i.el} — ${i.ru.join(', ')}`;

/** A short, readable account of what the learner saw. */
export function describe(item: Item, exercise?: Exercise, answer?: string): string {
  const lines = [`${item.id}: ${brief(item)}`];
  if (item.type === 'word' && item.emoji) lines.push(`эмодзи: ${item.emoji}`);
  if (item.pic) lines.push(`схема: ${item.pic}`);
  if (item.type === 'word' && item.example) lines.push(`пример: ${item.example.el} — ${item.example.ru}`);
  if (exercise) {
    lines.push(`задание: ${exercise.kind}`);
    if ('options' in exercise && exercise.options.length) {
      lines.push(`варианты: ${exercise.options.map((o) => (typeof o === 'string' ? o : brief(o))).join(' | ')}`);
    }
    if (exercise.kind === 'fill-gap') lines.push(`фраза: ${exercise.phrase.id}: ${brief(exercise.phrase)}`);
    if (exercise.kind === 'pairs') lines.push(`пары: ${exercise.items.map(brief).join(' | ')}`);
    if (exercise.kind === 'build-phrase') lines.push(`плитки: ${exercise.tiles.join(' ')}`);
  }
  if (answer) lines.push(`ответ ученика: ${answer}`);
  return lines.join('\n').slice(0, 2000);
}

export async function addReport(r: Omit<Report, 'id' | 'at' | 'deviceId'>): Promise<Report> {
  const report: Report = { ...r, id: crypto.randomUUID(), at: new Date().toISOString(), deviceId: getDeviceId() };
  await update<Report[]>(key(r.profileId), (old) => [...(old ?? []), report]);
  return report;
}

export async function getReports(p: ProfileId): Promise<Report[]> {
  return (await get<Report[]>(key(p))) ?? [];
}

export async function getUnsentReports(p: ProfileId): Promise<Report[]> {
  const sent = new Set((await get<string[]>(sentKey(p))) ?? []);
  return (await getReports(p)).filter((r) => !sent.has(r.id));
}

export async function markReportsSent(p: ProfileId, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await update<string[]>(sentKey(p), (old) => [...new Set([...(old ?? []), ...ids])]);
}
