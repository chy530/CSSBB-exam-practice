/* CSSBB practice exam simulator: screens, modes, and exam behavior. */
(function () {
  'use strict';
  const CFG = window.CSSBB_CONFIG;
  const D = window.CSSBBData;
  const esc = D.esc;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const app = document.getElementById('app');

  const KEY_SESSION = 'cssbb.session.v1';
  const KEY_HISTORY = 'cssbb.history.v1';
  const KEY_PREFS = 'cssbb.prefs.v1';
  const KEY_HOME = 'cssbb.home.v1';
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  let DATA = null;      // { banks, byUid }
  let S = null;         // current session
  let timerId = null;
  let calc = null;

  /* ---------- helpers ---------- */
  const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const pad = n => String(n).padStart(2, '0');
  const fmtTime = sec => { sec = Math.max(0, Math.round(sec)); return pad(Math.floor(sec / 3600)) + ':' + pad(Math.floor(sec % 3600 / 60)) + ':' + pad(sec % 60); };
  const fmtDuration = sec => { sec = Math.round(sec); if (sec < 60) return sec + ' s'; const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return (h ? h + ' h ' : '') + m + ' min'; };
  const defaultMinutes = n => Math.max(1, Math.round(n * CFG.exam.realMinutes / CFG.exam.realQuestions));
  const bank = id => DATA.banks.find(b => b.id === id);
  const qAt = i => DATA.byUid[S.qs[i]];
  const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : 0;
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  function allSections() {
    const m = {};
    DATA.banks.forEach(b => b.questions.forEach(q => { m[q.section.roman] = q.section; }));
    return Object.values(m).sort((a, b) => a.num - b.num);
  }

  const ICON = {
    calc: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h1M12 11h0M15.5 11h.5M8 14.5h1M12 14.5h0M15.5 14.5h.5M8 18h1M12 18h0M15.5 18h.5"/></svg>',
    hi: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h7M14.5 4.5l5 5L11 18H6v-5z"/></svg>',
    strike: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M16 6.5C15 5 13.5 4.5 12 4.5 9.5 4.5 8 6 8 7.7c0 1.4.8 2.3 2.4 2.9M8 17.5c1 1.5 2.5 2 4 2 2.5 0 4-1.4 4-3.2 0-.7-.2-1.3-.6-1.8"/></svg>',
    eraser: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 20H8.5l-4.2-4.2a1.5 1.5 0 0 1 0-2.1L13.6 4.4a1.5 1.5 0 0 1 2.1 0l4.2 4.2a1.5 1.5 0 0 1 0 2.1L11 19.5M9.5 9.5l5 5"/></svg>',
    flag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
    grid: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/></svg>',
    gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>'
  };

  /* ---------- preferences ---------- */
  function applyPrefs() {
    const p = LS.get(KEY_PREFS, { scheme: 'standard', size: 'm' });
    document.documentElement.dataset.scheme = p.scheme;
    document.documentElement.dataset.size = p.size;
    return p;
  }

  /* ---------- toast + dialogs ---------- */
  function toast(msg, ms = 3200) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms);
  }

  function dialog({ title, body, ok = 'OK', cancel = 'Cancel', danger = false }) {
    return new Promise(resolve => {
      const wrap = document.createElement('div');
      wrap.className = 'modal-wrap';
      wrap.innerHTML = '<div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="mdT"><h2 id="mdT">' + esc(title) + '</h2><div class="modal-body">' + body + '</div><div class="modal-actions">' +
        (cancel ? '<button type="button" class="btn" data-r="0">' + esc(cancel) + '</button>' : '') +
        '<button type="button" class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" data-r="1">' + esc(ok) + '</button></div></div>';
      document.body.appendChild(wrap);
      const done = v => { wrap.remove(); document.removeEventListener('keydown', key, true); resolve(v); };
      const key = e => { if (e.key === 'Escape' && cancel) { e.stopPropagation(); done(false); } };
      document.addEventListener('keydown', key, true);
      wrap.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) done(b.dataset.r === '1'); });
      $('[data-r="1"]', wrap).focus();
    });
  }

  function lightbox(src, alt) {
    const w = document.createElement('div');
    w.className = 'lightbox';
    w.innerHTML = '<img src="' + esc(src) + '" alt="' + esc(alt || '') + '"><p>Click anywhere or press Esc to close</p>';
    const close = () => { w.remove(); document.removeEventListener('keydown', k, true); };
    const k = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    w.addEventListener('click', close);
    document.addEventListener('keydown', k, true);
    document.body.appendChild(w);
  }
  document.addEventListener('click', e => {
    const img = e.target.closest('img[data-zoom]');
    if (img) { e.preventDefault(); lightbox(img.src, img.alt); }
  });

  document.addEventListener('calc-toggle', e => { const b = $('#tCalc'); if (b) b.classList.toggle('on', e.detail); });

  /* ---------- loading ---------- */
  function renderLoading(msg) {
    app.innerHTML = '<div class="loading"><div class="spinner" aria-hidden="true"></div><p>' + esc(msg) + '</p></div>';
  }
  function renderError(err) {
    const fileProto = location.protocol === 'file:';
    app.innerHTML = '<div class="page"><div class="card error-card"><h1>The question bank didn\u2019t load</h1>' +
      '<p>' + esc(err.message || String(err)) + '</p>' +
      (fileProto ? '<p>You opened this page straight from your computer, and browsers block it from reading the workbook that way. Open it from GitHub Pages instead, or run a simple local web server in this folder.</p>' : '') +
      '<p>Check that <code>' + esc(CFG.workbook) + '</code> exists in the repository and that its worksheets have a header row with the columns listed in <code>js/config.js</code>.</p>' +
      '<button class="btn btn-primary" onclick="location.reload()">Try again</button></div></div>';
  }

  /* ---------- question selection ---------- */
  // A "unit" is a single question or a set of linked questions that must stay together.
  function makeUnits(questions) {
    const groups = {}, units = [];
    questions.forEach(q => {
      if (!q.answer) return;
      if (q.group) { (groups[q.group] = groups[q.group] || []).push(q); }
      else units.push([q]);
    });
    Object.values(groups).forEach(g => units.push(g.sort((a, b) => a.number - b.number)));
    return units;
  }

  function sampleRandom(pool, n) {
    const picked = []; let total = 0;
    for (const u of shuffle(makeUnits(pool))) {
      if (total + u.length <= n) { picked.push(u); total += u.length; }
      if (total >= n) break;
    }
    return picked;
  }

  function sectionWeights() {
    if (CFG.exam.sectionWeights) return CFG.exam.sectionWeights;
    const b = bank('B'); const w = {};
    (b ? b.questions : []).forEach(q => { w[q.section.roman] = (w[q.section.roman] || 0) + 1; });
    return w;
  }

  function sampleWeighted(pool, n, order) {
    const units = makeUnits(pool);
    const bySec = {};
    units.forEach(u => { const r = u[0].section.roman; (bySec[r] = bySec[r] || []).push(u); });
    const w = sectionWeights();
    const secs = Object.keys(bySec).filter(r => w[r]);
    const wsum = secs.reduce((s, r) => s + w[r], 0) || 1;
    // Largest-remainder allocation of n across sections.
    const raw = secs.map(r => ({ r, exact: n * w[r] / wsum }));
    raw.forEach(x => { x.n = Math.floor(x.exact); });
    let left = n - raw.reduce((s, x) => s + x.n, 0);
    raw.slice().sort((a, b) => (b.exact - b.n) - (a.exact - a.n)).forEach(x => { if (left > 0) { x.n++; left--; } });
    const picked = [], leftovers = []; let total = 0;
    raw.forEach(({ r, n: target }) => {
      let c = 0;
      shuffle(bySec[r]).forEach(u => {
        if (c < target && c + u.length <= target + (u.length > 1 ? 1 : 0) && total + u.length <= n) { picked.push(u); c += u.length; total += u.length; }
        else leftovers.push(u);
      });
    });
    Object.keys(bySec).filter(r => !w[r]).forEach(r => leftovers.push(...bySec[r]));
    for (const u of shuffle(leftovers)) { if (total >= n) break; if (total + u.length <= n) { picked.push(u); total += u.length; } }
    if (order === 'grouped') {
      return shuffle(picked).sort((a, b) => a[0].section.num - b[0].section.num);
    }
    return shuffle(picked);
  }

  /* ---------- sessions ---------- */
  function newSession(opts) {
    const s = Object.assign({
      v: 1, id: Date.now().toString(36), cur: 0,
      answers: {}, flags: {}, struck: {}, marks: {}, revealed: {}, locked: {}, visited: {},
      timer: null, elapsed: 0, hideTime: false, warned: false,
      unscored: [], navFilter: null, phase: 'exam', reviewing: false, result: null,
      startedAt: Date.now()
    }, opts);
    s.renum = {};
    if (s.mode !== 'practice') {
      s.qs.forEach((uid, i) => {
        const q = DATA.byUid[uid];
        if (!q || !q.group) return;
        const map = {};
        s.qs.forEach((u2, j) => { const m = DATA.byUid[u2]; if (m && m.group === q.group) map[m.number] = j + 1; });
        s.renum[i] = map;
      });
    }
    return s;
  }

  function save() { if (S) LS.set(KEY_SESSION, S); }

  function loadSaved() {
    const s = LS.get(KEY_SESSION, null);
    if (!s || s.v !== 1 || !Array.isArray(s.qs)) return null;
    if (s.qs.some(u => !DATA.byUid[u])) return null; // workbook changed
    return s;
  }

  async function replaceSessionOk() {
    const old = loadSaved();
    if (!old || old.phase === 'done' || old.mode === 'practice') return true;
    return dialog({
      title: 'Discard your unfinished ' + (old.mode === 'test' ? 'practice test' : 'quiz') + '?',
      body: '<p>Only one session can be saved at a time. Starting now replaces the one in progress.</p>',
      ok: 'Discard and start', danger: true
    });
  }

  /* ---------- home ---------- */
  function bankCard(b, type, name, checked) {
    const counts = {};
    b.questions.forEach(q => { counts[q.section.roman] = (counts[q.section.roman] || { s: q.section, n: 0 }); counts[q.section.roman].n++; });
    const rows = Object.values(counts).sort((a, c) => a.s.num - c.s.num)
      .map(c => '<tr><td>' + esc(c.s.roman) + '</td><td>' + esc(c.s.title) + '</td><td class="num">' + c.n + '</td></tr>').join('');
    const imgs = b.questions.filter(q => /\[Image\s+\d+\]/i.test([q.text, q.solution].concat(q.options).join(' '))).length;
    const noKey = b.questions.filter(q => !q.answer).length;
    return '<label class="bank-card">' +
      '<input type="' + type + '" name="' + name + '" value="' + b.id + '"' + (checked ? ' checked' : '') + '>' +
      '<span class="bank-body"><span class="bank-head"><span class="bank-name">' + esc(b.name) + '</span><span class="bank-count">' + plural(b.questions.length, 'question') + '</span></span>' +
      '<span class="bank-origin">' + esc(b.origin) + '</span>' +
      '<span class="bank-desc">' + esc(b.description) + '</span>' +
      '<details class="bank-detail"><summary>By section' + (imgs ? ', ' + imgs + ' with pictures' : '') + '</summary><table class="mini"><tbody>' + rows + '</tbody></table>' +
      (noKey ? '<p class="fine">' + plural(noKey, 'question') + ' without an answer key in the source ' + (noKey === 1 ? 'is' : 'are') + ' left out of quizzes and tests.</p>' : '') +
      '</details></span></label>';
  }

  function renderHome() {
    stopTimer();
    if (calc) { calc.el.remove(); calc = null; }
    document.body.classList.remove('in-exam');
    const H = LS.get(KEY_HOME, { mode: 'practice' });
    const saved = loadSaved();
    const history = LS.get(KEY_HISTORY, []);
    const secs = allSections();

    let resume = '';
    if (saved && saved.phase !== 'done') {
      const label = { practice: 'practice session', quiz: 'quiz', test: 'practice test' }[saved.mode];
      const answered = Object.keys(saved.answers).length;
      resume = '<section class="resume"><div><strong>Pick up where you left off.</strong> Your ' + label + ' (' + esc(saved.label) + ') is on question ' + (saved.cur + 1) + ' of ' + saved.qs.length +
        (saved.mode !== 'practice' ? ', ' + answered + ' answered' : '') +
        (saved.timer ? ', ' + fmtTime(saved.timer.remaining) + ' left on the clock' : '') + '.</div>' +
        '<div class="resume-actions"><button class="btn" id="discard">Discard</button><button class="btn btn-primary" id="resume">Resume</button></div></section>';
    } else if (saved && saved.phase === 'done') {
      resume = '<section class="resume"><div>Your last ' + (saved.mode === 'test' ? 'practice test' : 'quiz') + ' result is still available to review.</div><div class="resume-actions"><button class="btn btn-primary" id="lastResults">View results</button></div></section>';
    }

    const secOptions = '<option value="">All sections</option>' + secs.map(s => '<option value="' + s.roman + '">Section ' + s.roman + ': ' + esc(s.title) + '</option>').join('');
    const secChips = secs.map(s => '<label class="chip"><input type="checkbox" name="qSec" value="' + s.roman + '" checked><span>' + s.roman + ' ' + esc(s.title) + '</span></label>').join('');
    const B = bank('B');

    app.innerHTML =
      '<header class="site-head"><div class="site-inner"><h1>CSSBB practice exam</h1><p>Practice for the ASQ Certified Six Sigma Black Belt computer-based exam, in an interface modeled on the Prometric test screen.</p></div></header>' +
      '<div class="page">' + resume +
      '<section class="modes" role="radiogroup" aria-label="Mode">' +
        modeTile('practice', 'Practice', 'Browse every question in a bank in order. No timer or score; reveal any answer and solution whenever you like.', H.mode) +
        modeTile('quiz', 'Quiz', 'A random set of questions, scored as you go. Each answer and solution appears after you submit that question.', H.mode) +
        modeTile('test', 'Practice test', 'A full exam under exam conditions: timer, flagging, review screen. Answers and solutions only appear after you end the exam.', H.mode) +
      '</section>' +

      '<section class="setup" data-for="practice"><h2>Set up practice</h2>' +
        '<fieldset><legend>Question bank</legend><div class="banks">' + DATA.banks.map((b, i) => bankCard(b, 'radio', 'pBank', i === 0)).join('') + '</div></fieldset>' +
        '<div class="row"><label class="field"><span>Section</span><select id="pSec">' + secOptions + '</select></label></div>' +
        '<div class="actions"><button class="btn btn-primary btn-lg" id="startPractice">Start practice</button></div>' +
      '</section>' +

      '<section class="setup" data-for="quiz"><h2>Set up a quiz</h2>' +
        '<fieldset><legend>Question banks</legend><div class="banks">' + DATA.banks.map((b, i) => bankCard(b, 'checkbox', 'qBank', i === 0)).join('') + '</div></fieldset>' +
        '<fieldset><legend>Sections <button type="button" class="linkbtn" id="qSecAll">Select all</button> <button type="button" class="linkbtn" id="qSecNone">Clear</button></legend><div class="chips">' + secChips + '</div></fieldset>' +
        '<div class="row">' +
          '<label class="field"><span>Number of questions</span><input type="number" id="qN" min="1" value="20"></label>' +
          '<label class="field check"><input type="checkbox" id="qTimed"><span>Use a timer</span></label>' +
          '<label class="field"><span>Time limit (minutes)</span><input type="number" id="qMin" min="1" value="' + defaultMinutes(20) + '" disabled></label>' +
        '</div><p class="fine" id="qAvail"></p>' +
        '<div class="actions"><button class="btn btn-primary btn-lg" id="startQuiz">Start quiz</button></div>' +
      '</section>' +

      '<section class="setup" data-for="test"><h2>Set up a practice test</h2>' +
        '<fieldset><legend>Questions</legend>' +
          '<label class="source"><input type="radio" name="tSrc" value="B" checked><span><strong>Study guide sample exam</strong> ' +
            (B ? plural(B.questions.length, 'question') + ' from ' + esc(B.name.split(':')[0]) + ', in the guide\u2019s original order and numbering.' : '') + '</span></label>' +
          '<label class="source"><input type="radio" name="tSrc" value="gen"><span><strong>Build a new exam</strong> Random questions from Part A and/or Part C, with the section mix of the study guide\u2019s exam, numbered like a real exam.</span></label>' +
          '<div class="gen-opts" id="genOpts"><div class="banks">' + DATA.banks.filter(b => b.id !== 'B').map(b => bankCard(b, 'checkbox', 'tBank', true)).join('') + '</div>' +
            '<div class="row">' +
              '<label class="field"><span>Number of questions</span><input type="number" id="tN" min="10" value="' + CFG.exam.realQuestions + '"></label>' +
              '<label class="field"><span>Question order</span><select id="tOrder"><option value="mixed">Mixed sections, like the study guide exam</option><option value="grouped">Grouped by section</option></select></label>' +
            '</div>' +
            '<label class="field check"><input type="checkbox" id="tUnscored" checked><span>Make <b id="tUnscoredN">' + CFG.exam.realUnscored + '</b> questions unscored, like the pretest items on the real exam (you won\u2019t know which until the results)</span></label>' +
          '</div>' +
        '</fieldset>' +
        '<div class="row"><label class="field"><span>Time limit (minutes)</span><input type="number" id="tMin" min="1" value="' + defaultMinutes(B ? B.questions.length : 150) + '"></label></div>' +
        '<p class="fine" id="tInfo"></p>' +
        '<div class="actions"><button class="btn btn-primary btn-lg" id="startTest">Start practice test</button></div>' +
      '</section>' +

      (history.length ? '<section class="history"><h2>Recent results</h2><table class="hist"><thead><tr><th>Date</th><th>Type</th><th>Questions</th><th class="num">Score</th><th class="num">Time</th></tr></thead><tbody>' +
        history.slice(0, 10).map(h => '<tr><td>' + new Date(h.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) + '</td><td>' + esc(h.type) + '</td><td>' + esc(h.label) + '</td><td class="num">' + h.correct + '/' + h.total + ' (' + h.pct + '%)</td><td class="num">' + fmtDuration(h.time) + '</td></tr>').join('') +
        '</tbody></table><button class="linkbtn" id="clearHist">Clear history</button></section>' : '') +

      '<footer class="site-foot"><p>Questions are read from <code>' + esc(CFG.workbook) + '</code> (' +
        DATA.banks.map(b => esc(b.sheetFound || b.sheet) + ': ' + b.questions.length).join(', ') + ') and pictures from <code>' + esc(CFG.imageFolder) + '</code>. ' +
        'Edit the workbook to change questions. Not affiliated with or endorsed by ASQ or Prometric.</p></footer>' +
      '</div>';

    // Mode switching
    const setMode = m => {
      $$('.mode-tile').forEach(t => t.setAttribute('aria-checked', String(t.dataset.mode === m)));
      $$('.setup').forEach(s => { s.hidden = s.dataset.for !== m; });
      LS.set(KEY_HOME, Object.assign(H, { mode: m }));
    };
    $$('.mode-tile').forEach(t => t.addEventListener('click', () => setMode(t.dataset.mode)));
    setMode(H.mode || 'practice');

    // Resume
    $('#resume') && $('#resume').addEventListener('click', () => { S = saved; enterSession(); });
    $('#discard') && $('#discard').addEventListener('click', async () => {
      if (saved.mode === 'practice' || await dialog({ title: 'Discard this session?', body: '<p>Your answers and remaining time will be lost.</p>', ok: 'Discard', danger: true })) {
        LS.del(KEY_SESSION); renderHome();
      }
    });
    $('#lastResults') && $('#lastResults').addEventListener('click', () => { S = saved; renderResults(); });
    $('#clearHist') && $('#clearHist').addEventListener('click', async () => {
      if (await dialog({ title: 'Clear your results history?', body: '<p>This removes the list of recent scores from this browser.</p>', ok: 'Clear', danger: true })) { LS.del(KEY_HISTORY); renderHome(); }
    });

    // Practice
    $('#startPractice').addEventListener('click', async () => {
      const id = ($('input[name="pBank"]:checked') || {}).value;
      const sec = $('#pSec').value;
      const qs = bank(id).questions.filter(q => !sec || q.section.roman === sec);
      if (!qs.length) { toast('That bank has no questions in this section.'); return; }
      if (!await replaceSessionOk()) return;
      S = newSession({
        mode: 'practice', label: bank(id).name.split(':')[0] + (sec ? ', Section ' + sec : ''),
        title: 'Practice: ' + bank(id).name, qs: qs.map(q => q.uid)
      });
      enterSession();
    });

    // Quiz
    const quizPool = () => {
      const banks = $$('input[name="qBank"]:checked').map(i => i.value);
      const secsOn = $$('input[name="qSec"]:checked').map(i => i.value);
      return DATA.banks.filter(b => banks.includes(b.id)).flatMap(b => b.questions)
        .filter(q => q.answer && secsOn.includes(q.section.roman));
    };
    let qMinTouched = false;
    const updQuiz = () => {
      const avail = quizPool().length;
      const n = parseInt($('#qN').value, 10) || 0;
      $('#qAvail').textContent = avail ? avail + ' questions match these choices.' : 'Choose at least one bank and one section.';
      if (!qMinTouched && n > 0) $('#qMin').value = defaultMinutes(n);
      $('#qMin').disabled = !$('#qTimed').checked;
    };
    $$('input[name="qBank"], input[name="qSec"], #qN, #qTimed').forEach(el => el.addEventListener('input', updQuiz));
    $('#qMin').addEventListener('input', () => { qMinTouched = true; });
    $('#qSecAll').addEventListener('click', () => { $$('input[name="qSec"]').forEach(c => { c.checked = true; }); updQuiz(); });
    $('#qSecNone').addEventListener('click', () => { $$('input[name="qSec"]').forEach(c => { c.checked = false; }); updQuiz(); });
    updQuiz();
    $('#startQuiz').addEventListener('click', async () => {
      const pool = quizPool();
      const n = parseInt($('#qN').value, 10);
      if (!pool.length) { toast('Choose at least one bank and one section.'); return; }
      if (!(n > 0)) { toast('Enter how many questions you want.'); $('#qN').focus(); return; }
      const timed = $('#qTimed').checked;
      const mins = parseInt($('#qMin').value, 10);
      if (timed && !(mins > 0)) { toast('Enter a time limit in minutes.'); $('#qMin').focus(); return; }
      if (!await replaceSessionOk()) return;
      const units = sampleRandom(pool, Math.min(n, pool.length));
      const banksUsed = $$('input[name="qBank"]:checked').map(i => 'Part ' + i.value).join(' + ');
      const qs = units.flat().map(q => q.uid);
      if (qs.length < n) toast('Only ' + qs.length + ' questions were available for these choices.');
      S = newSession({
        mode: 'quiz', label: qs.length + ' from ' + banksUsed, title: 'Quiz: ' + banksUsed, qs,
        timer: timed ? { limit: mins * 60, remaining: mins * 60 } : null
      });
      enterSession();
    });

    // Test
    let tMinTouched = false;
    const updTest = () => {
      const gen = $('input[name="tSrc"]:checked').value === 'gen';
      $('#genOpts').hidden = !gen;
      const n = gen ? (parseInt($('#tN').value, 10) || 0) : (B ? B.questions.filter(q => q.answer).length : 0);
      const un = gen && $('#tUnscored').checked ? Math.round(n * CFG.exam.realUnscored / CFG.exam.realQuestions) : 0;
      $('#tUnscoredN').textContent = gen ? Math.round(n * CFG.exam.realUnscored / CFG.exam.realQuestions) : 0;
      if (!tMinTouched && n > 0) $('#tMin').value = defaultMinutes(n);
      const poolN = DATA.banks.filter(b => $$('input[name="tBank"]:checked').map(i => i.value).includes(b.id)).flatMap(b => b.questions).filter(q => q.answer).length;
      $('#tInfo').textContent = gen
        ? (poolN ? n + ' questions (' + (n - un) + ' scored) drawn from ' + poolN + ' available. The default time keeps the real exam\u2019s pace of ' + CFG.exam.realMinutes + ' minutes for ' + CFG.exam.realQuestions + ' questions.' : 'Choose Part A, Part C, or both.')
        : n + ' questions, all scored. The default time keeps the real exam\u2019s pace of ' + CFG.exam.realMinutes + ' minutes for ' + CFG.exam.realQuestions + ' questions.';
    };
    $$('input[name="tSrc"], input[name="tBank"], #tN, #tUnscored').forEach(el => el.addEventListener('input', updTest));
    $('#tMin').addEventListener('input', () => { tMinTouched = true; });
    updTest();
    $('#startTest').addEventListener('click', async () => {
      const gen = $('input[name="tSrc"]:checked').value === 'gen';
      const mins = parseInt($('#tMin').value, 10);
      if (!(mins > 0)) { toast('Enter a time limit in minutes.'); $('#tMin').focus(); return; }
      let qs, label, unscored = [];
      if (!gen) {
        if (!B) { toast('Part B wasn\u2019t found in the workbook.'); return; }
        qs = B.questions.filter(q => q.answer).sort((a, b) => a.number - b.number).map(q => q.uid);
        label = 'Study guide sample exam';
      } else {
        const banks = $$('input[name="tBank"]:checked').map(i => i.value);
        const pool = DATA.banks.filter(b => banks.includes(b.id)).flatMap(b => b.questions);
        const n = parseInt($('#tN').value, 10);
        if (!banks.length) { toast('Choose Part A, Part C, or both.'); return; }
        if (!(n > 0)) { toast('Enter how many questions you want.'); $('#tN').focus(); return; }
        const units = sampleWeighted(pool, n, $('#tOrder').value);
        qs = units.flat().map(q => q.uid);
        if ($('#tUnscored').checked) {
          const k = Math.round(qs.length * CFG.exam.realUnscored / CFG.exam.realQuestions);
          unscored = shuffle(qs.map((_, i) => i)).slice(0, k).sort((a, b) => a - b);
        }
        label = qs.length + '-question exam from ' + banks.map(b => 'Part ' + b).join(' + ');
      }
      if (!await replaceSessionOk()) return;
      S = newSession({
        mode: 'test', label, title: CFG.exam.title, qs, unscored, phase: 'intro',
        timer: { limit: mins * 60, remaining: mins * 60 }
      });
      enterSession();
    });
  }

  function modeTile(id, name, desc, cur) {
    return '<button type="button" class="mode-tile" role="radio" data-mode="' + id + '" aria-checked="' + (cur === id) + '"><span class="mode-name">' + name + '</span><span class="mode-desc">' + desc + '</span></button>';
  }

  /* ---------- exam shell ---------- */
  function enterSession() {
    save();
    if (S.phase === 'done' && !S.reviewing) { renderResults(); return; }
    renderShell();
  }

  function renderShell() {
    document.body.classList.add('in-exam');
    const m = S.mode, review = S.phase === 'done';
    app.innerHTML =
      '<div class="exam" data-mode="' + m + '"' + (review ? ' data-review="1"' : '') + '>' +
      '<header class="x-head">' +
        '<div class="x-title"><div class="x-name">' + esc(S.title) + '</div><div class="x-count" id="xCount"></div></div>' +
        '<button type="button" class="x-clock" id="xClock" title="Show or hide the time"></button>' +
      '</header>' +
      '<div class="x-progress" aria-hidden="true"><div class="x-bar" id="xBar"></div></div>' +
      '<div class="x-tools" id="xTools">' +
        '<button type="button" class="tool" id="tCalc">' + ICON.calc + '<span>Calculator</span></button>' +
        '<button type="button" class="tool" id="tHi" title="Select text in the question, then choose Highlight">' + ICON.hi + '<span>Highlight</span></button>' +
        '<button type="button" class="tool" id="tStrike" title="Select text, then choose Strikethrough. Right-click an answer to strike it out.">' + ICON.strike + '<span>Strikethrough</span></button>' +
        '<button type="button" class="tool" id="tClear" title="Remove highlights and strikethroughs on this question">' + ICON.eraser + '<span>Clear marks</span></button>' +
        '<span class="sp"></span><span class="x-filter" id="xFilter"></span>' +
        '<label class="flag-toggle" id="flagWrap"><input type="checkbox" id="tFlag">' + ICON.flag + '<span>Flag for review</span></label>' +
      '</div>' +
      '<div class="x-body">' +
        '<nav class="x-nav" id="xNav" aria-label="Questions"></nav>' +
        '<main class="x-main" id="xMain" tabindex="-1"></main>' +
        '<section class="x-review" id="xReview" hidden></section>' +
      '</div>' +
      '<footer class="x-foot">' +
        '<button type="button" class="fbtn" id="fGrid" title="Section review">' + ICON.grid + '<span>Section review</span></button>' +
        '<button type="button" class="fbtn icon" id="fPrefs" title="Preferences" aria-label="Preferences">' + ICON.gear + '</button>' +
        '<span class="sp"></span>' +
        '<button type="button" class="fbtn" id="fAction"></button>' +
        '<button type="button" class="fbtn" id="fBack">' + ICON.left + '<span>Back</span></button>' +
        '<button type="button" class="fbtn" id="fNext"><span>Next</span>' + ICON.right + '</button>' +
        '<button type="button" class="fbtn" id="fEnd"></button>' +
      '</footer>' +
      '<div class="prefs" id="prefs" hidden></div>' +
      '</div>';

    calc = window.Calculator.create(document.body);
    calc.el.style.top = '120px'; calc.el.style.right = '24px';
    $('#tCalc').addEventListener('click', () => calc.toggle());
    $('#tHi').addEventListener('mousedown', e => e.preventDefault());
    $('#tStrike').addEventListener('mousedown', e => e.preventDefault());
    $('#tHi').addEventListener('click', () => markSelection('mk-hi', 'Highlight'));
    $('#tStrike').addEventListener('click', () => markSelection('mk-st', 'Strikethrough'));
    $('#tClear').addEventListener('click', () => { delete S.marks[S.cur]; showQuestion(S.cur); });
    $('#tFlag').addEventListener('change', e => { if (e.target.checked) S.flags[S.cur] = true; else delete S.flags[S.cur]; updateChrome(); save(); });
    $('#xClock').addEventListener('click', () => { S.hideTime = !S.hideTime; updateClock(); save(); });
    $('#fBack').addEventListener('click', () => go(-1));
    $('#fNext').addEventListener('click', () => go(1));
    $('#fGrid').addEventListener('click', () => toggleReview());
    $('#fPrefs').addEventListener('click', togglePrefs);
    $('#fAction').addEventListener('click', primaryAction);
    $('#fEnd').addEventListener('click', endAction);
    $('#xNav').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { S.navFilter = null; showQuestion(+b.dataset.i); } });

    buildNav();
    if (S.phase === 'intro') renderIntro();
    else { showQuestion(S.cur); startTimer(); }
    updateClock();
  }

  function renderIntro() {
    const n = S.qs.length, scored = n - S.unscored.length;
    $('#xMain').innerHTML = '<div class="intro"><h2>Exam overview</h2>' +
      '<p>' + esc(S.label) + '.</p>' +
      '<ul>' +
        '<li>' + n + ' multiple-choice questions' + (S.unscored.length ? ', of which ' + scored + ' are scored. ' + S.unscored.length + ' unscored questions are mixed in at random, as on the real exam.' : ', all scored.') + '</li>' +
        '<li>Time limit: ' + fmtDuration(S.timer.limit) + '. The clock starts when you choose Start exam and doesn\u2019t stop until you end the exam or time runs out. There are no planned breaks.</li>' +
        '<li>Each question has one correct answer. Unanswered questions are marked wrong, so answer every question.</li>' +
        '<li>Use Back, Next, or the numbered buttons on the left to move between questions. Check Flag for review to mark a question to return to.</li>' +
        '<li>Section review shows which questions are answered, unanswered, or flagged, and is where you end the exam.</li>' +
        '<li>The calculator, highlight, and strikethrough tools are in the toolbar. Right-click an answer choice to strike it out.</li>' +
        '<li>The real exam is open-book, so keep your bound references and scratch paper handy.</li>' +
        '<li>Correct answers and solutions are shown only after you end the exam.</li>' +
      '</ul></div>';
    updateChrome();
  }

  function startExamFromIntro() {
    S.phase = 'exam'; S.startedAt = Date.now(); S.cur = 0;
    showQuestion(0); startTimer(); save();
  }

  /* ---------- question display ---------- */
  const isShown = i => S.phase === 'done' || (S.mode === 'practice' && S.revealed[i]) || (S.mode === 'quiz' && S.locked[i]);
  const isLocked = i => S.phase === 'done' || (S.mode === 'quiz' && S.locked[i]);

  function showQuestion(i) {
    i = Math.max(0, Math.min(S.qs.length - 1, i));
    S.cur = i; S.visited[i] = true;
    hideReview();
    const q = qAt(i);
    const shown = isShown(i), locked = isLocked(i);
    const marks = S.marks[i];
    const struck = S.struck[i] || [];
    const sel = S.answers[i];
    const meta = (S.mode !== 'test' || S.phase === 'done')
      ? '<div class="q-meta">' + esc(bank(q.bank).name.split(':')[0]) + ', Section ' + esc(q.section.roman) + ' ' + esc(q.section.title) + ', question ' + q.number +
        (S.phase === 'done' && S.unscored.includes(i) ? ' <span class="tag">Unscored</span>' : '') + '</div>'
      : '';
    const opts = q.options.map((t, k) => {
      const L = D.LETTERS[k];
      const cls = ['opt'];
      if (sel === L) cls.push('sel');
      if (struck.includes(L)) cls.push('struck');
      if (shown && q.answer === L) cls.push('is-correct');
      if (shown && sel === L && q.answer && q.answer !== L) cls.push('is-wrong');
      return '<div class="' + cls.join(' ') + '" role="radio" tabindex="0" aria-checked="' + (sel === L) + '" data-l="' + L + '">' +
        '<span class="opt-radio" aria-hidden="true"></span><span class="opt-letter">' + L.toUpperCase() + '.</span>' +
        '<span class="opt-text">' + (marks && marks.opts && marks.opts[k] !== undefined ? marks.opts[k] : D.optionHtml(t, q, k)) + '</span>' +
        (locked ? '' : '<button type="button" class="opt-x" title="Strike out this choice" aria-label="Strike out choice ' + L.toUpperCase() + '">' + ICON.strike + '</button>') +
        (shown && q.answer === L ? '<span class="opt-key">Correct answer</span>' : '') +
        (shown && sel === L && q.answer && q.answer !== L ? '<span class="opt-key bad">Your answer</span>' : '') +
        '</div>';
    }).join('');

    let feedback = '';
    if (shown) {
      let msg;
      if (!q.answer) msg = '<div class="fb neutral">The source gives no answer key for this question. Use the solution below to judge your answer.</div>';
      else if (!sel) msg = '<div class="fb neutral">' + (S.phase === 'done' ? 'Not answered. ' : '') + 'The correct answer is ' + q.answer.toUpperCase() + '.</div>';
      else if (sel === q.answer) msg = '<div class="fb ok">Correct. The answer is ' + q.answer.toUpperCase() + '.</div>';
      else msg = '<div class="fb bad">Incorrect. You chose ' + sel.toUpperCase() + '; the correct answer is ' + q.answer.toUpperCase() + '.</div>';
      feedback = msg + (q.solution ? '<section class="solution"><h3>Solution</h3>' + D.render(q.solution, q, 'solution') + '</section>' : '');
    }

    $('#xMain').innerHTML = meta +
      '<div class="q-markable"><div class="q-stem">' + (marks && marks.stem !== undefined ? marks.stem : D.render(q.text, q, 'question', S.renum[i])) + '</div>' +
      '<div class="q-opts" role="radiogroup" aria-label="Answer choices">' + opts + '</div></div>' + feedback;
    $('#xMain').scrollTop = 0;

    $$('.opt', $('#xMain')).forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('.opt-x')) { e.stopPropagation(); toggleStrike(el.dataset.l); return; }
        if (e.target.closest('img[data-zoom]')) return;
        const s = window.getSelection();
        if (s && !s.isCollapsed && el.contains(s.anchorNode)) return;
        choose(el.dataset.l);
      });
      el.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); choose(el.dataset.l); } });
      el.addEventListener('contextmenu', e => { if (!isLocked(S.cur)) { e.preventDefault(); toggleStrike(el.dataset.l); } });
    });
    updateChrome();
    save();
  }

  function choose(L) {
    const i = S.cur;
    if (isLocked(i) || S.phase === 'intro') return;
    if ((S.struck[i] || []).includes(L)) { toast('That choice is struck out. Right-click it or use its strike button to restore it.'); return; }
    S.answers[i] = L;
    $$('.opt', $('#xMain')).forEach(el => {
      const on = el.dataset.l === L;
      el.classList.toggle('sel', on); el.setAttribute('aria-checked', String(on));
    });
    if (S.mode === 'practice' && S.revealed[i]) { showQuestion(i); return; }
    updateChrome(); save();
  }

  function toggleStrike(L) {
    const i = S.cur;
    const arr = S.struck[i] = S.struck[i] || [];
    const k = arr.indexOf(L);
    if (k >= 0) arr.splice(k, 1); else { arr.push(L); if (S.answers[i] === L) delete S.answers[i]; }
    saveMarks(); showQuestion(i);
  }

  /* highlight / strikethrough on selected text */
  function markSelection(cls, label) {
    if (S.phase !== 'exam' && S.phase !== 'done') return;
    const sel = window.getSelection();
    const scope = $('.q-markable');
    if (!scope || !sel.rangeCount || sel.isCollapsed) { toast('Select some text in the question or answers first, then choose ' + label + '.'); return; }
    const range = sel.getRangeAt(0);
    if (!scope.contains(range.commonAncestorContainer)) { toast('Select text in the question or answers first.'); return; }
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, {
      acceptNode: n => (range.intersectsNode(n) && n.nodeValue.trim() && !n.parentElement.closest('.opt-x, .opt-letter, .opt-key'))
        ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
    });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    if (!nodes.length) return;
    const allIn = nodes.every(n => n.parentElement.closest('.' + cls));
    if (allIn) {
      nodes.forEach(n => { const m = n.parentElement.closest('.' + cls); if (m && m.parentNode) { while (m.firstChild) m.parentNode.insertBefore(m.firstChild, m); m.remove(); } });
    } else {
      const sc = range.startContainer, so = range.startOffset, ec = range.endContainer, eo = range.endOffset;
      nodes.forEach(n => {
        if (n.parentElement.closest('.' + cls)) return;
        const start = n === sc ? so : 0;
        const end = n === ec ? eo : n.nodeValue.length;
        if (start >= end) return;
        let target = n;
        if (end < target.nodeValue.length) target.splitText(end);
        if (start > 0) target = target.splitText(start);
        const span = document.createElement('span');
        span.className = cls;
        target.parentNode.insertBefore(span, target);
        span.appendChild(target);
      });
    }
    sel.removeAllRanges();
    scope.normalize();
    saveMarks();
  }

  function saveMarks() {
    const stem = $('.q-stem'); if (!stem) return;
    S.marks[S.cur] = { stem: stem.innerHTML, opts: $$('.opt-text').map(e => e.innerHTML) };
    save();
  }

  /* ---------- navigation ---------- */
  function matchesFilter(i) {
    if (S.navFilter === 'incomplete') return !S.answers[i];
    if (S.navFilter === 'flagged') return !!S.flags[i];
    return true;
  }

  function go(dir) {
    if (S.phase === 'intro') return;
    if (S.navFilter) {
      let j = S.cur + dir;
      while (j >= 0 && j < S.qs.length && !matchesFilter(j)) j += dir;
      if (j < 0 || j >= S.qs.length) { S.navFilter = null; toast('No more questions in this review list.'); toggleReview(true); return; }
      showQuestion(j); return;
    }
    const j = S.cur + dir;
    if (j >= S.qs.length) {
      if (S.mode === 'test' && S.phase === 'exam') { toggleReview(true); return; }
      if (S.mode === 'quiz' && S.phase === 'exam') { finishQuiz(); return; }
      toast('This is the last question.'); return;
    }
    if (j < 0) { toast('This is the first question.'); return; }
    showQuestion(j);
  }

  function buildNav() {
    const nav = $('#xNav');
    nav.innerHTML = S.qs.map((_, i) => '<button type="button" class="nb" data-i="' + i + '" aria-label="Question ' + (i + 1) + '"><span>' + (i + 1) + '</span></button>').join('');
  }

  function navState(i) {
    const q = qAt(i);
    if (S.phase === 'done' && q.answer) return S.answers[i] === q.answer ? 'right' : 'wrong';
    if (S.mode === 'quiz' && S.locked[i]) return S.answers[i] === q.answer ? 'right' : 'wrong';
    return S.answers[i] ? 'done' : 'open';
  }

  function updateChrome() {
    const n = S.qs.length, i = S.cur;
    const answered = Object.keys(S.answers).length;
    $('#xCount').textContent = S.phase === 'intro' ? plural(n, 'question') : 'Question ' + (i + 1) + ' of ' + n;
    $('#xBar').style.width = pct(answered, n) + '%';
    $('#xBar').parentElement.title = answered + ' of ' + n + ' answered';
    $$('#xNav .nb').forEach(b => {
      const k = +b.dataset.i;
      b.className = 'nb ' + navState(k) + (k === i && S.phase !== 'intro' ? ' cur' : '') + (S.flags[k] ? ' flagged' : '');
      b.setAttribute('aria-current', k === i ? 'true' : 'false');
    });
    const curBtn = $('#xNav .nb.cur');
    if (curBtn) {
      const nav = $('#xNav'), top = curBtn.offsetTop, h = curBtn.offsetHeight;
      if (top < nav.scrollTop || top + h > nav.scrollTop + nav.clientHeight) nav.scrollTop = top - nav.clientHeight / 2;
    }
    $('#tFlag').checked = !!S.flags[i];
    $('#flagWrap').classList.toggle('on', !!S.flags[i]);
    const intro = S.phase === 'intro';
    $$('#xTools .tool, #flagWrap, #fBack, #fNext, #fGrid').forEach(el => { el.style.visibility = intro ? 'hidden' : ''; });

    const fA = $('#fAction'), fE = $('#fEnd');
    fA.hidden = false; fA.className = 'fbtn';
    if (intro) { fA.textContent = 'Start exam'; fA.classList.add('primary'); }
    else if (S.phase === 'done') { fA.hidden = true; }
    else if (S.mode === 'practice') { fA.textContent = S.revealed[i] ? 'Hide answer' : 'Show answer'; }
    else if (S.mode === 'quiz') {
      fA.textContent = S.locked[i] ? 'Answer submitted' : 'Submit answer';
      fA.disabled = !!S.locked[i];
      if (!S.locked[i]) fA.classList.add('primary');
    } else fA.hidden = true;
    if (S.mode !== 'quiz' || intro) fA.disabled = false;

    fE.hidden = false; fE.className = 'fbtn';
    if (S.phase === 'done') fE.textContent = 'Back to results';
    else if (intro) fE.textContent = 'Exit';
    else if (S.mode === 'practice') fE.textContent = 'Exit practice';
    else if (S.mode === 'quiz') fE.textContent = 'Finish quiz';
    else fE.hidden = true; // test: end from the review screen

    const f = $('#xFilter');
    if (S.navFilter) {
      const c = S.qs.filter((_, k) => matchesFilter(k)).length;
      f.innerHTML = 'Reviewing ' + (S.navFilter === 'flagged' ? 'flagged' : 'incomplete') + ' questions (' + c + ') <button type="button" class="linkbtn" id="clrFilter">Show all</button>';
      $('#clrFilter').addEventListener('click', () => { S.navFilter = null; updateChrome(); });
    } else f.textContent = '';
  }

  async function primaryAction() {
    const i = S.cur;
    if (S.phase === 'intro') { startExamFromIntro(); return; }
    if (S.mode === 'practice') { S.revealed[i] = !S.revealed[i]; showQuestion(i); return; }
    if (S.mode === 'quiz' && !S.locked[i]) {
      if (!S.answers[i]) { toast('Choose an answer first, then submit it.'); return; }
      S.locked[i] = true; showQuestion(i);
      const fb = $('.fb'); if (fb) fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      if (S.qs.every((_, k) => S.locked[k])) {
        if (await dialog({ title: 'That was the last question', body: '<p>You\u2019ve submitted every question in this quiz.</p>', ok: 'See results', cancel: 'Stay here' })) finish('complete');
      }
    }
  }

  async function endAction() {
    if (S.phase === 'done') { S.reviewing = false; save(); renderResults(); return; }
    if (S.phase === 'intro') {
      if (await dialog({ title: 'Leave without starting?', body: '<p>The exam hasn\u2019t started. You can come back to it from the home screen.</p>', ok: 'Leave' })) { save(); renderHome(); }
      return;
    }
    if (S.mode === 'practice') { save(); renderHome(); return; }
    if (S.mode === 'quiz') finishQuiz();
  }

  async function finishQuiz() {
    const left = S.qs.filter((_, k) => !S.locked[k]).length;
    const ok = await dialog({
      title: 'Finish the quiz?',
      body: left ? '<p>' + plural(left, 'question') + ' haven\u2019t been submitted. Any answer you\u2019ve chosen on them will be scored; blank ones count as wrong.</p>' : '<p>All questions are submitted.</p>',
      ok: 'Finish quiz', cancel: 'Keep going'
    });
    if (ok) finish('complete');
  }

  /* ---------- section review / review screen ---------- */
  function hideReview() { const r = $('#xReview'); if (r) r.hidden = true; const m = $('#xMain'); if (m) m.hidden = false; }

  function toggleReview(force) {
    const r = $('#xReview');
    const open = force !== undefined ? force : r.hidden;
    if (!open) { hideReview(); return; }
    const n = S.qs.length;
    const answered = S.qs.filter((_, i) => S.answers[i]).length;
    const flagged = S.qs.filter((_, i) => S.flags[i]).length;
    const doneLegend = S.phase === 'done' || S.mode === 'quiz';
    r.innerHTML = '<div class="rv-head"><h2>' + (S.mode === 'test' && S.phase === 'exam' ? 'Review screen' : 'Section review') + '</h2>' +
      '<p>' + answered + ' answered, ' + (n - answered) + ' incomplete, ' + flagged + ' flagged. Choose a question to go to it.</p></div>' +
      '<div class="rv-legend"><span><i class="nb open"></i>Incomplete</span><span><i class="nb done"></i>Answered</span>' +
      (doneLegend ? '<span><i class="nb right"></i>Correct</span><span><i class="nb wrong"></i>Incorrect</span>' : '') +
      '<span><i class="nb open flagged"></i>Flagged</span></div>' +
      '<div class="rv-grid">' + S.qs.map((_, i) => '<button type="button" class="nb ' + navState(i) + (S.flags[i] ? ' flagged' : '') + (i === S.cur ? ' cur' : '') + '" data-go="' + i + '"><span>' + (i + 1) + '</span></button>').join('') + '</div>' +
      '<div class="rv-actions">' +
        '<button type="button" class="btn" data-f="all">Review all</button>' +
        '<button type="button" class="btn" data-f="incomplete">Review incomplete (' + (n - answered) + ')</button>' +
        '<button type="button" class="btn" data-f="flagged">Review flagged (' + flagged + ')</button>' +
        '<span class="sp"></span>' +
        '<button type="button" class="btn" data-close="1">Return to question</button>' +
        (S.mode === 'test' && S.phase === 'exam' ? '<button type="button" class="btn btn-danger" id="endExam">End exam</button>' : '') +
      '</div>';
    r.hidden = false; $('#xMain').hidden = true;
    r.onclick = e => {
      const g = e.target.closest('[data-go]');
      if (g) { S.navFilter = null; showQuestion(+g.dataset.go); return; }
      const f = e.target.closest('[data-f]');
      if (f) {
        const mode = f.dataset.f;
        S.navFilter = mode === 'all' ? null : mode;
        const first = S.qs.findIndex((_, i) => matchesFilter(i));
        if (first < 0) { S.navFilter = null; toast(mode === 'flagged' ? 'No questions are flagged.' : 'Every question is answered.'); return; }
        showQuestion(mode === 'all' ? 0 : first); return;
      }
      if (e.target.closest('[data-close]')) { hideReview(); return; }
      if (e.target.closest('#endExam')) endExam();
    };
  }

  async function endExam() {
    const n = S.qs.length;
    const un = S.qs.filter((_, i) => !S.answers[i]).length;
    const ok = await dialog({
      title: 'End the exam?',
      body: (un ? '<p><strong>' + plural(un, 'question') + ' ' + (un === 1 ? 'is' : 'are') + ' unanswered</strong> and will be scored as wrong.</p>' : '<p>All ' + n + ' questions are answered.</p>') +
        '<p>Once you end the exam you can\u2019t change any answers.</p>',
      ok: 'End exam', danger: true, cancel: 'Return to exam'
    });
    if (ok) finish('complete');
  }

  /* ---------- preferences panel ---------- */
  function togglePrefs() {
    const p = $('#prefs');
    if (!p.hidden) { p.hidden = true; return; }
    const cur = applyPrefs();
    const schemes = [['standard', 'Standard'], ['contrast', 'High contrast'], ['dark', 'Light text on dark'], ['soft', 'Low glare']];
    const sizes = [['m', 'Standard'], ['l', 'Large'], ['xl', 'Larger']];
    p.innerHTML = '<h2>Preferences</h2><fieldset><legend>Colors</legend>' +
      schemes.map(([v, l]) => '<label class="pref-opt sw-' + v + '"><input type="radio" name="scheme" value="' + v + '"' + (cur.scheme === v ? ' checked' : '') + '><span class="sw" aria-hidden="true">Aa</span>' + l + '</label>').join('') +
      '</fieldset><fieldset><legend>Text size</legend>' +
      sizes.map(([v, l]) => '<label class="pref-opt"><input type="radio" name="size" value="' + v + '"' + (cur.size === v ? ' checked' : '') + '>' + l + '</label>').join('') +
      '</fieldset><button type="button" class="btn" id="prefsClose">Close</button>';
    p.hidden = false;
    p.oninput = () => {
      LS.set(KEY_PREFS, { scheme: $('input[name="scheme"]:checked', p).value, size: $('input[name="size"]:checked', p).value });
      applyPrefs();
    };
    $('#prefsClose').addEventListener('click', () => { p.hidden = true; });
  }

  /* ---------- timer ---------- */
  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
  function startTimer() {
    stopTimer();
    if (S.phase !== 'exam') return;
    let last = Date.now(), ticks = 0;
    timerId = setInterval(() => {
      const now = Date.now(), dt = (now - last) / 1000; last = now;
      S.elapsed += dt;
      if (S.timer) {
        S.timer.remaining -= dt;
        if (!S.warned && S.timer.remaining <= CFG.exam.warnMinutes * 60 && S.timer.limit > CFG.exam.warnMinutes * 60 * 2) {
          S.warned = true; toast(CFG.exam.warnMinutes + ' minutes remaining.', 6000);
        }
        if (S.timer.remaining <= 0) { S.timer.remaining = 0; updateClock(); stopTimer(); timeUp(); return; }
      }
      updateClock();
      if (++ticks % 20 === 0) save();
    }, 500);
  }
  function updateClock() {
    const c = $('#xClock'); if (!c || !S) return;
    let label, value;
    if (S.phase === 'done') { label = 'Time used'; value = fmtTime(S.elapsed); }
    else if (S.timer) { label = 'Time remaining'; value = fmtTime(S.timer.remaining); }
    else if (S.mode === 'quiz') { label = 'Time elapsed'; value = fmtTime(S.elapsed); }
    else { label = 'Untimed practice'; value = ''; }
    const low = S.timer && S.phase === 'exam' && S.timer.remaining <= CFG.exam.warnMinutes * 60;
    c.classList.toggle('low', !!low);
    c.innerHTML = S.hideTime && value && S.phase !== 'done'
      ? '<span class="cl-label">' + ICON.clock + 'Show time</span>'
      : '<span class="cl-label">' + ICON.clock + label + '</span>' + (value ? '<span class="cl-val">' + value + '</span>' : '');
  }
  async function timeUp() {
    if (S.mode === 'quiz') S.qs.forEach((_, i) => { if (S.answers[i]) S.locked[i] = true; });
    finish('time');
    await dialog({ title: 'Time is up', body: '<p>Your ' + (S.mode === 'test' ? 'exam' : 'quiz') + ' has been submitted. Unanswered questions are scored as wrong.</p>', ok: 'See results', cancel: null });
  }
  window.addEventListener('beforeunload', () => save());
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

  /* ---------- scoring + results ---------- */
  function score() {
    const bySec = {};
    let correct = 0, total = 0;
    S.qs.forEach((uid, i) => {
      const q = DATA.byUid[uid];
      if (!q.answer || S.unscored.includes(i)) return;
      const ok = S.answers[i] === q.answer;
      total++; if (ok) correct++;
      const s = bySec[q.section.roman] = bySec[q.section.roman] || { roman: q.section.roman, num: q.section.num, title: q.section.title, correct: 0, total: 0 };
      s.total++; if (ok) s.correct++;
    });
    return { correct, total, pct: pct(correct, total), sections: Object.values(bySec).sort((a, b) => a.num - b.num) };
  }

  function finish(reason) {
    stopTimer();
    if (calc) calc.toggle(false);
    S.phase = 'done'; S.reviewing = false; S.navFilter = null; S.finishedAt = Date.now(); S.endReason = reason;
    S.result = score();
    const h = LS.get(KEY_HISTORY, []);
    h.unshift({ date: S.finishedAt, type: S.mode === 'test' ? 'Practice test' : 'Quiz', label: S.label, correct: S.result.correct, total: S.result.total, pct: S.result.pct, time: S.elapsed });
    LS.set(KEY_HISTORY, h.slice(0, 50));
    save();
    renderResults();
  }

  function renderResults() {
    stopTimer();
    if (calc) { calc.el.remove(); calc = null; }
    document.body.classList.remove('in-exam');
    const r = S.result || score();
    const bench = Math.round(CFG.exam.passBenchmark * 100);
    const above = r.pct >= bench;
    const answered = S.qs.filter((_, i) => S.answers[i]).length;
    const rows = S.qs.map((uid, i) => {
      const q = DATA.byUid[uid];
      const a = S.answers[i];
      const st = !a ? 'Unanswered' : (a === q.answer ? 'Correct' : 'Incorrect');
      return { i, q, a, st, flagged: !!S.flags[i], unscored: S.unscored.includes(i) };
    });
    const filters = [['all', 'All', rows.length], ['Incorrect', 'Incorrect', rows.filter(x => x.st === 'Incorrect').length],
      ['Unanswered', 'Unanswered', rows.filter(x => x.st === 'Unanswered').length], ['flagged', 'Flagged', rows.filter(x => x.flagged).length]];
    if (S.unscored.length) filters.push(['unscored', 'Unscored', S.unscored.length]);

    app.innerHTML = '<header class="site-head"><div class="site-inner"><h1>' + (S.mode === 'test' ? 'Practice test results' : 'Quiz results') + '</h1><p>' + esc(S.label) + '</p></div></header>' +
      '<div class="page">' +
      (S.endReason === 'time' ? '<div class="notice">Time ran out, so the ' + (S.mode === 'test' ? 'exam' : 'quiz') + ' was submitted automatically.</div>' : '') +
      '<section class="score">' +
        '<div class="score-main"><div class="score-big">' + r.pct + '%</div><div class="score-sub">' + r.correct + ' of ' + r.total + ' scored questions correct</div>' +
          (S.mode === 'test' ? '<div class="verdict ' + (above ? 'ok' : 'bad') + '">' + (above ? 'At or above' : 'Below') + ' the ' + bench + '% practice benchmark</div>' : '') +
        '</div>' +
        '<dl class="score-facts"><div><dt>Answered</dt><dd>' + answered + ' of ' + S.qs.length + '</dd></div>' +
          '<div><dt>Time used</dt><dd>' + fmtDuration(S.elapsed) + (S.timer ? ' of ' + fmtDuration(S.timer.limit) : '') + '</dd></div>' +
          (S.unscored.length ? '<div><dt>Unscored questions</dt><dd>' + S.unscored.length + ', not counted</dd></div>' : '') +
        '</dl>' +
      '</section>' +
      (S.mode === 'test' ? '<p class="fine">ASQ reports a pass or fail based on a scaled score (550 of 750 to pass), and the percentage that equals a pass varies by exam form. The ' + bench + '% line is only a rough benchmark; you can change it in <code>js/config.js</code>.</p>' : '') +
      '<section class="breakdown"><h2>By Body of Knowledge section</h2><table class="bk"><thead><tr><th>Section</th><th class="num">Correct</th><th class="num">%</th><th class="barcol" aria-hidden="true"></th></tr></thead><tbody>' +
        r.sections.map(s => { const p = pct(s.correct, s.total); return '<tr><td>' + esc(s.roman) + ' ' + esc(s.title) + '</td><td class="num">' + s.correct + '/' + s.total + '</td><td class="num">' + p + '</td><td class="barcol"><span class="bar"><span style="width:' + p + '%" class="' + (p >= bench ? 'ok' : 'bad') + '"></span><i style="left:' + bench + '%"></i></span></td></tr>'; }).join('') +
      '</tbody></table></section>' +
      '<section class="qlist"><div class="ql-head"><h2>Questions</h2><div class="seg" role="tablist">' +
        filters.map(([v, l, c], k) => '<button type="button" role="tab" data-f="' + v + '" aria-selected="' + (k === 0) + '">' + l + ' (' + c + ')</button>').join('') +
      '</div></div><table class="ql"><thead><tr><th class="num">#</th><th>Section</th><th>Source</th><th>Your answer</th><th>Correct</th><th>Result</th></tr></thead><tbody>' +
        rows.map(x => '<tr data-i="' + x.i + '" data-st="' + x.st + '"' + (x.flagged ? ' data-flag="1"' : '') + (x.unscored ? ' data-un="1"' : '') + '>' +
          '<td class="num"><button type="button" class="linkbtn" data-open="' + x.i + '">' + (x.i + 1) + '</button></td>' +
          '<td>' + esc(x.q.section.roman) + '</td>' +
          '<td>Part ' + esc(x.q.bank) + ', Q' + x.q.number + '</td>' +
          '<td>' + (x.a ? x.a.toUpperCase() : '\u2013') + '</td><td>' + x.q.answer.toUpperCase() + '</td>' +
          '<td><span class="res ' + x.st.toLowerCase() + '">' + x.st + '</span>' + (x.unscored ? ' <span class="tag">Unscored</span>' : '') + (x.flagged ? ' <span class="tag">Flagged</span>' : '') + '</td></tr>').join('') +
      '</tbody></table></section>' +
      '<div class="actions"><button class="btn" id="toHome">Back to home</button><button class="btn btn-primary" id="reviewAll">Review questions with solutions</button></div>' +
      '</div>';

    $('#toHome').addEventListener('click', renderHome);
    const openReview = i => { S.reviewing = true; S.cur = i; save(); renderShell(); };
    $('#reviewAll').addEventListener('click', () => openReview(0));
    $('.ql').addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) openReview(+b.dataset.open); });
    $('.seg').addEventListener('click', e => {
      const b = e.target.closest('[data-f]'); if (!b) return;
      $$('.seg button').forEach(x => x.setAttribute('aria-selected', String(x === b)));
      const f = b.dataset.f;
      $$('.ql tbody tr').forEach(tr => {
        tr.hidden = !(f === 'all' || tr.dataset.st === f || (f === 'flagged' && tr.dataset.flag) || (f === 'unscored' && tr.dataset.un));
      });
    });
    window.scrollTo(0, 0);
  }

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', e => {
    if (!S || !document.body.classList.contains('in-exam') || S.phase === 'intro') return;
    if (e.target.closest && e.target.closest('input:not(#tFlag), select, textarea, .calc, .modal, .prefs')) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (['a', 'b', 'c', 'd'].includes(k) && $('#xReview').hidden) { e.preventDefault(); choose(k); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });

  /* ---------- boot ---------- */
  applyPrefs();
  renderLoading('Loading questions\u2026');
  D.loadAll(renderLoading).then(d => {
    DATA = d;
    const total = d.banks.reduce((s, b) => s + b.questions.length, 0);
    if (!total) throw new Error('No questions were found in the workbook.');
    renderHome();
  }).catch(err => { console.error(err); renderError(err); });
})();
