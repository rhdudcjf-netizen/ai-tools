const GOAL = 10;
const M = Modifier, P = ColorProvider, { Normal, Medium, SemiBold, Bold } = FontWeight, middle = Alignment.CenterVertically, center = Alignment.CenterHorizontally;
const K = { ground: P("#1F5C43", "#103626"), ink: P("#FFFFFF", "#FFFFFF"), soft: P("#CFE2D8", "#BACDC3"), box: P("#174834", "#1B4A36"), line: P("#77A08E", "#668A7A"), accent: P("#FFC9DE", "#FFC9DE"), onAccent: P("#4A1029", "#4A1029"), track: P("#4B806A", "#3F6B58"), stem: P("#8FD19E", "#7DBE8C"), heart: P("#FFD75E", "#FFD75E"), gold: P("#FFE9A3", "#FFE9A3"), goldHeart: P("#F08A4B", "#F08A4B") };

const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...more });
const pill = (text, onClick, m = M) => Button(m.height(40), { onClick, shape: CircleShape, colors: ButtonDefaults.buttonColors({ containerColor: K.accent, contentColor: K.onAccent }), contentPadding: PaddingValues({ start: 12, end: 16 }) }, Icon("add", M.size(20), { bold: true }), Spacer(M.width(6)), say(text, 15, SemiBold));
const disc = (icon, says, onClick) => FilledIconButton(M.size(40), { onClick, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: K.accent, contentColor: K.onAccent }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));

const DAY = 86400000;
const dayKey = (ms, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ms));
const today = ctx => ctx.state.log[dayKey(ctx.now, ctx.timeZone)] ?? 0;
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

// The bed: 10 places, side by side or in 2 rows of 5. A thing done is a flower, the next one a bud, the rest are sprouts.
const PETALS = Path("M15 14a9 9 0 1 0 18 0a9 9 0 1 0-18 0M25 22a9 9 0 1 0 18 0a9 9 0 1 0-18 0M21 34a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9 34a9 9 0 1 0 18 0a9 9 0 1 0-18 0M5 22a9 9 0 1 0 18 0a9 9 0 1 0-18 0");
const TALL = [0.72, 0.94, 0.8, 1, 0.68, 0.88, 1, 0.76, 0.96, 0.82];
function bed(w, h, n, rows) {
  const cols = GOAL / rows, cw = w / cols, rh = h / rows;
  return Canvas(M.weight(1).fillMaxWidth(), { viewport: [w, h] }, d => {
    for (let r = 0; r < rows; r++) {
      const soil = Math.max(4, Math.min(12, rh * 0.12)), base = (r + 1) * rh - soil - (r < rows - 1 ? 3 : 0);
      d.drawRoundRect({ color: K.box, topLeft: Offset(0, base), size: Size(w, soil), cornerRadius: CornerRadius(soil / 2) });
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c, x = (c + 0.5) * cw, s = Math.min(cw * 0.96, base - r * rh, 64), room = base - r * rh, open = i < n, gold = i < n - GOAL;
        const top = open ? base - Math.max(s, room * TALL[i]) + s / 2 : base - Math.max(s * 0.6, room * 0.7 * TALL[i]), lw = Math.max(2, Math.min(5, s * 0.12));
        const green = open || i === n ? K.stem : K.track, ly = open ? (top + s / 2 + base) / 2 : base - (base - top) * 0.35, lf = s * 0.3;
        d.drawLine({ color: green, start: Offset(x, base), end: Offset(x, top), strokeWidth: lw, cap: StrokeCap.Round });
        if (!open || base - top > s) d.drawPath({ color: green, path: Path(`M${x} ${ly}Q${x - lf} ${ly} ${x - lf} ${ly - lf}Q${x} ${ly - lf} ${x} ${ly}Q${x} ${ly - lf} ${x + lf} ${ly - lf}Q${x + lf} ${ly} ${x} ${ly}Z`) });
        if (open) d.translate(x - s / 2, top - s / 2, () => d.scale({ scaleX: s / 48, scaleY: s / 48, pivot: Offset(0, 0) }, () => {
          d.drawPath({ color: gold ? K.gold : K.accent, path: PETALS });
          d.drawCircle({ color: gold ? K.goldHeart : K.heart, radius: 7.5, center: Offset(24, 25) });
        }));
        else d.drawCircle({ color: i === n ? K.accent : K.track, radius: s * 0.2, center: Offset(x, top) });
      }
    }
  });
}

// The last 7 days, today at the end.
function week(ctx, high) {
  const narrow = ctx.width < 162, many = narrow ? 5 : 7;
  const days = Array.from({ length: many }, (_, i) => { const at = ctx.now - (many - 1 - i) * DAY; return { got: ctx.state.log[dayKey(at, ctx.timeZone)] ?? 0, name: new Intl.DateTimeFormat("ko-KR", { timeZone: ctx.timeZone, weekday: "short" }).format(new Date(at)), now: i === many - 1 }; });
  return Column(M.fillMaxWidth().height(high).background(K.box, RoundedCornerShape(16)).padding({ horizontal: narrow ? 10 : 14, vertical: 12 }), { verticalArrangement: Arrangement.spacedBy(8) },
    Row(M.fillMaxWidth(), say(many + "일", 13, Normal, K.soft, M.weight(1)), say(days.reduce((sum, x) => sum + x.got, 0) + "가지", 13, SemiBold, K.ink)),
    Row(M.fillMaxWidth().weight(1), days.map(x => Column(M.weight(1).fillMaxHeight().semantics({ contentDescription: x.name + "요일 " + x.got + "가지" }), { horizontalAlignment: center },
      Box(M.weight(1).width(10), { contentAlignment: Alignment.BottomCenter }, x.got ? Box(M.fillMaxWidth().fillMaxHeight(Math.max(0.25, Math.min(1, x.got / GOAL))).background(K.accent, CircleShape)) : Box(M.size(10).background(x.now ? K.accent : K.track, CircleShape))),
      say(x.name, 13, x.now ? Bold : Normal, x.now ? K.ink : K.soft, M.padding({ top: 4 }))))));
}

