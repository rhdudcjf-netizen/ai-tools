/**
 * 거래장부 자동 입력 프로그램 (구글 시트용 Apps Script)
 *
 * 구글 캘린더의 배달 일정을 '주문' 탭에 넣고, 납품일이 되면 '거래내역' 탭에 매출로 옮깁니다.
 * 7일 안에 납품할 주문은 재료를 준비하라고 본인 메일로 한 번 알려 줍니다.
 * 재료 주문과 결제는 하지 않으며, 캘린더는 읽기만 합니다.
 *
 * @OnlyCurrentDoc
 */

const 설정 = {
  지난일수: 3,      // 며칠 전 일정부터 읽을지
  앞으로일수: 60,   // 며칠 뒤 일정까지 읽을지
  재료알림일수: 7,  // 납품 며칠 전부터 재료를 알릴지
  실행시: 8,        // 매일 자동 실행 시각(한국 시간)
  실행분: 41,
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('거래장부')
    .addItem('매일 자동 입력 켜기', 'turnOn')
    .addItem('지금 캘린더 가져오기', 'importNow')
    .addItem('매일 자동 입력 끄기', 'turnOff')
    .addToUi();
}

function turnOn() {
  removeTriggers_();
  ScriptApp.newTrigger('dailyImport').timeBased()
    .everyDays(1).atHour(설정.실행시).nearMinute(설정.실행분).inTimezone('Asia/Seoul').create();
  const r = run_();
  SpreadsheetApp.getUi().alert('매일 자동 입력을 켰습니다.\n\n' + summary_(r));
}

function turnOff() {
  removeTriggers_();
  SpreadsheetApp.getUi().alert('매일 자동 입력을 껐습니다. 장부에 적힌 내용은 그대로 있습니다.');
}

function importNow() {
  SpreadsheetApp.getUi().alert(summary_(run_()));
}

function dailyImport() {
  run_();
}

function removeTriggers_() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'dailyImport')
    .forEach(t => ScriptApp.deleteTrigger(t));
}

function summary_(r) {
  const lines = ['새로 넣은 주문: ' + r.orders + '건', '거래내역에 넣은 매출: ' + r.sales + '건'];
  if (r.noAmount) lines.push('금액이 비어 있는 매출: ' + r.noAmount + '건 (거래내역 탭에서 매출 칸을 채워 주세요)');
  if (r.mailError) lines.push('재료 알림 메일을 보내지 못했습니다: ' + r.mailError);
  return lines.join('\n');
}

