# 1인 회사 7부서 AI 팀

개발부터 법무까지 7개 부서를 Claude Code(+ Codex CLI, Gemini CLI)로 운영하기 위한 설정 모음입니다.

- **스킬 42개**: 부서 7개 × 6개. 공개 저장소에서 설치합니다(하위 스킬 포함 약 150개).
- **부서 전문가 7명**: `team-dev`, `team-design`, `team-marketing`, `team-social`, `team-finance`, `team-ops`, `team-legal`
- **위임 규칙**: 부서 업무를 맡기면 메인 Claude가 해당 부서 전문가에게 넘깁니다(`~/.claude/CLAUDE.md`에 추가).

## 설치 (Node.js 18 이상, Python 3)

```bash
git clone -b claude/ai-team https://github.com/rhdudcjf-netizen/ai-tools
cd ai-tools/ai-team
bash install-all.sh      # 스킬 42개 + Context7 MCP
bash install-agents.sh   # 부서 전문가 7명 + 위임 규칙
```

Claude Code만 쓰려면 `AGENTS="claude-code" bash install-all.sh`.

## 사용

- 그냥 일을 맡기면 됩니다: "온라인 꽃집 반품 절차 문서 만들어줘" → 운영부가 처리
- 특정 부서를 지정: `@agent-team-legal 이 계약서 봐줘`
- 세션 전체를 한 부서로: `claude --agent team-finance`

## 파일

| 파일 | 내용 |
|---|---|
| `install-all.sh` | 스킬 42개 설치(Claude Code·Codex·Gemini 공용) |
| `agents/team-*.md` | 부서 전문가 지침 원본 |
| `team-routing.md` | 부서 위임 규칙 원본 |
| `build-agents.py` | 원본 → 3개 도구 형식 변환, `install-agents.sh` 생성 |
| `install-agents.sh` | 전문가·위임 규칙 설치(생성 파일) |
| `index.html` | 설치·사용 가이드 페이지 |
| `tests/test_guide.py` | 가이드 페이지 자동 테스트 |

지침을 고친 뒤에는 `python3 build-agents.py`로 `install-agents.sh`를 다시 만드세요.

법무·재무 전문가의 결과는 검토 보조 자료이며 법률·세무 자문이 아닙니다.
