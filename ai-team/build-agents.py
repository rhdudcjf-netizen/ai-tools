"""agents/*.md(원본) → Claude Code / Gemini CLI / Codex 형식 + 단독 설치 스크립트 생성"""
import pathlib, re, json, sys
root = pathlib.Path(__file__).parent
src = sorted((root / 'agents').glob('team-*.md'))

def parse(p):
    t = p.read_text(encoding='utf-8')
    m = re.match(r'^---\n(.*?)\n---\n(.*)$', t, re.S)
    fm = dict(l.split(': ', 1) for l in m.group(1).splitlines())
    return fm, m.group(2).strip() + '\n', t

def gemini(fm, body):
    return f"---\nname: {fm['name']}\ndescription: {json.dumps(fm['description'], ensure_ascii=False)}\n---\n{body}"

def codex(fm, body):
    q = lambda s: json.dumps(s, ensure_ascii=False)
    return f"name = {q(fm['name'])}\ndescription = {q(fm['description'])}\ndeveloper_instructions = '''\n{body}'''\n"

out = ['#!/usr/bin/env bash',
       '# 7개 부서 전문가 에이전트를 Claude Code / Gemini CLI / Codex CLI 에 설치합니다.',
       '# install-all.sh(스킬 설치)와 함께 실행하세요. 같은 이름 파일은 덮어씁니다.',
       'set -e',
       'mkdir -p ~/.claude/agents ~/.gemini/agents ~/.codex/agents']
for p in src:
    fm, body, raw = parse(p)
    n = fm['name']
    for d, ext, txt in [('~/.claude/agents', 'md', raw), ('~/.gemini/agents', 'md', gemini(fm, body)), ('~/.codex/agents', 'toml', codex(fm, body))]:
        assert 'TEAM_EOF' not in txt
        out += [f"cat > {d}/{n}.{ext} <<'TEAM_EOF'", txt.rstrip('\n'), 'TEAM_EOF']
routing = (root / 'team-routing.md').read_text(encoding='utf-8').rstrip('\n')
out += ['# 부서 위임 규칙을 ~/.claude/CLAUDE.md 에 추가(이미 있으면 교체, 다른 내용은 유지)', 'touch ~/.claude/CLAUDE.md', "python3 - <<'PY_EOF'", 'import pathlib, re', "p = pathlib.Path.home() / '.claude' / 'CLAUDE.md'", 'block = """' + routing + '"""', "t = p.read_text(encoding='utf-8')", "t = re.sub(r'<!-- ai-team:start -->.*?<!-- ai-team:end -->\\n?', '', t, flags=re.S).rstrip()", "p.write_text((t + '\\n\\n' if t else '') + block + '\\n', encoding='utf-8')", 'PY_EOF']
out += ['echo "✅ 전문가 에이전트 7명 설치 완료: ' + ' '.join(parse(p)[0]['name'] for p in src) + '"']
(root / 'install-agents.sh').write_text('\n'.join(out) + '\n', encoding='utf-8')
print('wrote install-agents.sh,', len(src), 'agents')
