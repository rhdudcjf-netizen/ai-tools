#!/usr/bin/env bash
# 7개 부서 × 6개 스킬(총 42개 + 관련 하위 스킬)을
# Claude Code / Codex CLI(GPT) / Gemini CLI 에 한 번에 설치합니다.
# 사용법:  bash install-all.sh            (세 에이전트 모두)
#          AGENTS="claude-code" bash install-all.sh   (Claude Code만)
set -u
AGENTS="${AGENTS:-claude-code codex gemini-cli}"
FAILED=()

add() {  # add <repo> <skill...>
  local repo="$1"; shift
  local args=()
  for s in "$@"; do args+=(--skill "$s"); done
  for a in $AGENTS; do args+=(--agent "$a"); done
  echo "▶ $repo  ($*)"
  npx -y skills add "$repo" "${args[@]}" -g -y --copy || FAILED+=("$repo $*")
}

# 1) 개발
add obra/superpowers '*'                         # Superpowers (+ systematic-debugging 포함)
add upstash/context7 find-docs context7-mcp        # Context7 스킬
# 2) 디자인
add nextlevelbuilder/ui-ux-pro-max-skill ui-ux-pro-max
add anthropics/skills frontend-design canvas-design
# 3) 마케팅
add AgriciDaniel/claude-seo '*'                   # claude-seo (/seo + 하위 스킬)
add AgriciDaniel/claude-ads '*'                   # claude-ads (/ads + 하위 스킬)
add coreyhaines31/marketingskills ai-seo
# 4) 소셜·콘텐츠
add AgriciDaniel/claude-blog '*'                  # claude-blog (/blog + 하위 스킬)
add coreyhaines31/marketingskills social
add anthropics/knowledge-work-plugins email-sequence
# 5) 재무
add w95/awesome-claude-corporate-skills dcf-model 3-statements pitch-deck
# 6) 운영
add w95/awesome-claude-corporate-skills sop-builder
add rampstackco/claude-skills launch-runbook
add anthropics/skills xlsx
# 7) 법무
add w95/awesome-claude-corporate-skills contract-review compliance
add anthropics/skills docx

# ───── 추가 21개 (부서별 +3) ─────
# 1) 개발
add anthropics/skills webapp-testing mcp-builder
add w95/awesome-claude-corporate-skills system-design
# 2) 디자인
add nextlevelbuilder/ui-ux-pro-max-skill design-system
add anthropics/skills theme-factory
add anthropics/knowledge-work-plugins accessibility-review
# 3) 마케팅
add coreyhaines31/marketingskills copywriting cro marketing-psychology
# 4) 소셜·콘텐츠
add coreyhaines31/marketingskills content-strategy video copy-editing
# 5) 재무
add anthropics/financial-services-plugins comps-analysis unit-economics
add anthropics/knowledge-work-plugins cash-flow-snapshot
# 6) 운영
add w95/awesome-claude-corporate-skills process-optimization
add anthropics/skills pptx pdf
# 7) 법무
add w95/awesome-claude-corporate-skills nda-triage legal-risk-assessment compliance-tracking

# Context7 MCP 서버 (최신 라이브러리 문서 실시간 조회)
if command -v claude >/dev/null; then
  claude mcp add --scope user context7 -- npx -y @upstash/context7-mcp || true
fi
if command -v codex >/dev/null; then
  codex mcp add context7 -- npx -y @upstash/context7-mcp || true
fi
if command -v gemini >/dev/null; then
  gemini mcp add -s user context7 npx -y @upstash/context7-mcp || true
fi

echo
if [ ${#FAILED[@]} -eq 0 ]; then echo "✅ 전부 설치 완료"; else
  echo "⚠️ 실패한 항목:"; printf '  - %s\n' "${FAILED[@]}"; fi
