// The Apps Script runs on Google's servers; here it runs in Node with fake Google services.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const SOURCE = readFileSync('server/apps-script.gs', 'utf8');

/** A fake spreadsheet that, like Google Sheets, turns ISO date strings into Dates unless the cells are plain text. */
function fakeGoogle(code: string | null) {
  const sheets = new Map<string, { rows: unknown[][]; text: boolean }>();
  const sheetApi = (name: string) => {
    const s = sheets.get(name)!;
    const conv = (v: unknown) => (!s.text && typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) ? new Date(v) : v);
    const shown = (v: unknown) => (v instanceof Date ? v.toLocaleString('ru-RU') : String(v ?? ''));
    return {
      appendRow: (r: unknown[]) => { s.rows.push(r.map(conv)); },
      setFrozenRows: () => {},
      getLastRow: () => s.rows.length,
      getRange: (a: number | string, col?: number, n?: number, w?: number) => {
        if (typeof a === 'string') return { setNumberFormat: (f: string) => { if (f === '@') s.text = true; } };
        const row = a - 1;
        return {
          getValues: () => s.rows.slice(row, row + n!).map((r) => r.slice(col! - 1, col! - 1 + w!)),
          getDisplayValues: () => s.rows.slice(row, row + n!).map((r) => r.slice(col! - 1, col! - 1 + w!).map(shown)),
          setValues: (vals: unknown[][]) => { vals.forEach((v, i) => { s.rows[row + i] = v.map(conv); }); },
        };
      },
    };
  };
  const ss = {
    getSheetByName: (n: string) => (sheets.has(n) ? sheetApi(n) : null),
    insertSheet: (n: string) => { sheets.set(n, { rows: [], text: false }); return sheetApi(n); },
  };
  const ctx: Record<string, unknown> = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => (k === 'FAMILY_CODE' ? code : null) }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (t: string) => ({ text: t, setMimeType() { return this; } }),
    },
  };
  runInNewContext(SOURCE, ctx);
  const call = (body: unknown) => JSON.parse((ctx.doPost as (e: unknown) => { text: string })({ postData: { contents: JSON.stringify(body) } }).text);
  return { call, sheets };
}

const ev = (id: string, profileId = 'semyon', at = '2026-12-08T10:00:00.000Z') => ({
  id, profileId, itemId: 'w-thalassa', exercise: 'choose-ru', result: 'correct', at, deviceId: 'd1',
});

test('the family code is checked against the script property', () => {
  const g = fakeGoogle('SECRET');
  expect(g.call({ action: 'check', code: 'SECRET' })).toEqual({ ok: true });
  expect(g.call({ action: 'check', code: 'WRONG' })).toEqual({ ok: false, error: 'bad-code' });
  expect(g.call({ action: 'push', code: 'WRONG', events: [ev('e1')] })).toEqual({ ok: false, error: 'bad-code' });
});

test('with no code set in the script nothing is let in', () => {
  const g = fakeGoogle(null);
  expect(g.call({ action: 'check', code: '' })).toEqual({ ok: false, error: 'bad-code' });
  expect(g.call({ action: 'check' })).toEqual({ ok: false, error: 'bad-code' });
});

test('pushed events come back on pull exactly as sent, for their profile only', () => {
  const g = fakeGoogle('C');
  const a = ev('e1', 'semyon', '2026-12-08T10:00:00.123Z');
  expect(g.call({ action: 'push', code: 'C', events: [a, ev('e2', 'katherine')] })).toEqual({ ok: true, added: 2 });
  const r = g.call({ action: 'pull', code: 'C', profileId: 'semyon', since: null });
  expect(r).toEqual({ ok: true, events: [a], cursor: '2' });
});

test('a repeated push adds nothing; pull from the cursor gives only newer events', () => {
  const g = fakeGoogle('C');
  g.call({ action: 'push', code: 'C', events: [ev('e1')] });
  expect(g.call({ action: 'push', code: 'C', events: [ev('e1'), ev('e2')] })).toEqual({ ok: true, added: 1 });
  const first = g.call({ action: 'pull', code: 'C', profileId: 'semyon', since: null });
  expect(first.events.map((e: { id: string }) => e.id)).toEqual(['e1', 'e2']);
  g.call({ action: 'push', code: 'C', events: [ev('e3')] });
  const next = g.call({ action: 'pull', code: 'C', profileId: 'semyon', since: first.cursor });
  expect(next.events.map((e: { id: string }) => e.id)).toEqual(['e3']);
  expect(g.call({ action: 'pull', code: 'C', profileId: 'semyon', since: next.cursor }).events).toEqual([]);
});

test('malformed events and unknown profiles are refused', () => {
  const g = fakeGoogle('C');
  const bad = [{ ...ev('x1'), profileId: 'stranger' }, { ...ev('x2'), result: 'hacked' }, { id: 5 }, null];
  expect(g.call({ action: 'push', code: 'C', events: bad })).toEqual({ ok: true, added: 0 });
  expect(g.call({ action: 'pull', code: 'C', profileId: 'stranger', since: null })).toEqual({ ok: false, error: 'bad-request' });
});

test('a cursor past the end (sheet cleared) starts from the beginning', () => {
  const g = fakeGoogle('C');
  g.call({ action: 'push', code: 'C', events: [ev('e1')] });
  expect(g.call({ action: 'pull', code: 'C', profileId: 'semyon', since: '99' }).events).toHaveLength(1);
});

test('broken requests get an answer, not a crash', () => {
  const g = fakeGoogle('C');
  expect(g.call({ action: 'dance', code: 'C' })).toEqual({ ok: false, error: 'bad-request' });
});

const rep = (id: string, over: Record<string, unknown> = {}) => ({
  id, profileId: 'semyon', itemId: 'w-thalassa', where: 'type-el', reasons: ['picture', 'other'],
  comment: 'не та картинка', context: 'w-thalassa: θάλασσα — море', at: '2026-12-20T10:00:00.000Z', deviceId: 'd1', ...over,
});

test('complaints: stored once each, listed until resolved, nothing is deleted', () => {
  const g = fakeGoogle('C');
  expect(g.call({ action: 'report', code: 'WRONG', reports: [rep('r1')] })).toEqual({ ok: false, error: 'bad-code' });
  expect(g.call({ action: 'report', code: 'C', reports: [rep('r1'), rep('r2'), rep('r3', { profileId: 'stranger' })] })).toEqual({ ok: true, added: 2 });
  expect(g.call({ action: 'report', code: 'C', reports: [rep('r1')] })).toEqual({ ok: true, added: 0 });
  const open = g.call({ action: 'reports', code: 'C' });
  expect(open.reports.map((r: { id: string }) => r.id)).toEqual(['r1', 'r2']);
  expect(open.reports[0]).toMatchObject({ itemId: 'w-thalassa', reasons: 'picture, other', comment: 'не та картинка', at: '2026-12-20T10:00:00.000Z' });
  expect(g.call({ action: 'resolve', code: 'C', ids: ['r1'], note: 'картинка заменена' })).toEqual({ ok: true, resolved: 1 });
  expect(g.call({ action: 'reports', code: 'C' }).reports.map((r: { id: string }) => r.id)).toEqual(['r2']);
  expect(g.sheets.get('reports')!.rows).toHaveLength(3);
  expect(g.sheets.get('log')).toBeUndefined();
});
