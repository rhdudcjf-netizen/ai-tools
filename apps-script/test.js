// 실행: node apps-script/test.js  (구글 서비스는 모의 객체로 대신한다)
const fs = require('fs'), vm = require('vm'), assert = require('assert'), path = require('path');
const SEOUL = 9 * 3600e3;
const fmt = (d, tz, f) => {
  const s = new Date(d.getTime() + (tz === 'UTC' ? 0 : SEOUL)).toISOString();
  if (f === 'yyyy-MM-dd') return s.slice(0, 10);
  if (f === 'yyyyMMdd') return s.slice(0, 10).replace(/-/g, '');
  return s.slice(0, 19).replace(/[-:]/g, '') + 'Z';
};
class Sheet {
  constructor(rows, cols) { this.d = Array.from({ length: rows }, () => Array(cols).fill('')); this.cols = cols; this.writes = []; }
  getMaxRows() { return this.d.length; }
  insertRowsAfter(_, n) { for (let i = 0; i < n; i++) this.d.push(Array(this.cols).fill('')); }
  getRange(r, c, h = 1, w = 1) {
    assert(r + h - 1 <= this.d.length, '시트 범위를 벗어남');
    const set = v => v.forEach((row, i) => { assert.strictEqual(row.length, w); row.forEach((x, j) => {
      this.writes.push(c + j);
      this.d[r - 1 + i][c - 1 + j] = /^\d{4}-\d\d-\d\d$/.test(x) ? new Date(x + 'T00:00:00+09:00') : x; }); });
    return { getValues: () => this.d.slice(r - 1, r - 1 + h).map(x => x.slice(c - 1, c - 1 + w)), setValues: set, setValue: v => set([[v]]) };
  }
}
const day = n => fmt(new Date(Date.now() + n * 86400e3), 'KST', 'yyyy-MM-dd');
const ev = (id, title, n, o = {}) => ({
  getId: () => id + '@google.com', getTitle: () => title, getMyStatus: () => o.status || 'OWNER',
  isRecurringEvent: () => !!o.rec, isAllDayEvent: () => !!o.allDay,
  getAllDayStartDate: () => new Date(day(n) + 'T00:00:00+09:00'), getStartTime: () => new Date(day(n) + 'T00:30:00+09:00') });
function world(events, rows = 30) {
  const w = { 주문: new Sheet(rows, 14), 거래내역: new Sheet(rows, 9), mails: [], alerts: [], triggers: [], props: {} };
  w.주문.d[0].fill('머리글'); w.거래내역.d[0].fill('머리글');
  const ss = { getSheetByName: n => w[n] || null, getSpreadsheetTimeZone: () => 'KST', getUrl: () => 'URL' };
  const chain = f => { const t = new Proxy({}, { get: (_, k) => k === 'create' ? () => w.triggers.push({ getHandlerFunction: () => f }) : () => t }); return t; };
  w.ctx = vm.createContext({
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {}, getUi: () => ({ alert: m => w.alerts.push(m) }) },
    LockService: { getDocumentLock: () => ({ waitLock() {}, releaseLock() {} }) },
    CalendarApp: { GuestStatus: { INVITED: 'INVITED', NO: 'NO' }, getAllOwnedCalendars: () => [{ getEvents: () => events }] },
    PropertiesService: { getDocumentProperties: () => ({ getProperty: k => w.props[k], setProperty: (k, v) => { w.props[k] = v; } }) },
    MailApp: { sendEmail: (...a) => { if (w.mailFail) throw new Error('한도 초과'); w.mails.push(a); } },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'me@example.com' }), getScriptTimeZone: () => 'KST' },
    ScriptApp: { newTrigger: chain, getProjectTriggers: () => [...w.triggers], deleteTrigger: t => w.triggers.splice(w.triggers.indexOf(t), 1) },
    Utilities: { formatDate: fmt }, Date, console });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'Code.gs'), 'utf8'), w.ctx);
  return w;
}
const parse = t => { const p = world([]).ctx.parseTitle_(t); return p && [p.sender, p.receiver, p.item, p.quantity, p.amount, p.paid, p.memo]; };
const amb = '끝의 숫자가 수량인지 금액인지 확인 필요';
const cases = [
  ['받는 사람 이손님, 보내는 사람 김손님, 화환10, 미수', ['김손님', '이손님', '화환10', '', '', '미완료', amb]],
  ['보내는 사람 우체국, 받는사람 도서관, 5만 화분, 입금', ['우체국', '도서관', '화분', '', 50000, '완료', '']],
  ['꽃바구니 5만, 받는 이손님, 보내는 김손님, 배달인증후 입금', ['김손님', '이손님', '꽃바구니', '', 50000, '미완료', '배달인증후 입금']],
  ['배달 / 김손님 / 꽃다발 2개 / 60,000원', ['김손님', '', '꽃다발', '2개', 60000, '미완료', '']],
  ['배달: 김손님, 화분 3만5천원 입금완료', ['김손님', '', '화분', '', 35000, '완료', '']],
  ['보내는 사람 김손님 받는 사람 이손님 5만 화분', ['김손님', '이손님', '화분', '', 50000, '미완료', '']],
  ['보내는 분: 우리 가게, 받는 분: 이손님, 장미 50송이 120,000, 외상', ['우리 가게', '이손님', '장미', '50송이', 120000, '미완료', '외상']],
  ['납품, 김손님, 화분 10개, 1.5만', ['김손님', '', '화분', '10개', 15000, '미완료', '']],
  ['보내는 사람 김손님, 받는 사람 이손님, 화환 10만원, 월말 입금 예정', ['김손님', '이손님', '화환', '', 100000, '미완료', '월말 입금 예정']],
  ['받는 사람 이손님, 월말 입금 예정, 화분 5만', ['', '이손님', '화분', '', 50000, '미완료', '월말 입금 예정']],
  ['주간근무', null], ['가스검침', null], ['주문 회의', null], ['배달', null], ['', null], ['선물 받는 날', null], ['주간근무 12시간, 5만원', null],
];
let bad = 0;
for (const [t, want] of cases) { const got = parse(t); if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log('다름:', t, '\n  결과', JSON.stringify(got), '\n  기대', JSON.stringify(want)); } }
assert.strictEqual(bad, 0);

