/**
 * Жалобы на слова и задания из Google-таблицы — для разбора Claude.
 *
 *   npm run reports                              — открытые жалобы (по элементам, с текущим контентом)
 *   npm run reports -- --json                    — то же в JSON
 *   npm run reports -- --resolve <id…> --note "что сделано"  — отметить разобранными
 *
 * Семейный код — в .env.local (FAMILY_CODE=…), файл не коммитится (.env* в .gitignore).
 */
import { existsSync, readFileSync } from 'node:fs';
import { SYNC_URL } from '../src/sync/config';
import words from '../content/items/words.json';
import phrases from '../content/items/phrases.json';

interface Row {
  id: string; profileId: string; itemId: string; where: string; reasons: string;
  comment: string; context: string; at: string; deviceId: string; receivedAt: string;
}

const REASON_RU: Record<string, string> = {
  picture: 'картинка не та', text: 'ошибка в слове или переводе', example: 'плохой пример',
  exercise: 'неправильное задание', remove: 'удалить слово', other: 'другое',
};

function familyCode(): string {
  const fromEnv = process.env.FAMILY_CODE;
  const file = '.env.local';
  const fromFile = existsSync(file)
    ? readFileSync(file, 'utf8').split('\n').map((l) => l.match(/^\s*FAMILY_CODE\s*=\s*(.*)\s*$/)?.[1]).find(Boolean)
    : undefined;
  const code = (fromEnv ?? fromFile ?? '').replace(/^["']|["']$/g, '').trim().toUpperCase().replace(/[\s\-‐-—]+/g, '');
  if (!code) {
    console.error('Нет семейного кода: добавь строку FAMILY_CODE=… в файл .env.local в корне проекта.');
    process.exit(2);
  }
  return code;
}

async function call(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const res = await fetch(SYNC_URL, { method: 'POST', body: JSON.stringify({ ...body, code: familyCode() }) });
  const reply = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!reply?.ok) {
    const err = reply?.error === 'bad-code' ? 'неверный семейный код' : reply?.error === 'bad-request'
      ? 'сервер не знает жалоб — обнови скрипт в Apps Script и сделай новое развёртывание' : `ответ ${res.status}`;
    console.error(`Не получилось: ${err}.`);
    process.exit(1);
  }
  return reply;
}

const items = new Map([...words, ...phrases].map((i) => [i.id, i as { id: string; el: string; ru: string[]; retired?: boolean }]));

async function main() {
  const args = process.argv.slice(2);
  const r = args.indexOf('--resolve');
  if (r >= 0) {
    const n = args.indexOf('--note');
    const ids = args.slice(r + 1, n > r ? n : undefined).filter((a) => !a.startsWith('--'));
    const note = n >= 0 ? args[n + 1] ?? '' : '';
    const reply = await call({ action: 'resolve', ids, note });
    console.log(`Отмечено разобранными: ${reply.resolved}`);
    return;
  }
  const { reports } = (await call({ action: 'reports' })) as { reports: Row[] };
  if (args.includes('--json')) {
    console.log(JSON.stringify(reports, null, 2));
    return;
  }
  if (!reports.length) {
    console.log('Открытых жалоб нет.');
    return;
  }
  const byItem = new Map<string, Row[]>();
  for (const x of reports) byItem.set(x.itemId, [...(byItem.get(x.itemId) ?? []), x]);
  console.log(`Открытых жалоб: ${reports.length} (элементов: ${byItem.size})\n`);
  for (const [itemId, rows] of byItem) {
    const item = items.get(itemId);
    console.log(`■ ${itemId}${item ? ` — ${item.el} — ${item.ru.join(', ')}${item.retired ? ' [retired]' : ''}` : ' — нет в контенте'}`);
    for (const x of rows) {
      const reasons = x.reasons.split(',').map((s) => REASON_RU[s.trim()] ?? s.trim()).filter(Boolean).join('; ');
      console.log(`  • [${x.id}] ${x.at.slice(0, 16).replace('T', ' ')} ${x.profileId}, ${x.where}: ${reasons || '—'}`);
      if (x.comment) console.log(`    «${x.comment}»`);
      console.log(x.context.split('\n').map((l) => `    | ${l}`).join('\n'));
    }
    console.log('');
  }
}

main();