widget = {
  initialState: { log: {} },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    add(ctx) { ctx.state.log[dayKey(ctx.now, ctx.timeZone)] = Math.min(99, today(ctx) + 1); },
    undo(ctx) { if (today(ctx) > 0) ctx.state.log[dayKey(ctx.now, ctx.timeZone)] = today(ctx) - 1; },
  },
  control: ctx => ({ title: "한 일 추가", value: today(ctx) + "/" + GOAL, icon: "add", action: "add" }),
  lockScreen: {
    circular: ctx => Box(M.fillMaxSize().padding(4).semantics({ contentDescription: "오늘 한 일 " + today(ctx) + "/" + GOAL }), { contentAlignment: Alignment.Center },
      CircularProgressIndicator(M.fillMaxSize(), { progress: Math.min(1, today(ctx) / GOAL), color: Color.White, trackColor: Color(0x40FFFFFF) }),
      Column(M.padding(8), { horizontalAlignment: center }, Text("한 일", { fontSize: 11, letterSpacing: 0, maxLines: 1 }), Text(today(ctx), { fontSize: 18, fontWeight: 700, lineHeight: 20, letterSpacing: 0 }))),
    rectangular: ctx => Row(M.fillMaxSize().padding({ start: 18, end: 6 }), { verticalAlignment: middle },
      Column(M.weight(1).padding({ vertical: 8 }), Text("오늘 한 일", { fontSize: 12, letterSpacing: 0, maxLines: 1 }), Text(today(ctx) + "/" + GOAL, { fontSize: ctx.width < 150 ? 14 : 18, fontWeight: 700, letterSpacing: 0, maxLines: 1 })),
      IconButton({ onClick: action("add") }, Icon("addCircle", { contentDescription: "한 일 추가" }))),
  },
  render(ctx) {
    const n = today(ctx), E = edge(ctx), w = ctx.width - 2 * E, h = ctx.height - 2 * E, fs = Math.min(ctx.fontScale, 1.3), wide = ctx.width >= 250, flat = wide && ctx.height < 160;
    const undo = n > 0 ? Box(M.size(40).clip(CircleShape).border(1.5, K.line, CircleShape).clickable(action("undo")), { contentAlignment: Alignment.Center }, Icon("arrowBendUpLeft", M.size(20), { tint: K.ink, bold: true, contentDescription: "되돌리기" })) : null;
    const add = (wide ? ctx.width >= 320 && !flat : w >= 165) ? pill("했어요", action("add")) : disc("add", "한 일 추가", action("add"));
    const keys = (...k) => Row({ horizontalArrangement: Arrangement.spacedBy(8), verticalAlignment: middle }, k);
    const root = child => MaterialTheme({ colorScheme: { primary: K.accent, onPrimary: K.onAccent } }, Surface({ color: K.ground, contentColor: K.ink }, child));
    if (flat) return root(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 14 }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(12) },
      Column(M.weight(1).fillMaxHeight(), { verticalArrangement: Arrangement.spacedBy(6) }, say("한 일 " + n, 20, Bold, K.ink), bed(w - (n > 0 ? 100 : 52), ctx.height - 34 - 24 * fs, n, 1)), keys(undo, add)));
    const low = !wide && h < 160, headH = (low ? 24 : 62) * fs;
    const head = low ? say("한 일 " + n, 20, Bold, K.ink) : Column(wide ? M.weight(1) : M, { verticalArrangement: Arrangement.spacedBy(4) }, say(n >= GOAL ? "꽃밭 완성" : "오늘 한 일", 15, Normal, n >= GOAL ? K.accent : K.soft), Row({ horizontalArrangement: Arrangement.spacedBy(8) }, say(n + "/" + GOAL, 34, Bold, K.ink, M.alignByBaseline()), w >= 320 && n < GOAL ? say(GOAL - n + "가지 남음", 15, Medium, K.accent, M.alignByBaseline()) : null));
    const left = h - headH - 12 - (wide ? 0 : 52), weekH = Math.max(112 + 40 * (fs - 1), Math.min(190, left * 0.42)), withWeek = left - weekH - 12 >= (wide ? 80 : 96);
    const garden = bed(w, Math.max(20, withWeek ? left - weekH - 12 : left), n, wide || (left < 60 && w >= 120) ? 1 : 2), days = withWeek ? week(ctx, weekH) : null;
    return root(Column(M.fillMaxSize().padding(E), { verticalArrangement: Arrangement.spacedBy(12) },
      wide ? Row(M.fillMaxWidth(), { verticalAlignment: Alignment.Top }, head, keys(undo, add)) : head, garden, days, wide ? null : keys(add, undo)));
  },
};
