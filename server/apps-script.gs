/**
 * Ellinika — хранилище прогресса в Google-таблице (Google Apps Script).
 *
 * Как поставить: создать Google-таблицу → Расширения → Apps Script → вставить этот файл →
 * Настройки проекта → Свойства скрипта: FAMILY_CODE = семейный код →
 * Развернуть → Новое развёртывание → Веб-приложение: «Запуск от имени: я», «Доступ: все».
 *
 * Семейного кода здесь нет и быть не должно: репозиторий публичный.
 * Журнал только дописывается (лист «log»), каждая запись — с profileId.
 * Жалобы на слова и задания — лист «reports», разобранные — лист «resolved» (тоже только дописываются).
 */
var SHEET = 'log';
var COLS = ['id', 'profileId', 'itemId', 'exercise', 'result', 'at', 'deviceId', 'receivedAt'];
var PROFILES = ['semyon', 'katherine'];
var RESULTS = ['intro', 'known', 'correct', 'almost', 'wrong', 'focus', 'unfocus'];
var LIMIT = 5000;
var REPORTS = 'reports';
var REPORT_COLS = ['id', 'profileId', 'itemId', 'where', 'reasons', 'comment', 'context', 'at', 'deviceId', 'receivedAt'];
var RESOLVED = 'resolved';
var RESOLVED_COLS = ['reportId', 'note', 'resolvedAt'];

function doPost(e) {
  var req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return out({ ok: false, error: 'bad-request' });
  }
  if (!req || !codeOk(req.code)) return out({ ok: false, error: 'bad-code' });
  if (req.action === 'check') return out({ ok: true });
  if (req.action === 'push') return out(push(Array.isArray(req.events) ? req.events : []));
  if (req.action === 'pull') return out(pull(req.profileId, req.since));
  if (req.action === 'report') return out(report(Array.isArray(req.reports) ? req.reports : []));
  if (req.action === 'reports') return out(openReports());
  if (req.action === 'resolve') return out(resolve(Array.isArray(req.ids) ? req.ids : [], req.note));
  return out({ ok: false, error: 'bad-request' });
}

function doGet() {
  return out({ ok: true, service: 'ellinika' });
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function codeOk(code) {
  var want = PropertiesService.getScriptProperties().getProperty('FAMILY_CODE');
  return !!want && typeof code === 'string' && code === want;
}

function sheet(name, cols) {
  name = name || SHEET;
  cols = cols || COLS;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    // только текст: иначе таблица превратит время ответа в дату и испортит его
    sh.getRange('A:' + String.fromCharCode(64 + cols.length)).setNumberFormat('@');
    sh.appendRow(cols);
    sh.setFrozenRows(1);
  }
  return sh;
}

function rowsOf(sh, ncols) {
  var n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, ncols).getDisplayValues() : [];
}

function text(v, max) {
  return typeof v === 'string' ? v.slice(0, max) : '';
}

/** Жалобы с телефона; повторно присланные (тот же id) не дублируются. */
function report(reports) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet(REPORTS, REPORT_COLS);
    var ids = {};
    rowsOf(sh, 1).forEach(function (r) { ids[r[0]] = true; });
    var now = new Date().toISOString();
    var rows = [];
    for (var i = 0; i < reports.length; i++) {
      var r = reports[i];
      if (!r || !str(r.id, 64) || ids[r.id] || PROFILES.indexOf(r.profileId) < 0 || !str(r.itemId, 80)) continue;
      ids[r.id] = true;
      var reasons = Array.isArray(r.reasons) ? r.reasons.filter(function (x) { return typeof x === 'string'; }).join(', ') : '';
      rows.push([r.id, r.profileId, r.itemId, text(r.where, 32), text(reasons, 200), text(r.comment, 1000),
        text(r.context, 2000), text(r.at, 32), text(r.deviceId, 64), now]);
    }
    if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, REPORT_COLS.length).setValues(rows);
    return { ok: true, added: rows.length };
  } finally {
    lock.releaseLock();
  }
}

/** Неразобранные жалобы — для разбора на компьютере (npm run reports). */
function openReports() {
  var done = {};
  rowsOf(sheet(RESOLVED, RESOLVED_COLS), 1).forEach(function (r) { done[r[0]] = true; });
  var list = [];
  rowsOf(sheet(REPORTS, REPORT_COLS), REPORT_COLS.length).forEach(function (r) {
    if (done[r[0]]) return;
    var o = {};
    for (var k = 0; k < REPORT_COLS.length; k++) o[REPORT_COLS[k]] = r[k];
    list.push(o);
  });
  return { ok: true, reports: list };
}

/** Отметить жалобы разобранными: строки дописываются в «resolved», сами жалобы не трогаются. */
function resolve(ids, note) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet(RESOLVED, RESOLVED_COLS);
    var now = new Date().toISOString();
    var rows = ids.filter(function (id) { return str(id, 64); }).map(function (id) { return [id, text(note, 500), now]; });
    if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, RESOLVED_COLS.length).setValues(rows);
    return { ok: true, resolved: rows.length };
  } finally {
    lock.releaseLock();
  }
}

function str(v, max) {
  return typeof v === 'string' && v.length > 0 && v.length <= max;
}

function valid(e) {
  return !!e && str(e.id, 64) && PROFILES.indexOf(e.profileId) >= 0 && str(e.itemId, 80) &&
    str(e.exercise, 32) && RESULTS.indexOf(e.result) >= 0 && str(e.at, 32) && str(e.deviceId, 64);
}

function push(events) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet();
    var n = sh.getLastRow() - 1;
    var ids = {};
    if (n > 0) {
      var have = sh.getRange(2, 1, n, 1).getDisplayValues();
      for (var i = 0; i < have.length; i++) ids[have[i][0]] = true;
    }
    var now = new Date().toISOString();
    var rows = [];
    for (var j = 0; j < events.length; j++) {
      var e = events[j];
      if (!valid(e) || ids[e.id]) continue;
      ids[e.id] = true;
      rows.push([e.id, e.profileId, e.itemId, e.exercise, e.result, e.at, e.deviceId, now]);
    }
    if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, COLS.length).setValues(rows);
    return { ok: true, added: rows.length };
  } finally {
    lock.releaseLock();
  }
}

/** Курсор — число уже просмотренных строк журнала (порядок прихода на сервер). */
function pull(profileId, since) {
  if (PROFILES.indexOf(profileId) < 0) return { ok: false, error: 'bad-request' };
  var sh = sheet();
  var total = sh.getLastRow() - 1;
  var from = parseInt(since, 10);
  if (!(from >= 0) || from > total) from = 0;
  var events = [];
  var cursor = from;
  if (total > from) {
    var rows = sh.getRange(from + 2, 1, total - from, COLS.length).getDisplayValues();
    for (var i = 0; i < rows.length && events.length < LIMIT; i++) {
      var r = rows[i];
      cursor++;
      if (r[1] !== profileId) continue;
      events.push({ id: r[0], profileId: r[1], itemId: r[2], exercise: r[3], result: r[4], at: r[5], deviceId: r[6] });
    }
  }
  return { ok: true, events: events, cursor: String(cursor) };
}