function run_() {
  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const orders = ss.getSheetByName('주문');
    const ledger = ss.getSheetByName('거래내역');
    if (!orders || !ledger) throw new Error("'주문' 탭과 '거래내역' 탭이 있어야 합니다. 탭 이름을 확인해 주세요.");
    const result = { orders: importEvents_(ss, orders) };
    SpreadsheetApp.flush();
    Object.assign(result, moveToLedger_(ss, orders, ledger));
    result.mailError = remindMaterials_(ss, orders);
    return result;
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

/** 캘린더 일정을 '주문' 탭에 넣는다. 이미 넣은 일정은 건너뛴다. */
function importEvents_(ss, sheet) {
  const seen = new Set(sheet.getRange(2, 10, sheet.getMaxRows() - 1, 1).getValues().map(r => String(r[0])));
  const now = Date.now();
  const from = new Date(now - 설정.지난일수 * 86400000);
  const to = new Date(now + 설정.앞으로일수 * 86400000);
  let row = firstEmptyRow_(sheet, 2);
  let count = 0;
  CalendarApp.getAllOwnedCalendars().forEach(cal => {
    cal.getEvents(from, to).forEach(ev => {
      // 답하지 않았거나 거절한 초대는 장부에 넣지 않는다.
      const status = ev.getMyStatus();
      if (status === CalendarApp.GuestStatus.INVITED || status === CalendarApp.GuestStatus.NO) return;
      const key = eventKey_(ev);
      if (seen.has(key)) return;
      const p = parseTitle_(ev.getTitle());
      if (!p) return;
      ensureRow_(sheet, row);
      // G열(재료 확인일)은 수식이라 건너뛴다.
      sheet.getRange(row, 1, 1, 6).setValues([['', eventDate_(ss, ev), safe_(p.sender), safe_(p.item), safe_(p.quantity), '']]);
      sheet.getRange(row, 8, 1, 7).setValues([['확인 전', safe_(p.memo), key, '', safe_(p.receiver), p.amount, p.paid]]);
      seen.add(key);
      row++;
      count++;
    });
  });
  return count;
}

/** 납품일이 오늘이거나 지난 주문을 '거래내역'에 매출로 넣는다. */
function moveToLedger_(ss, orders, ledger) {
  const today = format_(ss, new Date());
  const rows = orders.getRange(2, 1, orders.getMaxRows() - 1, 14).getValues();
  let row = firstEmptyRow_(ledger, 1);
  let sales = 0, noAmount = 0;
  rows.forEach((r, i) => {
    if (!(r[1] instanceof Date) || r[10] !== '') return;
    const day = format_(ss, r[1]);
    if (day > today) return;
    ensureRow_(ledger, row);
    const memo = ['캘린더 자동 입력', r[8]].filter(String).join('. ');
    ledger.getRange(row, 1, 1, 6).setValues([[day, '', r[12], safe_(r[11]), safe_(r[2]), safe_([r[3], r[4]].filter(String).join(' '))]]);
    // G열(금액)은 수식이라 건너뛴다.
    ledger.getRange(row, 8, 1, 2).setValues([[r[13] || '미완료', memo]]);
    orders.getRange(i + 2, 11).setValue('완료');
    if (r[12] === '') noAmount++;
    row++;
    sales++;
  });
  return { sales: sales, noAmount: noAmount };
}

/** 납품이 다가온 주문의 재료를 본인 메일로 한 번만 알린다. */
function remindMaterials_(ss, orders) {
  const props = PropertiesService.getDocumentProperties();
  const today = format_(ss, new Date());
  const limit = format_(ss, new Date(Date.now() + 설정.재료알림일수 * 86400000));
  const due = [];
  orders.getRange(2, 1, orders.getMaxRows() - 1, 14).getValues().forEach(r => {
    if (!(r[1] instanceof Date) || (r[7] !== '' && r[7] !== '확인 전')) return;
    const day = format_(ss, r[1]);
    if (day <= today || day > limit) return;
    const key = 'asked_' + (r[9] || [day, r[2], r[3]].join('_'));
    if (props.getProperty(key)) return;
    due.push({ key: key, text: '- ' + day + ' ' + [r[3] || '물품 미입력', r[4]].filter(String).join(' ')
      + (r[2] ? ' (주문한 사람: ' + r[2] + ')' : '') + (r[5] ? '\n  필요한 재료: ' + r[5] : '') });
  });
  if (!due.length) return '';
  try {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
      '[거래장부] 재료를 준비할 주문 ' + due.length + '건',
      '곧 납품할 주문입니다. 재료를 미리 구입할지 확인해 주세요.\n\n' + due.map(d => d.text).join('\n')
      + "\n\n정하신 뒤 '주문' 탭의 재료 구입 상태를 바꿔 주세요.\n" + ss.getUrl());
    due.forEach(d => props.setProperty(d.key, today));
    return '';
  } catch (e) {
    return e.message;
  }
}

/**
 * 일정 제목을 읽는다. 배달 거래가 아니면 null.
 * 예: "보내는 사람 김손님, 받는 사람 이손님, 꽃바구니 2개 5만, 미수"
 *     "배달 / 김손님 / 꽃다발 2개 / 60,000원"
 */
