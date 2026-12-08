/**
 * Ellinika — хранилище прогресса в Google-таблице (Google Apps Script).
 *
 * Как поставить: создать Google-таблицу → Расширения → Apps Script → вставить этот файл →
 * Настройки проекта → Свойства скрипта: FAMILY_CODE = семейный код →
 * Развернуть → Новое развёртывание → Веб-приложение: «Запуск от имени: я», «Доступ: все».
 *
 * Семейного кода здесь нет и быть не должно: репозиторий публичный.
 * Журнал только дописывается (лист «log»), каждая запись — с profileId.
 */
var SHEET = 'log';
var COLS = ['id', 'profileId', 'itemId', 'exercise', 'result', 'at', 'deviceId', 'receivedAt'];
var PROFILES = ['semyon', 'katherine'];
var RESULTS = ['intro', 'known', 'correct', 'almost', 'wrong', 'focus', 'unfocus'];
var LIMIT = 5000;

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

function sheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    // только текст: иначе таблица превратит время ответа в дату и испортит его
    sh.getRange('A:H').setNumberFormat('@');
    sh.appendRow(COLS);
    sh.setFrozenRows(1);
  }
  return sh;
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
