/* Loads the workbook and turns rows into question objects. */
(function () {
  'use strict';
  const CFG = window.CSSBB_CONFIG;
  const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
  const LETTERS = ['a', 'b', 'c', 'd'];
  const FIELDS = { question: 'question', a: 'option_a', b: 'option_b', c: 'option_c', d: 'option_d', solution: 'solution' };

  const norm = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const str = v => (v === null || v === undefined) ? '' : String(v).replace(/\r\n?/g, '\n').trim();

  function parseSection(raw) {
    const s = str(raw);
    const m = s.match(/^section\s+([IVXL]+)\b[\s.:\-\u2013\u2014]*(.*)$/i);
    if (m) {
      const roman = m[1].toUpperCase();
      return { roman, num: ROMAN[roman] || 99, title: m[2].trim() || ('Section ' + roman), label: s };
    }
    return { roman: s || '?', num: 99, title: s || 'Unassigned', label: s || 'Unassigned' };
  }

  function findHeader(rows) {
    for (let r = 0; r < Math.min(rows.length, 10); r++) {
      const row = rows[r] || [];
      const map = {};
      Object.entries(CFG.columns).forEach(([key, heading]) => {
        const idx = row.findIndex(c => norm(c) === norm(heading));
        if (idx >= 0) map[key] = idx;
      });
      if (map.question !== undefined) return { row: r, map };
    }
    // Fallback: the documented A–I layout.
    return { row: 0, map: { number: 0, section: 1, question: 2, a: 3, b: 4, c: 5, d: 6, answer: 7, solution: 8 } };
  }

  function parseAnswer(v) {
    const s = norm(v).replace(/[^a-d]/g, '');
    return s.length === 1 ? s : null;
  }

  function buildBank(cfgBank, rows) {
    const { row: headerRow, map } = findHeader(rows);
    const questions = [];
    for (let r = headerRow + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      const text = str(row[map.question]);
      if (!text) continue;
      const sec = parseSection(row[map.section]);
      const numRaw = row[map.number];
      const number = parseInt(numRaw, 10);
      const q = {
        bank: cfgBank.id,
        uid: cfgBank.id + '-' + sec.roman + '-' + (isNaN(number) ? r : number),
        number: isNaN(number) ? r : number,
        section: sec,
        text,
        options: LETTERS.map(l => str(row[map[l]])),
        answer: parseAnswer(row[map.answer]),
        solution: str(row[map.solution]),
        sheetRow: r + 1,
        group: null
      };
      questions.push(q);
    }
    // Make UIDs unique even if numbers repeat.
    const seen = {};
    questions.forEach(q => { if (seen[q.uid]) q.uid += '-r' + q.sheetRow; seen[q.uid] = true; });
    linkGroups(cfgBank, questions);
    return questions;
  }

  // "Use the ... to answer questions 18 and 19" / "questions 49–51"
  const GROUP_RE = /\bquestions\s+(\d+)\s*(?:,|and|&|\u2013|\u2014|-|to|through)\s*(?:\d+\s*(?:,|and)\s*)*(\d+)/i;

  function linkGroups(cfgBank, questions) {
    const scopeOf = q => cfgBank.numbering === 'global' ? '' : q.section.roman;
    const index = {};
    questions.forEach(q => { index[scopeOf(q) + '#' + q.number] = q; });
    questions.forEach(q => {
      const m = q.text.match(GROUP_RE);
      if (!m) return;
      const lo = parseInt(m[1], 10), hi = parseInt(m[2], 10);
      if (!(hi > lo) || hi - lo > 9) return;
      const key = cfgBank.id + ':' + scopeOf(q) + ':' + lo + '-' + hi;
      const members = [];
      for (let n = lo; n <= hi; n++) { const mq = index[scopeOf(q) + '#' + n]; if (mq) members.push(mq); }
      if (members.length < 2 || !members.includes(q)) return;
      members.forEach(mq => { mq.group = key; });
    });
  }

  async function loadAll(onProgress) {
    onProgress && onProgress('Downloading question workbook\u2026');
    const res = await fetch(CFG.workbook, { cache: 'no-cache' });
    if (!res.ok) throw new Error('Could not download ' + CFG.workbook + ' (HTTP ' + res.status + ').');
    const buf = await res.arrayBuffer();
    onProgress && onProgress('Reading questions\u2026');
    const wb = await window.XlsxReader.readWorkbook(buf);
    const banks = CFG.banks.map((b, i) => {
      const name = wb.sheets[b.sheet] ? b.sheet
        : (wb.order.find(n => norm(n) === norm(b.sheet)) || wb.order[i]);
      const rows = name ? wb.sheets[name] : [];
      const questions = rows ? buildBank(b, rows) : [];
      return Object.assign({}, b, { sheetFound: name, questions });
    });
    const byUid = {};
    banks.forEach(b => b.questions.forEach(q => { byUid[q.uid] = q; }));
    return { banks, byUid };
  }

  /* ---------- Rendering ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function bankById(id) { return CFG.banks.find(b => b.id === id); }

  function imageUrl(q, field, n) {
    const b = bankById(q.bank);
    const file = CFG.imageFile
      .replace('{prefix}', b ? b.imagePrefix : 'Part' + q.bank)
      .replace('{section}', q.section.roman)
      .replace('{number}', String(q.number).padStart(3, '0'))
      .replace('{field}', FIELDS[field] || field)
      .replace('{image}', String(n).padStart(2, '0'));
    return CFG.imageFolder + file;
  }

  // Replace "questions 18 and 19" with display numbers when questions are renumbered.
  function renumber(text, q, numberMap) {
    if (!numberMap || !q.group) return text;
    return text.replace(/(\bquestions\s+)(\d+)(\s*(?:and|&|\u2013|\u2014|-|to|through)\s*)(\d+)/i, (all, pre, a, mid, b) => {
      const na = numberMap[a], nb = numberMap[b];
      return (na && nb) ? pre + na + mid + nb : all;
    });
  }

  function inline(text, q, field) {
    return esc(text).replace(/\[Image\s+(\d+)\]/gi, (_, n) => {
      const src = imageUrl(q, field, parseInt(n, 10));
      return '<img class="q-img" src="' + esc(src) + '" alt="Figure ' + n + '" loading="lazy" data-zoom="1" ' +
        'onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'img-missing\',textContent:\'[Picture not found: ' + esc(src.split('/').pop()) + ']\'}))">';
    });
  }

  // Plain text -> HTML. Runs of lines with "|" become tables; [Image n] become pictures.
  function render(text, q, field, numberMap) {
    if (!text) return '';
    const t = field === 'question' ? renumber(text, q, numberMap) : text;
    const lines = t.split('\n');
    let html = '', i = 0;
    const isRow = l => (l.match(/\|/g) || []).length >= 1 && /\S\s*\|\s*\S/.test(l);
    while (i < lines.length) {
      if (isRow(lines[i]) && i + 1 < lines.length && isRow(lines[i + 1])) {
        const block = [];
        while (i < lines.length && isRow(lines[i])) block.push(lines[i++]);
        const cells = block.map(l => l.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map(c => c.trim()));
        html += '<div class="tbl-wrap"><table class="q-table"><thead><tr>' +
          cells[0].map(c => '<th>' + inline(c, q, field) + '</th>').join('') + '</tr></thead><tbody>' +
          cells.slice(1).map(r => '<tr>' + r.map(c => '<td>' + inline(c, q, field) + '</td>').join('') + '</tr>').join('') +
          '</tbody></table></div>';
        continue;
      }
      const line = lines[i++];
      if (!line.trim()) continue;
      const only = /^\s*\[Image\s+\d+\]\s*$/i.test(line);
      html += only ? '<figure class="q-fig">' + inline(line.trim(), q, field) + '</figure>'
                   : '<p>' + inline(line, q, field) + '</p>';
    }
    return html;
  }

  function optionHtml(text, q, idx) {
    // Options are short; keep them inline but still support pictures and line breaks.
    const field = LETTERS[idx];
    return text.split('\n').map(l => inline(l, q, field)).join('<br>');
  }

  window.CSSBBData = { loadAll, render, optionHtml, esc, LETTERS, parseSection };
})();
