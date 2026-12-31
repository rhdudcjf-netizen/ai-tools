import sys, re
from playwright.sync_api import sync_playwright
URL = 'http://127.0.0.1:8791/index.html'
SH = open('/home/user/ai-team-skills/install-all.sh', encoding='utf-8').read()
res = []
def check(name, ok, detail=''):
    res.append((name, ok, detail)); print(('PASS ' if ok else 'FAIL ') + name + (f'  — {detail}' if detail else ''))

with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    for w, h, label in [(390, 844, '모바일'), (720, 900, '채팅 옆 패널'), (1280, 900, '데스크톱')]:
        ctx = b.new_context(viewport={'width': w, 'height': h})
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin='http://127.0.0.1:8791')
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        pg.goto(URL); pg.wait_for_load_state('networkidle')
        sw = pg.evaluate('document.documentElement.scrollWidth')
        check(f'[{label}] 가로 스크롤 없음', sw <= w, f'scrollWidth={sw}')
        check(f'[{label}] 스크립트 오류 없음', not errs, '; '.join(errs)[:200])
        pg.screenshot(path=f'/tmp/claude-0/s/517960349526/scratchpad/wt/{w}.png')
        if w != 390: ctx.close(); continue

        # 1) 카드 수
        counts = pg.evaluate("[...document.querySelectorAll('.dept')].map(d=>[d.id,d.querySelectorAll('.sk').length,d.querySelectorAll('.pick').length])")
        check('부서 7개', len(counts) == 7, str(counts))
        check('부서마다 카드 6개(추가 3개)', all(c == 6 and k == 3 for _, c, k in counts))
        check('스킬 카드 총 42개', pg.locator('.sk').count() == 42)
        names = pg.locator('.sk h3').all_inner_texts()
        names = [n.replace('추가', '').strip() for n in names]
        check('스킬 이름 중복 없음', len(set(names)) == 42, str([n for n in names if names.count(n) > 1]))

        # 2) 네비게이션 링크 → 대상 섹션 존재 + 클릭 시 해시 이동
        hrefs = pg.eval_on_selector_all('nav a, .crew a', 'els=>els.map(e=>e.getAttribute("href"))')
        missing = [x for x in hrefs if not pg.locator(x).count()]
        check(f'내부 링크 {len(hrefs)}개 대상 존재', not missing, str(missing))
        pg.click('nav a[href="#legal"]'); pg.wait_for_timeout(300)
        top = pg.evaluate("document.getElementById('legal').getBoundingClientRect().top")
        check('네비 "법무" 클릭 시 해당 섹션으로 이동', abs(top) < 120, f'top={top:.0f}')

        # 3) 복사 버튼 – 실제 클립보드 내용 확인
        btns = pg.locator('.cp')
        n = btns.count()
        check('복사 버튼 수 (스크립트1 + 카드42 + AI3 = 46)', n == 46, str(n))
        bad = []
        for i in [0, 1, 20, 42, 45]:
            bt = btns.nth(i); tid = bt.get_attribute('data-t')
            bt.scroll_into_view_if_needed(); bt.click()
            clip = pg.evaluate('navigator.clipboard.readText()')
            want = pg.locator('#' + tid).text_content()
            if clip != want or bt.inner_text() != '복사됨': bad.append(tid)
        check('복사 버튼이 정확한 텍스트를 클립보드에 넣음 (표본 5개)', not bad, str(bad))
        pg.wait_for_timeout(1800)
        check('1.6초 뒤 버튼 라벨 원복', btns.nth(0).inner_text() == '복사')

        # 4) 페이지 속 설치 스크립트 == 실제 install-all.sh
        check('페이지 속 스크립트가 install-all.sh와 동일', pg.locator('#script').text_content() == SH)

        # 5) 카드별 명령이 스크립트에 실제 들어있는 저장소/스킬인지
        cards = pg.eval_on_selector_all('.sk pre', 'els=>els.map(e=>e.textContent)')
        pairs = set()
        for line in re.findall(r'^add (\S+) (.+)$', SH, re.M):
            for s in line[1].split('#')[0].split(): pairs.add((line[0], s.strip("'")))
        off = []
        for c in cards:
            repo = c.split()[3]; sks = re.findall(r"--skill '([^']+)'", c)
            off += [f'{repo} {s}' for s in sks if (repo, s) not in pairs and (repo, '*') not in pairs]
        check('카드 명령 42개가 모두 설치 스크립트와 일치', not off, str(off))

        # 6) 모바일 터치 영역 (버튼 높이 ≥ 36px)
        small = pg.evaluate("[...document.querySelectorAll('.cp, nav a')].filter(e=>e.getBoundingClientRect().height<36).length")
        check('복사 버튼·네비 터치 높이 36px 이상', small == 0, f'{small}개 미달')
        ctx.close()
    b.close()
fails = [r for r in res if not r[1]]
print(f'\n결과: {len(res)-len(fails)}/{len(res)} 통과')
sys.exit(1 if fails else 0)
