(() => {
  const KEY = 'minibit-v1';
  const BRIDGE = window.minibit || null;          // Electron 안에서만 있다
  const APP = !!BRIDGE;
  const params = new URLSearchParams(location.search);
  const COLORS = ['#0A84FF', '#FF375F', '#30D158', '#FF9F0A', '#BF5AF2', '#5E5CE6', '#FF6482'];
  const PANEL_KEYS = ['summary', 'heatmap', 'total', 'streak', 'best', 'rate', 'trend', 'weekdayRate', 'weekdayAvg'];
  const SNAP_SIZE = 12, SNAP_MOVE = 8, GAP = 16;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (APP) document.body.classList.add('app');

  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const diffDays = (a, b) => Math.round((b - a) / 864e5);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt1 = v => String(Math.round(v * 10) / 10);
  const dot = d => `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
  const todayOf = h => { const d = new Date(Date.now() - h * 3600e3); d.setHours(0, 0, 0, 0); return d; };
  const panelAll = () => Object.fromEntries(PANEL_KEYS.map(k => [k, true]));
  const L = () => I18N[S.app.lang] || I18N.en;

  function migrate(st) {
    if (!LANGS.includes(st.app.lang)) st.app.lang = detectLang();
    st.widgets.forEach(d => {
      d.panel = d.panel || {};
      PANEL_KEYS.forEach(k => { if (!(k in d.panel)) d.panel[k] = true; });
      if (d.scope !== 'month') d.scope = 'all';
    });
    return st;
  }

  /* ---------- 저장 ---------- */
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      return s && s.app && Array.isArray(s.widgets) ? migrate(s) : null;
    } catch (e) { return null; }
  }
  function save() {
    S.widgets = [...live.values()].map(w => w.d);
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
  }

  function freshApp(lang) {
    return { lang, dayStart: 4, weekStart: 1, display: 'desktop', autostart: true, backup: true };
  }

  // 브라우저 데모용 예시 기록
  function demo(lang) {
    const app = freshApp(lang);
    const t = todayOf(app.dayStart);
    let x = 11; const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280;
    const a = {}, b = {};
    let prev = false;
    for (let i = 150; i >= 1; i--) {
      const on = rnd() < (prev ? 0.76 : 0.5); prev = on;
      if (on) a[ymd(addDays(t, -i))] = rnd() < 0.15 ? 2 : 1;
    }
    for (let i = 120; i >= 1; i--) {
      const p = 1 - i / 120;
      let c = Math.max(0, Math.round(8 - 6 * p + (rnd() - 0.5) * 4));
      if (rnd() < p * 0.35) c = 0;
      if (c) b[ymd(addDays(t, -i))] = c;
    }
    const w = 320, h = 400, gap = 32;
    const sx = Math.max(16, (innerWidth - (w * 2 + gap)) / 2), sy = Math.max(70, (innerHeight - h) / 2 - 24);
    const [t1, t2] = I18N[lang].demoTitles;
    return {
      app, widgets: [
        { id: 'w1', title: t1, mode: 'build', color: 0, start: ymd(addDays(t, -150)), goal: 1, panel: panelAll(), counts: a, x: Math.round(sx), y: Math.round(sy), w, h },
        { id: 'w2', title: t2, mode: 'quit', color: 1, start: ymd(addDays(t, -120)), goal: 3, panel: panelAll(), counts: b, x: Math.round(sx + w + gap), y: Math.round(sy), w, h }
      ]
    };
  }

  const startLang = LANGS.includes(params.get('lang')) ? params.get('lang') : detectLang();
  let S = load() || (APP ? { app: freshApp(startLang), widgets: [] } : demo(startLang));
  if (LANGS.includes(params.get('lang'))) S.app.lang = params.get('lang');
  let T = todayOf(S.app.dayStart);
  const live = new Map();
  let z = 10;

  const desk = document.createElement('main');
  desk.className = 'desk';
  document.body.appendChild(desk);
  const guideV = Object.assign(document.createElement('div'), { className: 'guide v' });
  const guideH = Object.assign(document.createElement('div'), { className: 'guide h' });
  document.body.append(guideV, guideH);

  const ICON_INS = '<svg viewBox="0 0 24 24"><rect x="3.5" y="12" width="4" height="8.5" rx="1.6"/><rect x="10" y="7" width="4" height="13.5" rx="1.6"/><rect x="16.5" y="3.5" width="4" height="17" rx="1.6"/></svg>';
  const ICON_SET = '<svg class="st" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h9M17.5 7H20M4 17h2.5M11 17h9"/><circle cx="15.2" cy="7" r="2.2"/><circle cx="8.8" cy="17" r="2.2"/></svg>';
  const CHEV_L = '<svg class="st" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 6l-6 6 6 6"/></svg>';
  const CHEV_R = '<svg class="st" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 6l6 6-6 6"/></svg>';

  /* ---------- 위젯 ---------- */
  function mount(d, { enter = false, intro = -1 } = {}) {
    const w = { d, view: { y: T.getFullYear(), m: T.getMonth() } };
    const el = document.createElement('section');
    w.el = el;
    el.className = 'widget';
    el.innerHTML = `
      <div class="w-glass" aria-hidden="true"><i></i></div>
      <header class="w-head">
        <div class="w-titles"><div class="w-sub"><span class="mlabel"></span><button class="mnav prev">${CHEV_L}</button><button class="mnav next">${CHEV_R}</button></div><div class="w-title"></div></div>
        <div class="w-actions">
          <button class="ab b-ins">${ICON_INS}</button>
          <button class="ab b-set">${ICON_SET}</button>
        </div>
      </header>
      <div class="w-stage">
        <div class="face f-cal">
          <div class="w-week"></div>
          <div class="w-gridwrap"><div class="w-grid"></div></div>
          <div class="w-foot"><b class="w-count"></b><span class="w-count-label"></span></div>
        </div>
        <div class="face f-insight"><div class="scroll"></div></div>
        <div class="face f-settings"><div class="scroll"></div></div>
        <div class="face f-setup"><div class="scroll"></div></div>
      </div>
      <div class="w-size"></div>
      <div class="w-resize" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M11 4L4 11M11 8L8 11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></div>`;
    place(w);
    el.style.zIndex = ++z;
    applyLook(w);
    desk.appendChild(el);
    live.set(d.id, w);
    setView(w, d.setup ? 'setup' : 'cal');
    wire(w);
    if (enter) { el.classList.add('entering'); setTimeout(() => el.classList.remove('entering'), 900); }
    if (intro >= 0 && !reduce) {
      el.classList.add('intro'); el.style.setProperty('--intro', intro);
      setTimeout(() => el.classList.remove('intro'), 1500 + intro * 120);
    }
    new ResizeObserver(() => { if (el.dataset.view === 'insight') layoutHeat(w); }).observe(el);
    return w;
  }

  function place(w) {
    const s = w.el.style, d = w.d;
    s.left = d.x + 'px'; s.top = d.y + 'px'; s.width = d.w + 'px'; s.height = d.h + 'px';
    glassAt(w);
  }
  // 흐린 바탕화면 조각을 위젯 위치에 맞춘다
  function glassAt(w) {
    w.el.style.setProperty('--wx', w.d.x + 'px');
    w.el.style.setProperty('--wy', w.d.y + 'px');
  }

  function applyLook(w) {
    const el = w.el, d = w.d;
    el.style.setProperty('--accent', COLORS[d.color % COLORS.length]);
    el.dataset.mode = d.mode;
    el.querySelector('.w-title').textContent = d.setup ? L().newWidget : d.title;
    el.querySelector('.mnav.prev').setAttribute('aria-label', L().prevMonth);
    el.querySelector('.mnav.next').setAttribute('aria-label', L().nextMonth);
  }

  function setView(w, v) {
    const el = w.el, t = L();
    el.dataset.view = v;
    for (const k of ['cal', 'insight', 'settings', 'setup']) el.querySelector('.f-' + k).inert = k !== v;
    const bi = el.querySelector('.b-ins'), bs = el.querySelector('.b-set');
    bi.classList.toggle('active', v === 'insight');
    bs.classList.toggle('active', v === 'settings');
    bi.dataset.tip = v === 'insight' ? t.tipBack : t.tipInsight;
    bs.dataset.tip = v === 'settings' ? t.tipBack : t.tipSettings;
    bi.setAttribute('aria-label', bi.dataset.tip);
    bs.setAttribute('aria-label', bs.dataset.tip);
    if (v === 'cal') renderCal(w);
    if (v === 'insight') renderInsight(w);
    if (v === 'settings') renderSettings(w);
    if (v === 'setup') renderSetup(w);
    if (v !== 'cal' && !el.querySelector('.w-grid').children.length) renderCal(w);
  }

  const cnt = (w, k) => w.d.counts[k] || 0;
  // 그날을 해낸 날(만들기) 또는 지킨 날(끊기)로 셀지: 목표나 한도가 있으면 그 기준, 없으면 1회 이상 / 0회
  const metOf = d => d.mode === 'build'
    ? c => c >= (d.goal || 1)
    : c => c <= (d.goal == null ? 0 : d.goal);
  const weekOrder = () => Array.from({ length: 7 }, (_, i) => (i + S.app.weekStart) % 7);
  const weekStartOf = dt => addDays(dt, -((dt.getDay() - S.app.weekStart + 7) % 7));
  function maxCount(w) {
    let m = 1;
    for (const v of Object.values(w.d.counts)) if (v > m) m = v;
    return m;
  }

  /* ---------- 달력 ---------- */
  function renderCal(w, dir, popKey, popType) {
    const el = w.el, d = w.d, { y, m } = w.view, t = L();
    el.querySelector('.w-week').innerHTML = weekOrder().map(i => `<span>${t.dayShort[i]}</span>`).join('');
    const first = new Date(y, m, 1);
    const off = (first.getDay() - S.app.weekStart + 7) % 7;
    const n = new Date(y, m + 1, 0).getDate();
    const start = parse(d.start);
    const build = d.mode === 'build', met = metOf(d);
    let h = '', elapsed = 0, good = 0;
    for (let i = 0; i < off; i++) h += '<span class="cell pad"></span>';
    for (let day = 1; day <= n; day++) {
      const dt = new Date(y, m, day), k = ymd(dt), c = cnt(w, k);
      const pre = dt < start, fut = dt > T, isToday = +dt === +T;
      const cls = ['cell'];
      if (pre) cls.push('pre');
      if (fut) cls.push('future');
      if (isToday) cls.push('today');
      if (!pre && !fut) {
        elapsed++;
        if (met(c)) good++;
        if (build) {
          if (c >= (d.goal || 1)) cls.push('full'); else if (c > 0) cls.push('partial');
        } else if (c > 0) cls.push('full');
      }
      if (k === popKey) cls.push(popType);
      h += `<button class="${cls.join(' ')}" data-k="${k}" ${pre || fut ? 'disabled' : ''} aria-label="${t.md(m, day)}, ${c}"><span class="n">${day}${c >= 2 && !pre && !fut ? `<em>${c}</em>` : ''}</span></button>`;
    }
    const grid = el.querySelector('.w-grid');
    grid.innerHTML = h;
    grid.style.gridTemplateRows = `repeat(${Math.ceil((off + n) / 7)}, minmax(0, 1fr))`;
    if (dir) { grid.classList.remove('slide-next', 'slide-prev'); void grid.offsetWidth; grid.classList.add(dir > 0 ? 'slide-next' : 'slide-prev'); }

    el.querySelector('.mlabel').textContent = t.month(y, m, y !== T.getFullYear());
    el.querySelector('.mnav.prev').disabled = new Date(y, m, 0) < start;
    el.querySelector('.mnav.next').disabled = new Date(y, m + 1, 1) > T;
    const cEl = el.querySelector('.w-count');
    cEl.textContent = good;
    el.querySelector('.w-count-label').textContent = t.countLabel(elapsed, build);
    if (popKey) { cEl.classList.remove('tick'); void cEl.offsetWidth; cEl.classList.add('tick'); }
  }

  function change(w, btn, delta) {
    const k = btn.dataset.k, c = cnt(w, k), nv = Math.max(0, Math.min(999, c + delta));
    if (nv === c) { btn.classList.remove('nope'); void btn.offsetWidth; btn.classList.add('nope'); return; }
    if (nv) w.d.counts[k] = nv; else delete w.d.counts[k];
    save();
    renderCal(w, 0, k, delta > 0 ? 'up' : 'down');
  }

  /* ---------- 통계 계산 ---------- */
  // scope 'all': 기록 시작일부터 오늘까지, 'month': 이번 달 1일(또는 시작일)부터 오늘까지
  function compute(w, scope = w.d.scope) {
    const d = w.d, build = d.mode === 'build';
    const start = parse(d.start);
    const NA = start > T ? 0 : diffDays(start, T) + 1;
    const all = [];
    for (let i = 0; i < NA; i++) { const dt = addDays(start, i); all.push({ dt, c: cnt(w, ymd(dt)) }); }
    const monthStart = new Date(T.getFullYear(), T.getMonth(), 1);
    const from = scope === 'month' && monthStart > start ? monthStart : start;
    const s = all.filter(x => x.dt >= from);
    const N = s.length;
    const good = metOf(d);
    let total = 0, best = 0, run = 0;
    for (const x of s) { if (good(x.c)) { total++; run++; if (run > best) best = run; } else run = 0; }
    // 지금 이어지는 연속은 범위와 상관없이 끊긴 날까지 거슬러 센다
    let cur = 0, i = NA - 1;
    // 만들기는 오늘을 아직 못 채웠으면 오늘을 빼고 어제까지의 연속을 보여 준다
    if (build && NA && !good(all[i].c)) i--;
    while (i >= 0 && good(all[i].c)) { cur++; i--; }
    const rate = d.goal == null || !N ? null :
      Math.round(s.filter(x => build ? x.c >= d.goal : x.c <= d.goal).length / N * 100);
    // 평균은 끝난 날로만 낸다. 오늘은 아직 진행 중이라 평균을 끌어내린다.
    const done = s.filter(x => +x.dt !== +T);
    // 요일별: 목표가 있으면 목표 기준, 없으면 만들기는 1회 이상, 끊기는 0회를 달성으로 본다.
    // 누른 기록이 바로 보이도록 오늘도 넣는다(Elliott 결정 12-02).
    const hit = good;
    const wd = Array.from({ length: 7 }, () => ({ sum: 0, n: 0, hit: 0 }));
    for (const x of s) { const o = wd[x.dt.getDay()]; o.n++; o.sum += x.c; if (hit(x.c)) o.hit++; }
    return { s, done, N, total, best, cur, rate, wd, build, from, scope: scope === 'month' ? 'month' : 'all' };
  }

  function summary(w, st) {
    const { s, N, build } = st, t = L();
    if (N < 14) {
      const base = st.done.length ? st.done : s;
      const avg = base.reduce((a, x) => a + x.c, 0) / Math.max(1, base.length);
      return t.early(N, fmt1(avg), build);
    }
    const P = N >= 60 ? 30 : 14;
    const slice = (from, to) => s.slice(Math.max(0, from), to);
    const recent = slice(N - P, N);
    const met = metOf(w.d);
    if (build) {
      const a = recent.filter(x => met(x.c)).length;
      let out = t.buildRecent(P, a);
      if (N >= 2 * P) {
        const diff = a - slice(N - 2 * P, N - P).filter(x => met(x.c)).length;
        out += diff > 0 ? t.buildMore(P, diff) : diff < 0 ? t.buildLess(P, -diff) : t.buildSame(P);
      }
      return out;
    }
    const avg = arr => arr.reduce((a, x) => a + x.c, 0) / Math.max(1, arr.length);
    const dn = st.done, M = dn.length;
    const r = avg(dn.slice(Math.max(0, M - P)));
    if (M >= 2 * P) {
      const f = avg(dn.slice(0, P));
      if (Math.abs(f - r) < 0.1) return t.quitSame(P, fmt1(r));
      return t.quitMove(P, fmt1(f), fmt1(r), r < f);
    }
    return t.quitRecent(P, fmt1(r), recent.filter(x => met(x.c)).length);
  }

  /* ---------- 인사이트 ---------- */
  function renderInsight(w) {
    const d = w.d, st = compute(w), P = d.panel, t = L(), LB = t.labels[d.mode];
    const sc = w.el.querySelector('.f-insight .scroll');
    if (!st.N) { sc.innerHTML = `<p class="i-summary">${t.notStarted}</p>`; return; }
    let h = '';
    // 한 줄 요약은 처음과 최근을 비교하므로 늘 전체 기간으로 낸다
    if (P.summary) h += `<p class="i-summary">${summary(w, st.scope === 'all' ? st : compute(w, 'all'))}</p>`;
    if (P.heatmap) h += heatHTML(w, st);
    const tiles = [];
    if (P.total) tiles.push([LB.total, st.total, t.unitDay]);
    if (P.streak) tiles.push([LB.streak, st.cur, st.build ? t.unitDay : t.unitStreakQuit]);
    if (P.best) tiles.push([LB.best, st.best, t.unitDay]);
    if (P.rate && st.rate != null) tiles.push([LB.rate, st.rate, '%']);
    if (tiles.length) h += `<div class="i-stats">${tiles.map(([l, v, u]) => `<div class="tile"><div class="tv"><b data-to="${v}">0</b><small>${typeof u === 'function' ? u(v) : u}</small></div><span>${l}</span></div>`).join('')}</div>`;
    if (P.trend) h += trendHTML(w, st);
    if (P.weekdayRate) h += weekHTML(w, st, 'rate');
    if (P.weekdayAvg) h += weekHTML(w, st, 'avg');
    if (!h) h = `<p class="cap">${t.pickItems}</p>`;
    sc.innerHTML = h;
    sc.scrollTop = 0;
    layoutHeat(w);
    bindTrend(w);
    sc.querySelectorAll('.tile b').forEach((b, i) => countUp(b, +b.dataset.to, 280 + i * 80));
  }

  function heatHTML(w, st) {
    const d = w.d, t = L(), start = st.from, first = weekStartOf(start);
    const W = diffDays(first, weekStartOf(T)) / 7 + 1;
    const ref = st.build ? Math.max(1, d.goal || maxCount(w)) : maxCount(w);
    let cells = '', months = '', lastM = -1;
    for (let i = 0; i < W * 7; i++) {
      const dt = addDays(first, i), col = Math.floor(i / 7);
      if (i % 7 === 0) {
        const mm = (dt < start ? start : dt).getMonth();
        if (mm !== lastM) { months += `<span style="grid-column:${col + 1}">${t.monthShort(mm)}</span>`; lastM = mm; }
      }
      const out = dt < start || dt > T, c = out ? 0 : cnt(w, ymd(dt));
      const lv = c ? Math.min(4, Math.max(1, Math.ceil(c / ref * 4))) : 0;
      const cls = [out ? 'out' : lv ? 'l' + lv : '', +dt === +T ? 'today' : ''].join(' ').trim();
      cells += `<i class="${cls}" style="--d:${Math.min(col * 14, 700)}" title="${t.md(dt.getMonth(), dt.getDate())} ${out ? '' : c}"></i>`;
    }
    return `<section><div class="i-h">${st.scope === 'month' ? t.heatMonth(st.N) : t.heatHead(st.N)}<span>${t.heatFrom(dot(start))}</span></div>
      <div class="hm-scroll" data-w="${W}"><div class="hm-months">${months}</div><div class="hm-grid">${cells}</div></div>
      <div class="hm-legend"><span>${t.less}</span><i></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>${t.more}</span></div></section>`;
  }

  function layoutHeat(w) {
    const box = w.el.querySelector('.f-insight .hm-scroll');
    if (!box) return;
    const W = +box.dataset.w, gap = 2;
    const cs = Math.max(4, Math.min(24, Math.floor((box.clientWidth - 4 - (W - 1) * gap) / W)));
    box.style.setProperty('--cs', cs + 'px');
    box.style.setProperty('--g', gap + 'px');
    box.scrollLeft = box.scrollWidth;
    box.classList.toggle('ovf', box.scrollWidth > box.clientWidth + 1);
    // 범례와 날짜를 격자 오른쪽 끝에 맞춘다
    // 격자가 좁으면(기록 초반) 폭을 맞추지 않는다. 맞추면 제목과 범례가 한 글자씩 접힌다.
    const gw = Math.min(box.clientWidth, box.querySelector('.hm-grid').offsetWidth + 4);
    const sec = box.closest('section');
    const wide = gw >= Math.min(220, box.clientWidth * 0.7);
    sec.querySelector('.hm-legend').style.width = wide ? gw + 'px' : '';
    sec.querySelector('.i-h').style.width = wide ? gw + 'px' : '';
  }

  function smooth(p) {
    let d = `M${p[0][0]},${p[0][1]}`;
    for (let i = 0; i < p.length - 1; i++) {
      const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1} ${c2} ${p2}`;
    }
    return d;
  }

  // 하루 평균 추세: 끝난 날마다 최근 7일 평균을 잇는다
  function trendHTML(w, st) {
    const days = st.done, t = L(), title = t.labels[w.d.mode].trend;
    w._trend = null;
    if (days.length < 14) return `<section><div class="i-h">${title}</div><p class="cap">${t.trendNeed}</p></section>`;
    const roll = days.map((_, i) => {
      const from = Math.max(0, i - 6);
      let sum = 0; for (let j = from; j <= i; j++) sum += days[j].c;
      return sum / (i - from + 1);
    });
    const g = w.d.goal;
    const maxV = Math.max(...roll, g || 0, 1) * 1.18;
    const n = days.length;
    const pts = roll.map((v, i) => [+(i / (n - 1) * 100).toFixed(3), +(100 - v / maxV * 100).toFixed(3)]);
    w._trend = { days, roll, pts };
    const line = smooth(pts);
    const id = 'g' + w.d.id;
    const last = pts[n - 1];
    const gy = g ? +(100 - g / maxV * 100).toFixed(2) : null;
    const f = days[0].dt, l = days[n - 1].dt;
    return `<section><div class="i-h">${title}<span>${t.trendSub(fmt1(roll[n - 1]))}</span></div>
      <div class="trend">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
          ${gy != null ? `<line class="gl" x1="0" x2="100" y1="${gy}" y2="${gy}"/>` : ''}
          <path class="ar" d="${line} L100,100 L0,100 Z" fill="url(#${id})"/>
          <path class="ln" d="${line}"/>
        </svg>
        ${gy != null ? `<span class="gl-t" style="top:${gy}%">${st.build ? t.goalWord : t.limitWord} ${g}</span>` : ''}
        <i class="dot" style="left:${last[0]}%;top:${last[1]}%"></i>
        <i class="hv"></i><i class="hd"></i><div class="htip"></div>
      </div>
      <div class="axis"><span>${t.md(f.getMonth(), f.getDate())}</span><span>${t.md(l.getMonth(), l.getDate())}</span></div></section>`;
  }

  function bindTrend(w) {
    const box = w.el.querySelector('.f-insight .trend');
    if (!box || !w._trend) return;
    const { days, roll, pts } = w._trend;
    const hv = box.querySelector('.hv'), hd = box.querySelector('.hd'), tip = box.querySelector('.htip');
    const show = e => {
      const t = L(), r = box.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const i = Math.round(p * (days.length - 1));
      const [x, y] = pts[i], dt = days[i].dt;
      hv.style.left = x + '%';
      hd.style.left = x + '%'; hd.style.top = y + '%';
      tip.innerHTML = `<b>${t.md(dt.getMonth(), dt.getDate())} ${t.dayLong[dt.getDay()]}</b><span>${t.times(days[i].c)}<em>${t.avg7(fmt1(roll[i]))}</em></span>`;
      const tw = tip.offsetWidth, px = x / 100 * r.width;
      tip.style.left = Math.min(r.width - tw, Math.max(0, px - tw / 2)) + 'px';
      box.classList.add('hover');
    };
    box.addEventListener('pointermove', show);
    box.addEventListener('pointerdown', show);
    box.addEventListener('pointerleave', () => box.classList.remove('hover'));
  }

  // kind 'rate': 요일별 달성률 (가장 낮은 요일 강조) / 'avg': 요일별 평균 횟수 (가장 많은 요일 강조)
  function weekHTML(w, st, kind) {
    const isRate = kind === 'rate', order = weekOrder(), d = w.d, t = L();
    const vals = order.map(i => { const o = st.wd[i]; return o.n ? (isRate ? o.hit / o.n * 100 : o.sum / o.n) : null; });
    const valid = vals.filter(v => v != null);
    const max = Math.max(...valid, isRate ? 1 : 0.1);
    let hi = -1;
    valid.length && vals.forEach((v, i) => {
      if (v == null) return;
      if (hi < 0 || (isRate ? v < vals[hi] : v > vals[hi])) hi = i;
    });
    const flat = valid.length && Math.max(...valid) - Math.min(...valid) < (isRate ? 3 : 0.15);
    const bars = vals.map((v, i) => `<div class="bar ${i === hi && !flat ? 'hi' : ''}" style="--h:${v == null ? 0 : v / max * 100}%;--k:${i}"><em>${v == null ? '' : isRate ? Math.round(v) + '%' : fmt1(v)}</em><i></i></div>`).join('');
    let cap;
    if (st.N < 14) cap = t.weekEarly;
    else if (flat) cap = t.weekFlat;
    else cap = isRate ? t.weekLow(t.dayLong[order[hi]]) : t.weekHigh(t.dayLong[order[hi]]);
    const basis = !isRate ? '' : st.build
      ? (d.goal ? t.basisBuildGoal(d.goal) : t.basisBuildNone)
      : (d.goal != null ? t.basisQuitGoal(d.goal) : t.basisQuitNone);
    return `<section><div class="i-h">${t.labels[d.mode][isRate ? 'weekdayRate' : 'weekdayAvg']}${basis ? `<span>${basis}</span>` : ''}</div>
      <div class="bars">${bars}</div>
      <div class="bars-x">${order.map(i => `<span>${t.dayShort[i]}</span>`).join('')}</div>
      <p class="cap">${cap}</p></section>`;
  }

  function countUp(node, to, delay) {
    if (reduce) { node.textContent = to; return; }
    setTimeout(() => {
      const t0 = performance.now();
      const step = t => {
        const p = Math.min(1, (t - t0) / 900);
        node.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, delay);
  }

  /* ---------- 폼 조각 ---------- */
  const seg = (name, opts, val) => {
    const idx = Math.max(0, opts.findIndex(o => String(o[0]) === String(val)));
    return `<div class="seg" data-name="${name}" style="--n:${opts.length};--i:${idx}"><span class="thumb"></span>${opts.map(([v, l]) => `<button data-v="${v}" class="${String(v) === String(val) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  };
  const toggle = (name, on) => `<button class="tg" role="switch" data-name="${name}" aria-checked="${!!on}"></button>`;
  const swatches = cur => `<div class="sw">${COLORS.map((c, i) => `<button style="--c:${c}" data-i="${i}" class="${i === cur % COLORS.length ? 'on' : ''}" aria-label="${L().colorN(i + 1)}"></button>`).join('')}</div>`;

  function bindSeg(root, fn) {
    root.querySelectorAll('.seg').forEach(sg => sg.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const btns = [...sg.querySelectorAll('button')];
      btns.forEach(x => x.classList.toggle('on', x === b));
      sg.style.setProperty('--i', btns.indexOf(b));
      fn(sg.dataset.name, b.dataset.v);
    }));
  }
  function bindSwatch(root, fn) {
    root.querySelectorAll('.sw').forEach(sw => sw.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      sw.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      fn(+b.dataset.i);
    }));
  }
  function bindToggle(root, fn) {
    root.querySelectorAll('.tg').forEach(tg => tg.addEventListener('click', () => {
      const on = tg.getAttribute('aria-checked') !== 'true';
      tg.setAttribute('aria-checked', on);
      fn(tg.dataset.name, on);
    }));
  }

  /* ---------- 위젯 설정 ---------- */
  function renderSettings(w) {
    const d = w.d, t = L(), LB = t.labels[d.mode], build = d.mode === 'build';
    const sc = w.el.querySelector('.f-settings .scroll');
    sc.innerHTML = `
      <label class="fr"><span>${t.name}</span><input class="txt in-title" maxlength="24" value="${esc(d.title)}"></label>
      <div class="fr"><span>${t.mode}</span>${seg('mode', [['build', t.modeBuild], ['quit', t.modeQuit]], d.mode)}</div>
      <div class="fr"><span>${t.color}</span>${swatches(d.color)}</div>
      <label class="fr"><span>${t.startDate}</span><input type="date" class="txt in-start" value="${d.start}" max="${ymd(T)}"></label>
      <p class="help">${t.startHelp}</p>
      <div class="fr"><span>${build ? t.goalBuild : t.goalQuit}</span>
        <div class="stepper"><button data-d="-1" aria-label="${t.dec}">−</button><output class="${d.goal == null ? 'none' : ''}">${d.goal == null ? t.none : d.goal}</output><button data-d="1" aria-label="${t.inc}">+</button></div></div>
      <p class="help">${build ? t.goalHelpBuild : t.goalHelpQuit}${t.goalHelpNone}</p>
      <div class="fr"><span>${t.scope}</span>${seg('scope', [['all', t.scopeAll], ['month', t.scopeMonth]], d.scope || 'all')}</div>
      <p class="help">${t.scopeHelp}</p>
      <div class="fr"><span>${t.panelItems}</span><div class="tgl-list">${PANEL_KEYS.map(k => `<div class="tgl-row ${k === 'rate' && d.goal == null ? 'dim' : ''}"><span>${LB[k]}${k === 'rate' && d.goal == null ? t.needGoal : ''}</span>${toggle(k, d.panel[k])}</div>`).join('')}</div></div>
      <button class="danger">${t.del}</button>
      <button class="linkbtn open-app">${t.openApp}</button>`;

    const title = sc.querySelector('.in-title');
    title.addEventListener('input', () => { d.title = title.value.trim() || L().defaultTitle; applyLook(w); save(); });
    title.addEventListener('keydown', e => { if (e.key === 'Enter') title.blur(); });

    bindSeg(sc, (name, v) => {
      if (name === 'scope') { d.scope = v; save(); return; }
      d.mode = v;
      if (v === 'build' && d.goal === 0) d.goal = null;
      applyLook(w); save();
      setTimeout(() => { const top = sc.scrollTop; renderSettings(w); sc.scrollTop = top; }, 320);
    });
    bindSwatch(sc, i => { d.color = i; applyLook(w); save(); });

    const startIn = sc.querySelector('.in-start');
    startIn.addEventListener('change', () => {
      if (!startIn.value) { startIn.value = d.start; return; }
      if (parse(startIn.value) > T) startIn.value = ymd(T);
      d.start = startIn.value;
      const s = parse(d.start);
      if (new Date(w.view.y, w.view.m + 1, 0) < s) w.view = { y: s.getFullYear(), m: s.getMonth() };
      save();
    });

    const out = sc.querySelector('.stepper output');
    sc.querySelector('.stepper').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const min = build ? 1 : 0, g = d.goal;
      let nv;
      if (+b.dataset.d > 0) nv = g == null ? min : Math.min(99, g + 1);
      else nv = g == null ? null : g - 1 < min ? null : g - 1;
      if (nv === g) return;
      d.goal = nv; save();
      renderCal(w);
      out.textContent = nv == null ? t.none : nv;
      out.classList.toggle('none', nv == null);
      out.classList.remove('tick'); void out.offsetWidth; out.classList.add('tick');
      const rateRow = sc.querySelectorAll('.tgl-row')[PANEL_KEYS.indexOf('rate')];
      rateRow.classList.toggle('dim', nv == null);
      rateRow.querySelector('span').textContent = LB.rate + (nv == null ? t.needGoal : '');
    });

    bindToggle(sc, (k, on) => { d.panel[k] = on; save(); });

    const del = sc.querySelector('.danger');
    let armT;
    del.addEventListener('click', () => {
      if (!del.classList.contains('armed')) {
        del.classList.add('armed'); del.textContent = t.delArmed;
        clearTimeout(armT);
        armT = setTimeout(() => { del.classList.remove('armed'); del.textContent = t.del; }, 3000);
        return;
      }
      removeWidget(w);
    });
    sc.querySelector('.open-app').addEventListener('click', openApp);
  }

  /* ---------- 새 위젯 만들기 ---------- */
  function renderSetup(w) {
    const d = w.d, t = L();
    const sc = w.el.querySelector('.f-setup .scroll');
    const typed = sc.querySelector('.in-title') ? sc.querySelector('.in-title').value : '';
    sc.innerHTML = `
      <label class="fr"><span>${t.name}</span><input class="txt in-title" maxlength="24" placeholder="${esc(t.namePh)}" value="${esc(typed)}"></label>
      <div class="fr"><span>${t.mode}</span>${seg('mode', [['build', t.modeBuild], ['quit', t.modeQuit]], d.mode)}</div>
      <div class="fr"><span>${t.color}</span>${swatches(d.color)}</div>
      <div class="row2"><button class="ghost cancel">${t.cancel}</button><button class="primary go">${t.start}</button></div>`;
    const title = sc.querySelector('.in-title');
    bindSeg(sc, (_, v) => { d.mode = v; applyLook(w); });
    bindSwatch(sc, i => { d.color = i; applyLook(w); });
    const go = () => {
      d.title = title.value.trim() || L().newHabit;
      delete d.setup;
      d.start = ymd(T);
      applyLook(w); save();
      setView(w, 'cal');
    };
    title.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    sc.querySelector('.go').addEventListener('click', go);
    sc.querySelector('.cancel').addEventListener('click', () => removeWidget(w));
  }

  function addWidget() {
    const n = live.size, used = new Set([...live.values()].map(w => w.d.color));
    let color = COLORS.findIndex((_, i) => !used.has(i)); if (color < 0) color = n % COLORS.length;
    const w = 320, h = 400;
    const d = {
      id: 'w' + Date.now(), title: L().newHabit, mode: 'build', color, start: ymd(T), goal: null, panel: panelAll(), counts: {},
      x: Math.round(Math.max(16, Math.min(innerWidth - w - 16, innerWidth / 2 - w / 2 + (n % 4) * 28 - 42))),
      y: Math.round(Math.max(APP ? 16 : 70, Math.min(innerHeight - h - (APP ? 16 : 80), innerHeight / 2 - h / 2 + (n % 4) * 24 - 36))),
      w, h, setup: true
    };
    const wd = mount(d, { enter: true });
    save();
    setTimeout(() => wd.el.querySelector('.f-setup .in-title').focus(), 420);
  }

  function removeWidget(w) {
    w.el.classList.add('leaving');
    live.delete(w.d.id);
    save();
    setTimeout(() => { w.el.remove(); hover.check(); }, reduce ? 0 : 420);
  }

  /* ---------- 자석 정렬 ---------- */
  const others = w => [...live.values()].filter(o => o !== w);
  function showGuide(g, pos) {
    if (pos == null) { g.classList.remove('show'); return; }
    g.classList.add('show');
    if (g === guideV) g.style.left = pos + 'px'; else g.style.top = pos + 'px';
  }
  function nearest(v, cands) {
    let best = null;
    for (const c of cands) { const dd = Math.abs(c.v - v); if (dd <= SNAP_MOVE && (!best || dd < best.dd)) best = { ...c, dd }; }
    return best;
  }
  function snapMove(w, x, y) {
    const d = w.d, xs = [], ys = [];
    for (const { d: o } of others(w)) {
      xs.push({ v: o.x, g: o.x }, { v: o.x + o.w - d.w, g: o.x + o.w }, { v: o.x + o.w + GAP, g: null }, { v: o.x - GAP - d.w, g: null });
      ys.push({ v: o.y, g: o.y }, { v: o.y + o.h - d.h, g: o.y + o.h }, { v: o.y + o.h + GAP, g: null }, { v: o.y - GAP - d.h, g: null });
    }
    const bx = nearest(x, xs), by = nearest(y, ys);
    showGuide(guideV, bx ? bx.g : null);
    showGuide(guideH, by ? by.g : null);
    return [bx ? bx.v : x, by ? by.v : y];
  }
  function snapSize(w, nw, nh) {
    let mw = null, mh = null;
    for (const o of others(w)) {
      const dw = Math.abs(nw - o.d.w), dh = Math.abs(nh - o.d.h);
      if (dw <= SNAP_SIZE && (!mw || dw < Math.abs(nw - mw.d.w))) mw = o;
      if (dh <= SNAP_SIZE && (!mh || dh < Math.abs(nh - mh.d.h))) mh = o;
    }
    live.forEach(o => o.el.classList.toggle('match', o === mw || o === mh));
    return { w: mw ? mw.d.w : nw, h: mh ? mh.d.h : nh, sw: !!mw, sh: !!mh };
  }

  /* ---------- 상호작용 ---------- */
  function wire(w) {
    const el = w.el, d = w.d;
    el.addEventListener('pointerdown', () => { el.style.zIndex = ++z; }, true);

    el.querySelector('.b-ins').addEventListener('click', () => setView(w, el.dataset.view === 'insight' ? 'cal' : 'insight'));
    el.querySelector('.b-set').addEventListener('click', () => setView(w, el.dataset.view === 'settings' ? 'cal' : 'settings'));

    const grid = el.querySelector('.w-grid');
    const cellOf = e => { const c = e.target.closest('.cell'); return c && !c.disabled && !c.classList.contains('pad') ? c : null; };
    grid.addEventListener('click', e => { const c = cellOf(e); if (c) change(w, c, +1); });
    grid.addEventListener('contextmenu', e => { e.preventDefault(); const c = cellOf(e); if (c) change(w, c, -1); });

    const shiftMonth = dir => {
      let { y, m } = w.view;
      m += dir; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; }
      const s = parse(d.start);
      if (new Date(y, m, 1) > T || new Date(y, m + 1, 0) < s) {
        el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
        return;
      }
      w.view = { y, m };
      renderCal(w, dir);
    };
    el.querySelector('.mnav.prev').addEventListener('click', () => shiftMonth(-1));
    el.querySelector('.mnav.next').addEventListener('click', () => shiftMonth(1));
    let wheelLock = 0;
    el.querySelector('.f-cal').addEventListener('wheel', e => {
      e.preventDefault();
      if (Math.abs(e.deltaY) < 8 || performance.now() < wheelLock) return;
      wheelLock = performance.now() + 420;
      shiftMonth(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });

    // 상단 어디든 잡고 이동
    const head = el.querySelector('.w-head');
    head.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button,input,select')) return;
      e.preventDefault();
      const sx = e.clientX, sy = e.clientY, ox = d.x, oy = d.y;
      head.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
      hover.lock(true);
      const move = ev => {
        let nx = ox + ev.clientX - sx, ny = Math.max(0, oy + ev.clientY - sy);
        nx = Math.max(60 - d.w, Math.min(innerWidth - 60, nx));
        ny = Math.min(innerHeight - 40, ny);
        [nx, ny] = snapMove(w, Math.round(nx), Math.round(ny));
        d.x = nx; d.y = ny;
        el.style.left = nx + 'px'; el.style.top = ny + 'px';
        glassAt(w);
      };
      const up = () => {
        el.classList.remove('dragging');
        head.removeEventListener('pointermove', move);
        showGuide(guideV, null); showGuide(guideH, null);
        hover.lock(false);
        save();
      };
      head.addEventListener('pointermove', move);
      head.addEventListener('pointerup', up, { once: true });
      head.addEventListener('pointercancel', up, { once: true });
    });

    // 크기 조절 + 자석
    const rz = el.querySelector('.w-resize'), size = el.querySelector('.w-size');
    rz.addEventListener('pointerdown', e => {
      e.preventDefault();
      const sx = e.clientX, sy = e.clientY, ow = d.w, oh = d.h;
      rz.setPointerCapture(e.pointerId);
      el.classList.add('resizing');
      hover.lock(true);
      const move = ev => {
        const nw = Math.round(Math.max(220, ow + ev.clientX - sx));
        const nh = Math.round(Math.max(240, oh + ev.clientY - sy));
        const r = snapSize(w, nw, nh);
        d.w = r.w; d.h = r.h;
        el.style.width = r.w + 'px'; el.style.height = r.h + 'px';
        size.innerHTML = `${r.sw ? `<b>${r.w}</b>` : r.w} × ${r.sh ? `<b>${r.h}</b>` : r.h}`;
      };
      const up = () => {
        el.classList.remove('resizing');
        rz.removeEventListener('pointermove', move);
        live.forEach(o => o.el.classList.remove('match'));
        hover.lock(false);
        save();
      };
      move(e);
      rz.addEventListener('pointermove', move);
      rz.addEventListener('pointerup', up, { once: true });
      rz.addEventListener('pointercancel', up, { once: true });
    });
  }

  /* ---------- 앱 전체 설정 ---------- */
  const sheetBg = document.createElement('div');
  sheetBg.className = 'sheet-bg';
  document.body.appendChild(sheetBg);

  function renderApp() {
    const a = S.app, t = L();
    sheetBg.innerHTML = `<div class="sheet" role="dialog" aria-label="${t.appTitle}">
      <div class="sheet-h"><b>${t.appTitle}</b><button class="ab close" aria-label="${t.close}"><svg viewBox="0 0 24 24" class="st" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg></button></div>
      <div class="fr"><span>${t.language}</span>${seg('lang', LANGS.map(k => [k, I18N[k].langName]), a.lang)}</div>
      <label class="fr"><span>${t.dayStart}</span><select class="txt sel-day">${[0, 1, 2, 3, 4, 5, 6].map(h => `<option value="${h}" ${h === a.dayStart ? 'selected' : ''}>${h === 0 ? t.midnight : t.hourAm(h)}</option>`).join('')}</select></label>
      <p class="help">${t.dayHelp}</p>
      <div class="fr"><span>${t.weekStart}</span>${seg('weekStart', [[1, t.monday], [0, t.sunday]], a.weekStart)}</div>
      <div class="fr"><span>${t.display}</span>${seg('display', [['desktop', t.displayDesk], ['top', t.displayTop]], a.display)}</div>
      <div class="tgl-list">
        <div class="tgl-row"><span>${t.autostart}</span>${toggle('autostart', a.autostart)}</div>
        <div class="tgl-row"><span>${t.backup}</span>${toggle('backup', a.backup)}</div>
      </div>
      <div class="row2"><button class="ghost exp">${t.exp}</button><button class="ghost imp">${t.imp}</button></div>
      ${APP ? `<button class="linkbtn bk-folder">${t.backupFolder}</button>` : ''}
      <input type="file" accept="application/json,.json" hidden>
      <p class="msg"></p>
    </div>`;
    const sh = sheetBg.querySelector('.sheet'), msg = sh.querySelector('.msg');
    sh.querySelector('.close').addEventListener('click', closeApp);
    sh.querySelector('.sel-day').addEventListener('change', e => {
      a.dayStart = +e.target.value; refreshDay(); save();
    });
    bindSeg(sh, (name, v) => {
      if (name === 'weekStart') { a.weekStart = +v; live.forEach(w => setView(w, w.el.dataset.view)); }
      else if (name === 'lang') { a.lang = v; save(); applyLang(); renderApp(); return; }
      else a[name] = v;
      save(); syncMain();
    });
    bindToggle(sh, (name, on) => { a[name] = on; save(); syncMain(); if (name === 'backup' && on) backupNow(true); });
    sh.querySelector('.exp').addEventListener('click', () => {
      save();
      const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = Object.assign(document.createElement('a'), { href: url, download: t.fileName(ymd(T)) });
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      msg.textContent = t.exported;
    });
    const bk = sh.querySelector('.bk-folder');
    if (bk) bk.addEventListener('click', () => BRIDGE.openBackups());
    const file = sh.querySelector('input[type=file]');
    sh.querySelector('.imp').addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      try {
        const data = JSON.parse(await file.files[0].text());
        if (!data || !data.app || !Array.isArray(data.widgets)) throw 0;
        live.forEach(w => w.el.remove()); live.clear();
        S = migrate(data); T = todayOf(S.app.dayStart);
        S.widgets.forEach((d, i) => mount(d, { intro: i }));
        save(); applyLang(); renderApp(); syncMain();
        sheetBg.querySelector('.msg').textContent = L().imported;
      } catch (e) { msg.textContent = L().importFail; }
      file.value = '';
    });
  }
  function openApp() { renderApp(); sheetBg.classList.add('open'); hover.check(); }
  function closeApp() { sheetBg.classList.remove('open'); hover.check(); }
  sheetBg.addEventListener('click', e => { if (e.target === sheetBg) closeApp(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeApp(); });

  function refreshDay() {
    const t = todayOf(S.app.dayStart);
    if (+t === +T) return;
    const moved = live.size && [...live.values()].every(w => w.view.y === T.getFullYear() && w.view.m === T.getMonth());
    T = t;
    live.forEach(w => {
      if (moved) w.view = { y: T.getFullYear(), m: T.getMonth() };
      setView(w, w.el.dataset.view);
    });
    backupNow();
  }
  setInterval(refreshDay, 60000);

  /* ---------- 언어 ---------- */
  function applyLang() {
    document.documentElement.lang = S.app.lang === 'zh' ? 'zh-CN' : S.app.lang;
    live.forEach(w => { applyLook(w); setView(w, w.el.dataset.view); });
    if (!APP) demoChrome();
    syncMain();
  }

  /* ---------- 데스크톱 앱 연결 ---------- */
  // 투명 창 전체가 클릭을 통과시키다가, 위젯이나 설정 시트 위에서만 클릭을 받는다
  const hover = {
    over: false, held: false, last: null, x: -1, y: -1,
    send() {
      const on = this.held || sheetBg.classList.contains('open') || this.over;
      if (on !== this.last && APP) { this.last = on; BRIDGE.setInteractive(on); }
    },
    lock(on) { this.held = on; this.send(); },
    check() {
      const el = this.x < 0 ? null : document.elementFromPoint(this.x, this.y);
      this.over = !!(el && el.closest('.widget:not(.leaving)'));
      this.send();
    }
  };
  addEventListener('mousemove', e => { hover.x = e.clientX; hover.y = e.clientY; hover.over = !!e.target.closest('.widget:not(.leaving)'); hover.send(); });
  addEventListener('mouseleave', () => { hover.over = false; hover.send(); });

  function syncMain() {
    if (!APP) return;
    const a = S.app;
    BRIDGE.settings({ lang: a.lang, display: a.display, autostart: a.autostart, tray: L().tray });
  }

  // 매일 한 번 기록 전체를 파일로 남긴다
  function backupNow(force) {
    if (!APP || !S.app.backup) return;
    const day = ymd(T);
    let last = null;
    try { last = localStorage.getItem(KEY + ':backup'); } catch (e) { }
    if (!force && last === day) return;
    save();
    BRIDGE.backup(JSON.stringify(S, null, 2), day);
    try { localStorage.setItem(KEY + ':backup', day); } catch (e) { }
  }

  let wallUrl = null;
  async function setWallpaper(wp) {
    if (!wp) return;
    const bs = document.body.style;
    bs.setProperty('--sw', wp.sw + 'px'); bs.setProperty('--sh', wp.sh + 'px');
    bs.setProperty('--ox', wp.ox + 'px'); bs.setProperty('--oy', wp.oy + 'px');
    if (wallUrl) { URL.revokeObjectURL(wallUrl); wallUrl = null; }
    bs.setProperty('--wall-bg', wp.bg || '#000');
    if (wp.data) {
      try {
        wallUrl = URL.createObjectURL(await (await fetch(wp.data)).blob());
        const img = new Image();
        img.src = wallUrl;
        await img.decode();
        // Windows 맞춤 방식을 CSS 배경으로 옮긴다. 가운데와 바둑판은 그림의 실제 픽셀 크기로 그린다.
        const r = devicePixelRatio || 1, nat = `${img.naturalWidth / r}px ${img.naturalHeight / r}px`;
        const layout = {
          fill: ['cover', 'no-repeat'], span: ['cover', 'no-repeat'], fit: ['contain', 'no-repeat'],
          stretch: ['100% 100%', 'no-repeat'], center: [nat, 'no-repeat'], tile: [nat, 'repeat']
        }[wp.fit] || ['cover', 'no-repeat'];
        bs.setProperty('--wall-size', layout[0]);
        bs.setProperty('--wall-repeat', layout[1]);
        bs.setProperty('--wall-pos', wp.fit === 'tile' ? '0 0' : 'center');
        bs.setProperty('--wall', `url("${wallUrl}")`);
      } catch (e) { wallUrl = null; }
    }
    document.body.classList.toggle('has-wall', !!wallUrl);
  }

  if (APP) {
    BRIDGE.getWallpaper().then(setWallpaper);
    BRIDGE.onWallpaper(setWallpaper);
    BRIDGE.onCommand(cmd => {
      if (cmd === 'add') addWidget();
      if (cmd === 'app') openApp();
    });
  }

  /* ---------- 브라우저 데모 ---------- */
  let label, hint, dock;
  function demoChrome() {
    const t = L();
    if (!label) {
      document.body.insertAdjacentHTML('afterbegin', '<div class="wall"><i></i><i></i><i></i><i></i></div>');
      label = document.createElement('div'); label.className = 'design-label';
      hint = document.createElement('div'); hint.className = 'hint';
      dock = document.createElement('nav'); dock.className = 'dock';
      document.body.append(label, hint, dock);
      dock.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.classList.contains('add')) addWidget();
        if (b.classList.contains('app')) openApp();
        if (b.classList.contains('reset')) { try { localStorage.removeItem(KEY); } catch (er) { } location.reload(); }
      });
    }
    label.innerHTML = `<b>minibit</b><span>${t.demoDesc}</span>`;
    hint.textContent = t.hint;
    dock.innerHTML = `<button class="add">${t.dockAdd}</button><button class="app">${t.dockApp}</button><span class="sep"></span><button class="reset" title="${t.dockResetTip}">${t.dockReset}</button>`;
  }

  document.documentElement.lang = S.app.lang === 'zh' ? 'zh-CN' : S.app.lang;
  if (!APP) demoChrome();
  S.widgets.forEach((d, i) => mount(d, { intro: i }));
  if (APP) {
    // 화면 크기가 바뀌어 밖으로 나간 위젯을 안으로 들인다
    live.forEach(w => {
      const d = w.d;
      d.x = Math.max(0, Math.min(innerWidth - Math.min(d.w, innerWidth), d.x));
      d.y = Math.max(0, Math.min(innerHeight - Math.min(d.h, innerHeight), d.y));
      place(w);
    });
    if (!live.size) addWidget();
    save(); syncMain(); backupNow();
  }
  window.__minibit = { openApp, addWidget, setView: (i, v) => setView([...live.values()][i], v), live };
})();
