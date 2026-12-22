# ai-tools: 콘텐츠 자동화 도구 모음

다섯 가지 도구를 `aitools` 명령 하나로 씁니다.

```
Firecrawl(수집) → Perplexity(조사) → 대본 작성(Claude) → Higgsfield(영상) → Blotato(SNS 게시)
                       Playwright: API가 없는 사이트 조작, 스크린샷, PDF
```

## 도구별 설명

| 도구 | 하는 일 | 인증 | 비용 |
|---|---|---|---|
| **Playwright** | 실제 브라우저(Chromium)를 코드로 조작. 스크린샷, PDF, 로그인, 클릭, 양식 입력, 스크래핑 | 없음 | 무료 (설치 완료) |
| **Firecrawl** | 웹페이지를 AI가 읽기 좋은 마크다운으로 변환. 단일 페이지, 사이트 전체 크롤링, 웹 검색 | `Authorization: Bearer 키` | 키 없이 소량 무료, 이후 유료 |
| **Perplexity** | 실시간 웹 검색, 출처가 달린 답변 생성 (Search API, Agent API) | `Authorization: Bearer 키` | 사용량 과금 |
| **Higgsfield** | AI 영상·이미지 생성. Kling, Seedance, Wan, SOUL 등 84개 모델, 비동기 요청 방식 | `Authorization: Key 키ID:시크릿` | 크레딧 과금 |
| **Blotato** | X, 인스타그램, 틱톡, 유튜브, 링크드인, 스레드 등 12개 플랫폼에 게시·예약 | `blotato-api-key: 키` | 유료 요금제 필요 (키 발급 시 무료 체험 즉시 종료) |

## 사용법

```bash
aitools check                                   # 전체 연결 점검

# Firecrawl
aitools firecrawl scrape https://example.com    # 페이지 → 마크다운
aitools firecrawl search "AI 영상 트렌드" --limit 5 --scrape
aitools firecrawl crawl https://blog.example.com --limit 20
aitools firecrawl map https://example.com       # 사이트의 URL 목록

# Perplexity
aitools perplexity search "2026 숏폼 트렌드" --recency month
aitools perplexity ask "이번 주 AI 영상 생성 뉴스 요약" --effort medium

# Higgsfield (모델 경로는 docs/higgsfield-*-models.md 참고)
aitools higgsfield generate higgsfield-ai/soul/v2/standard --prompt "부드러운 햇살의 인물 사진"
aitools higgsfield generate <영상모델경로> --args '{"prompt":"...","image_url":"https://..."}'
aitools higgsfield status <request_id>

# Blotato
aitools blotato accounts                        # accountId 확인
aitools blotato post --account <ID> --platform twitter --text "안녕하세요" --dry-run
aitools blotato post --account <ID> --platform instagram --text "캡션" \
    --media https://.../video.mp4 --at 2026-12-20T09:00:00+09:00
aitools blotato status --account <postSubmissionId>

# Playwright
aitools browser screenshot https://example.com --out shot.png --full
aitools browser pdf https://example.com --out page.pdf
aitools browser text https://example.com
```

`--dry-run`을 붙이면 Blotato에 실제로 보내지 않고 요청 내용만 보여 줍니다. 실제 게시 전에 먼저 확인하세요.

## 네이버 캘린더 조회

일정의 기준은 네이버 캘린더입니다. 구글 캘린더는 필요할 때만 네이버에 맞춰 동기화합니다.

```bash
python3 naver_calendar.py                        # 오늘부터 7일
python3 naver_calendar.py 2026-12-15 2027-01-15  # 기간 지정 (끝 날짜 미포함)
python3 naver_calendar.py --json                 # JSON 출력
```

- 인증: 클라우드 환경 네트워크 시크릿 `caldav.calendar.naver.com` (Basic: 네이버 아이디 + 애플리케이션 비밀번호). 그 밖의 곳에서는 `NAVER_ID`, `NAVER_APP_PASSWORD` 환경 변수.
- 필요 패키지: `pip install icalendar recurring_ical_events`
- 음력 일정은 네이버가 해마다 실제 날짜로 저장해 두므로 그대로 펼쳐집니다.

## 거래장부 자동 입력 (구글 시트용)

`apps-script/Code.gs`는 거래장부 시트에 넣어 쓰는 Apps Script입니다. AI 도구 없이 구글 계정만으로 동작합니다.

- 매일 오전 8시 41분쯤 구글 캘린더의 배달 일정을 '주문' 탭에 넣고, 납품일이 되면 '거래내역' 탭에 매출로 옮깁니다.
- 7일 안에 납품할 주문은 재료를 준비하라고 본인 메일로 한 번 알립니다. 주문과 결제는 하지 않습니다.
- 일정 제목 예: `보내는 사람 김손님, 받는 사람 이손님, 꽃바구니 2개 5만, 미수` 또는 `배달 / 김손님 / 꽃다발 2개 / 60,000원`
- 설치: 시트에서 확장 프로그램 > Apps Script를 열어 코드를 붙여 넣고 저장한 뒤, 시트를 새로 고쳐 거래장부 > 매일 자동 입력 켜기를 누릅니다. 시트 사본에는 코드가 함께 복사되지만, 자동 실행은 사본마다 다시 켜야 합니다.
- 시험: `node apps-script/test.js` (구글 서비스는 모의 객체로 대신합니다)

## API 키 설정

키는 코드나 채팅에 넣지 않습니다. 둘 중 하나로 설정하세요.

1. **클라우드 환경 네트워크 시크릿 (권장)**: claude.ai/code의 환경 설정에서 호스트별로 추가합니다. 저장하면 이후 모든 세션에서 프록시가 키를 자동으로 넣어 줍니다.

   | 호스트 | 헤더 | 접두어 | 값 |
   |---|---|---|---|
   | `api.firecrawl.dev` | Authorization | Bearer | Firecrawl 키 |
   | `api.perplexity.ai` | Authorization | Bearer | Perplexity 키 |
   | `api.higgsfield.ai` | Authorization | Key | `키ID:시크릿` |
   | `backend.blotato.com` | blotato-api-key | (없음) | Blotato 키 (끝의 `=` 유지) |

2. **환경 변수**: `FIRECRAWL_API_KEY`, `PERPLEXITY_API_KEY`, `HF_KEY`(`키ID:시크릿`), `BLOTATO_API_KEY`

키 발급처:
- Firecrawl: https://firecrawl.dev (가입 후 대시보드에서 API Keys 메뉴)
- Perplexity: https://console.perplexity.ai/project/keys
- Higgsfield: https://console.higgsfield.ai
- Blotato: https://my.blotato.com/settings/api

## 참고 문서

`docs/` 폴더에 각 서비스의 공식 API 문서 사본이 있습니다 (2026-12-13 기준).
