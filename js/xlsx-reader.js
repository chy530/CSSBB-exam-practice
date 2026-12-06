/*
 * Minimal, dependency-free .xlsx reader for the browser.
 * Reads only the parts it needs (workbook, sheets, shared strings), so large
 * embedded pictures in the workbook are never decompressed.
 * Supports inline strings, shared strings (incl. rich text), numbers, booleans.
 */
(function () {
  'use strict';

  const u16 = (v, o) => v.getUint16(o, true);
  const u32 = (v, o) => v.getUint32(o, true);

  function listZipEntries(buf) {
    const view = new DataView(buf);
    const len = buf.byteLength;
    let eocd = -1;
    for (let i = len - 22; i >= Math.max(0, len - 65557); i--) {
      if (u32(view, i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('This file is not a complete .xlsx workbook (the ZIP directory is missing). It may be damaged or only partly uploaded.');
    const count = u16(view, eocd + 10);
    let p = u32(view, eocd + 16);
    const entries = {};
    const dec = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (u32(view, p) !== 0x02014b50) throw new Error('Workbook ZIP directory is corrupt.');
      const method = u16(view, p + 10);
      const csize = u32(view, p + 20);
      const nameLen = u16(view, p + 28);
      const extraLen = u16(view, p + 30);
      const commentLen = u16(view, p + 32);
      const local = u32(view, p + 42);
      const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
      entries[name.replace(/^\//, '')] = { method, csize, local };
      p += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }

  async function readEntry(buf, entry) {
    const view = new DataView(buf);
    const nameLen = u16(view, entry.local + 26);
    const extraLen = u16(view, entry.local + 28);
    const start = entry.local + 30 + nameLen + extraLen;
    const raw = new Uint8Array(buf, start, entry.csize);
    let bytes;
    if (entry.method === 0) {
      bytes = raw;
    } else if (entry.method === 8) {
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('This browser cannot unpack .xlsx files. Use a current version of Chrome, Edge, Firefox, or Safari.');
      }
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    } else {
      throw new Error('Unsupported compression method in workbook: ' + entry.method);
    }
    return new TextDecoder('utf-8').decode(bytes);
  }

  function parseXml(text) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('Workbook XML could not be parsed.');
    return doc;
  }
  const byTag = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag));

  function decodeExcelEscapes(s) {
    return s.replace(/_x([0-9A-Fa-f]{4})_/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
            .replace(/\r\n?/g, '\n');
  }

  // Text of a string item (<si> or <is>), ignoring phonetic runs.
  function stringItemText(node) {
    let out = '';
    byTag(node, 't').forEach(t => {
      let p = t.parentNode, skip = false;
      while (p && p !== node) { if (p.localName === 'rPh') { skip = true; break; } p = p.parentNode; }
      if (!skip) out += t.textContent;
    });
    return decodeExcelEscapes(out);
  }

  function colIndex(ref) {
    const letters = (ref.match(/^[A-Z]+/i) || ['A'])[0].toUpperCase();
    let n = 0;
    for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  }

  function resolvePath(target) {
    if (target.startsWith('/')) return target.slice(1);
    const parts = ('xl/' + target).split('/');
    const out = [];
    for (const part of parts) { if (part === '..') out.pop(); else if (part !== '.') out.push(part); }
    return out.join('/');
  }

  async function readWorkbook(buf) {
    const entries = listZipEntries(buf);
    if (!entries['xl/workbook.xml']) throw new Error('Workbook is missing xl/workbook.xml.');
    const wbDoc = parseXml(await readEntry(buf, entries['xl/workbook.xml']));
    const relsDoc = entries['xl/_rels/workbook.xml.rels']
      ? parseXml(await readEntry(buf, entries['xl/_rels/workbook.xml.rels'])) : null;
    const rels = {};
    let sharedPath = 'xl/sharedStrings.xml';
    if (relsDoc) {
      byTag(relsDoc, 'Relationship').forEach(r => {
        rels[r.getAttribute('Id')] = resolvePath(r.getAttribute('Target'));
        if (/sharedStrings$/.test(r.getAttribute('Type') || '')) sharedPath = resolvePath(r.getAttribute('Target'));
      });
    }
    let shared = [];
    if (entries[sharedPath]) {
      const ssDoc = parseXml(await readEntry(buf, entries[sharedPath]));
      shared = byTag(ssDoc, 'si').map(stringItemText);
    }
    const sheets = {};
    const order = [];
    const sheetNodes = byTag(wbDoc, 'sheet');
    for (let i = 0; i < sheetNodes.length; i++) {
      const s = sheetNodes[i];
      const name = s.getAttribute('name');
      const rid = s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id');
      const path = rels[rid] || ('xl/worksheets/sheet' + (i + 1) + '.xml');
      if (!entries[path]) continue;
      const doc = parseXml(await readEntry(buf, entries[path]));
      const rows = [];
      byTag(doc, 'row').forEach(rowEl => {
        const rIdx = parseInt(rowEl.getAttribute('r'), 10) - 1;
        const row = [];
        byTag(rowEl, 'c').forEach(c => {
          const t = c.getAttribute('t');
          const vEl = byTag(c, 'v')[0];
          let val = null;
          if (t === 'inlineStr') { const is = byTag(c, 'is')[0]; val = is ? stringItemText(is) : ''; }
          else if (t === 's') { val = vEl ? (shared[parseInt(vEl.textContent, 10)] ?? '') : ''; }
          else if (t === 'str' || t === 'e') { val = vEl ? decodeExcelEscapes(vEl.textContent) : ''; }
          else if (t === 'b') { val = vEl ? vEl.textContent === '1' : null; }
          else if (vEl) { const num = Number(vEl.textContent); val = isNaN(num) ? vEl.textContent : num; }
          row[colIndex(c.getAttribute('r') || 'A')] = val;
        });
        rows[isNaN(rIdx) ? rows.length : rIdx] = row;
      });
      sheets[name] = rows.filter(Boolean);
      order.push(name);
    }
    return { sheets, order };
  }

  window.XlsxReader = { readWorkbook };
})();
