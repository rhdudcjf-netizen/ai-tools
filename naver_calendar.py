#!/usr/bin/env python3
"""네이버 캘린더(CalDAV) 일정 조회.

사용법:
  python3 naver_calendar.py                      # 오늘부터 7일
  python3 naver_calendar.py 2026-12-15 2027-01-15  # 기간 지정 (끝 날짜 미포함)
  python3 naver_calendar.py --json ...           # JSON으로 출력

인증: 클라우드 환경의 네트워크 시크릿(caldav.calendar.naver.com, 네이버 아이디 + 애플리케이션 비밀번호)을
프록시가 넣어 준다. 그 밖의 곳에서는 NAVER_ID, NAVER_APP_PASSWORD 환경 변수를 쓴다.
음력 반복 일정은 네이버가 해마다 실제 날짜로 풀어 저장하므로 그대로 펼쳐진다.
필요 패키지: requests, icalendar, recurring_ical_events
"""
import argparse
import datetime as dt
import json
import os
import sys
import xml.etree.ElementTree as ET
from urllib.parse import unquote
from zoneinfo import ZoneInfo

import icalendar
import recurring_ical_events
import requests

BASE = "https://caldav.calendar.naver.com"
KST = ZoneInfo("Asia/Seoul")
NS = {"D": "DAV:", "C": "urn:ietf:params:xml:ns:caldav"}


def session():
    s = requests.Session()
    if os.environ.get("NAVER_ID") and os.environ.get("NAVER_APP_PASSWORD"):
        s.auth = (os.environ["NAVER_ID"], os.environ["NAVER_APP_PASSWORD"])
    return s


def propfind(s, url, body, depth="1"):
    r = s.request("PROPFIND", url, headers={"Depth": depth, "Content-Type": "application/xml"},
                  data=body, timeout=120)
    if r.status_code in (401, 403):
        sys.exit("인증 실패: 네이버 캘린더 CalDAV 자격 증명을 확인하세요.")
    r.raise_for_status()
    return ET.fromstring(r.content)


def calendars(s):
    root = propfind(s, BASE + "/", '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop>'
                    "<d:current-user-principal/></d:prop></d:propfind>", depth="0")
    principal = root.find(".//D:current-user-principal/D:href", NS).text
    root = propfind(s, BASE + principal, '<?xml version="1.0"?><d:propfind xmlns:d="DAV:" '
                    'xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-home-set/></d:prop></d:propfind>',
                    depth="0")
    home = root.find(".//C:calendar-home-set/D:href", NS).text
    root = propfind(s, BASE + home, '<?xml version="1.0"?><d:propfind xmlns:d="DAV:" '
                    'xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:displayname/><d:resourcetype/>'
                    "<c:supported-calendar-component-set/></d:prop></d:propfind>")
    out = []
    for resp in root.findall("D:response", NS):
        comps = [c.get("name") for c in resp.findall(".//C:comp", NS)]
        if resp.find(".//C:calendar", NS) is not None and "VEVENT" in comps:
            name = resp.find(".//D:displayname", NS)
            out.append((resp.find("D:href", NS).text, name.text if name is not None else ""))
    return out


def fetch_ics(s, cal_href):
    url = BASE + cal_href
    root = propfind(s, url, '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:getetag/>'
                    "</d:prop></d:propfind>")
    hrefs = [e.text for e in root.iter("{DAV:}href") if e.text and e.text.rstrip("/") != cal_href.rstrip("/")]
    for i in range(0, len(hrefs), 50):
        body = ('<?xml version="1.0"?><c:calendar-multiget xmlns:d="DAV:" '
                'xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/><c:calendar-data/></d:prop>'
                + "".join(f"<d:href>{h}</d:href>" for h in hrefs[i:i + 50]) + "</c:calendar-multiget>")
        r = s.request("REPORT", url, headers={"Depth": "1", "Content-Type": "application/xml; charset=utf-8"},
                      data=body.encode(), timeout=180)
        r.raise_for_status()
        for resp in ET.fromstring(r.content).findall("D:response", NS):
            data = resp.find(".//C:calendar-data", NS)
            if data is not None and data.text:
                yield unquote(resp.find("D:href", NS).text), data.text


def events(start, end):
    s = session()
    rows = []
    for cal_href, cal_name in calendars(s):
        for _, ics in fetch_ics(s, cal_href):
            cal = icalendar.Calendar.from_ical(ics)
            for ev in recurring_ical_events.of(cal).between(start, end):
                st = ev.get("DTSTART").dt
                en = ev.get("DTEND").dt if ev.get("DTEND") else None
                allday = not isinstance(st, dt.datetime)
                if not allday:
                    st = st.astimezone(KST) if st.tzinfo else st.replace(tzinfo=KST)
                    if en is not None:
                        en = en.astimezone(KST) if en.tzinfo else en.replace(tzinfo=KST)
                rows.append({"calendar": cal_name, "summary": str(ev.get("SUMMARY", "")).strip(),
                             "start": st.isoformat(), "end": en.isoformat() if en else None,
                             "allday": allday, "location": str(ev.get("LOCATION", "") or "")})
    rows.sort(key=lambda r: (r["start"][:10], r["allday"] is False, r["start"]))
    return rows


def main():
    p = argparse.ArgumentParser(description="네이버 캘린더 일정 조회")
    p.add_argument("start", nargs="?", help="시작 날짜 YYYY-MM-DD (기본: 오늘)")
    p.add_argument("end", nargs="?", help="끝 날짜 YYYY-MM-DD, 미포함 (기본: 시작+7일)")
    p.add_argument("--json", action="store_true")
    a = p.parse_args()
    start = dt.datetime.fromisoformat(a.start) if a.start else dt.datetime.now(KST).replace(
        hour=0, minute=0, second=0, microsecond=0, tzinfo=None)
    end = dt.datetime.fromisoformat(a.end) if a.end else start + dt.timedelta(days=7)
    rows = events(start.replace(tzinfo=KST), end.replace(tzinfo=KST))
    if a.json:
        print(json.dumps(rows, ensure_ascii=False, indent=2))
        return
    for r in rows:
        when = "종일" if r["allday"] else f"{r['start'][11:16]}~{(r['end'] or '')[11:16]}"
        print(f"{r['start'][:10]} {when:11} {r['summary'].replace(chr(10), ' ')}")


if __name__ == "__main__":
    main()