function parseTitle_(title) {
  let text = String(title || '').trim();
  const keyword = text.match(/^(배달|배송|납품|주문)(?=[\s:：,，\/]|$)\s*[:：,，\/]?\s*/);
  if (keyword) text = text.slice(keyword[0].length);
  // 쉼표 없이 이어 적어도 사람 이름 앞에서 나눈다.
  text = text.replace(/\s+(?=(?:보내는|받는)\s*(?:사람|분)?[\s:：])/g, ', ');
  // 60,000 같은 숫자 안의 쉼표에서는 나누지 않는다.
  const parts = text.split(/,(?!\d{3}(?!\d))|[，\/\n]/).map(s => s.trim()).filter(Boolean);

  const p = { sender: '', receiver: '', item: '', quantity: '', amount: '', paid: '미완료', memo: '' };
  const memo = [], rest = [];
  let labeled = false;

  parts.forEach(part => {
    const who = part.match(/^(보내는|받는)\s*(?:사람|분(?=[\s:：]))?\s*[:：]?\s*(.+)$/);
    if (who) {
      labeled = true;
      let name = who[2].trim();
      if (findAmount_(name)) {  // "이손님 5만 화분"처럼 붙여 적은 경우
        const cut = name.indexOf(' ');
        if (cut > 0) { rest.push(name.slice(cut + 1)); name = name.slice(0, cut); }
      }
      p[who[1] === '보내는' ? 'sender' : 'receiver'] = name;
    } else {
      rest.push(part);
    }
  });

  const items = [];
  rest.forEach(part => {
    let s = part;
    const a = findAmount_(s);
    if (a && p.amount === '') {
      p.amount = a.value;
      s = s.replace(a.text, ' ').trim();
    }
    const pay = s.match(/(?:^|\s)((?:\S*(?:후|예정|나중에|아직|월말|월초|내일|모레|다음\s?주|\d일)\s*)?(?:입금\s*(?:완료|예정|전)?|미입금|미수금?|외상|후불|선불|완납|미완료|수금\s*완료|결제\s*(?:완료|예정)?))$/);
    if (pay) {
      const t = pay[1];
      p.paid = /미수|미입금|외상|후불|미완료|예정|나중|아직|전$|후\s*(?:입금|결제)/.test(t) ? '미완료' : '완료';
      if (!/^(입금|입금\s*완료|완납|선불|미수금?|미입금|미완료|수금\s*완료|결제\s*완료)$/.test(t)) memo.push(t);
      s = s.slice(0, s.length - pay[0].length).trim();
    }
    const q = s.match(/(\d+)\s*(개|송이|다발|단|세트|박스|상자|병|본|kg|판|봉지?)(?![가-힣])/);
    if (q && !p.quantity) {
      p.quantity = q[1] + q[2];
      s = s.replace(q[0], ' ').trim();
    }
    s = s.replace(/\s+/g, ' ').trim();
    if (s) items.push({ text: s, hasDetail: Boolean(q || a) });
  });

  // '선물 받는 날' 같은 일정을 거르려고, 이름표만 있으면 두 사람이나 금액이 함께 있어야 한다.
  if (!keyword && !(labeled && (p.amount !== '' || (p.sender && p.receiver)))) return null;
  if (!labeled && items.length > 1) {
    // 이름표 없이 적은 경우: 수량이나 금액이 붙은 말, 없으면 마지막 말이 물품이고 첫 말이 주문한 사람이다.
    let at = items.findIndex(i => i.hasDetail);
    if (at < 1) at = items.length - 1;
    p.sender = items[0].text;
    p.item = items[at].text;
    items.forEach((i, n) => { if (n !== 0 && n !== at) memo.push(i.text); });
  } else {
    p.item = items.length ? items[0].text : '';
    items.slice(1).forEach(i => memo.push(i.text));
  }
  if (!p.item && p.amount === '') return null;
  if (keyword && !labeled && keyword[1] === '주문' && p.amount === '' && !p.quantity) return null;
  if (/\d$/.test(p.item) && p.amount === '') memo.push('끝의 숫자가 수량인지 금액인지 확인 필요');
  p.memo = memo.join('. ');
  return p;
}

/** 5만, 5만5천, 1.5만, 5천원, 60,000원, 60,000 을 읽는다. 단위 없는 작은 숫자는 금액으로 보지 않는다. */
function findAmount_(s) {
  const n = t => Number(t.replace(/,/g, ''));
  const unit = '(?!\\s*(?:개|송이|다발|단|세트|박스|상자|병|본))';
  let m = s.match(new RegExp('(\\d[\\d,]*(?:\\.\\d+)?)\\s*만(?:\\s*(\\d+)\\s*천)?\\s*원?' + unit));
  if (m) return { text: m[0], value: Math.round(n(m[1]) * 10000 + (m[2] ? Number(m[2]) * 1000 : 0)) };
  m = s.match(new RegExp('(\\d+)\\s*천\\s*원?' + unit));
  if (m) return { text: m[0], value: Number(m[1]) * 1000 };
  m = s.match(/(\d[\d,]*)\s*원/) || s.match(new RegExp('(\\d{1,3}(?:,\\d{3})+)(?!\\d)' + unit));
  if (m) return { text: m[0], value: n(m[1]) };
  return null;
}

/** 반복 일정은 날마다 다른 번호가 되도록 날짜를 붙인다. */
function eventKey_(ev) {
  const id = ev.getId().replace(/@google\.com$/, '');
  if (!ev.isRecurringEvent()) return id;
  return id + '_' + (ev.isAllDayEvent()
    ? Utilities.formatDate(ev.getAllDayStartDate(), Session.getScriptTimeZone(), 'yyyyMMdd')
    : Utilities.formatDate(ev.getStartTime(), 'UTC', "yyyyMMdd'T'HHmmss'Z'"));
}

function eventDate_(ss, ev) {
  return ev.isAllDayEvent()
    ? Utilities.formatDate(ev.getAllDayStartDate(), Session.getScriptTimeZone(), 'yyyy-MM-dd')
    : format_(ss, ev.getStartTime());
}

function format_(ss, date) {
  return Utilities.formatDate(date, ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
}

/** 수식으로 바뀌지 않도록 글자로 넣는다. */
function safe_(v) {
  const s = String(v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

/** 다른 칸의 수식 때문에 getLastRow를 쓸 수 없어, 정해진 열에서 마지막 줄을 찾는다. */
function firstEmptyRow_(sheet, column) {
  const values = sheet.getRange(1, column, sheet.getMaxRows(), 1).getValues();
  for (let i = values.length - 1; i >= 0; i--) if (values[i][0] !== '') return i + 2;
  return 2;
}

function ensureRow_(sheet, row) {
  if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
}