const events = [
  ev('a', '보내는 사람 김손님, 받는 사람 이손님, 화분 2개 5만, 입금', 0),
  ev('b', '꽃바구니 5만, 받는 이손님, 보내는 김손님, 미수', 6, { allDay: true }),
  ev('c', '배달 / 박손님 / 화환', 0), ev('d', '주간근무', 1),
  ev('e', '배달 / 최손님 / 꽃다발 / 3만', 30), ev('f', '배달 / 낯선이 / 화분 / 3만', 2, { status: 'INVITED' }),
  ev('r', '배달 / =1+1 / 화분 / 3만', 20, { rec: true, allDay: true }), ev('r', '배달 / =1+1 / 화분 / 3만', 27, { rec: true, allDay: true })];
let w = world(events);
w.ctx.turnOn(); w.ctx.turnOn();
assert.strictEqual(w.triggers.length, 1);
assert.match(w.alerts[0], /주문: 6건\n거래내역에 넣은 매출: 2건\n금액이 비어 있는 매출: 1건/);
assert.match(w.alerts[1], /주문: 0건\n거래내역에 넣은 매출: 0건/);
assert.strictEqual(w.mails.length, 1);
assert.match(w.mails[0][2], /꽃바구니/); assert.doesNotMatch(w.mails[0][2], /꽃다발|화환/);
assert(!w.주문.writes.includes(7) && !w.거래내역.writes.includes(7), '수식 칸에 쓰면 안 됨');
assert.deepStrictEqual(w.거래내역.d[1].slice(1), ['', 50000, '이손님', '김손님', '화분 2개', '', '완료', '캘린더 자동 입력']);
assert.strictEqual(fmt(w.주문.d[2][1], 'KST', 'yyyy-MM-dd'), day(6));
assert.strictEqual(w.주문.d[5][2], "'=1+1");
assert.strictEqual(new Set(w.주문.d.slice(1, 7).map(r => r[9])).size, 6);
w.ctx.turnOff(); assert.strictEqual(w.triggers.length, 0);

w = world(events); w.mailFail = true; w.ctx.importNow();
assert.match(w.alerts[0], /한도 초과/); w.mailFail = false; w.ctx.importNow(); assert.strictEqual(w.mails.length, 1);

w = world(events, 3); w.ctx.importNow(); assert(w.주문.d.length > 3);  // 줄이 모자라면 늘린다
console.log('모든 시험 통과: 제목 ' + cases.length + '개, 전체 흐름');
