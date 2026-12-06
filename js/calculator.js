/* On-screen basic scientific calculator (draggable window). */
(function () {
  'use strict';

  // Safe recursive-descent evaluator for the calculator's own tokens.
  function evaluate(expr) {
    const s = expr.replace(/\u00d7/g, '*').replace(/\u00f7/g, '/').replace(/\u2212/g, '-').replace(/\u03c0/g, '(' + Math.PI + ')');
    let i = 0;
    const peek = () => s[i];
    const skip = () => { while (s[i] === ' ') i++; };
    function number() {
      skip();
      const m = s.slice(i).match(/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i);
      if (!m) throw new Error('syntax');
      i += m[0].length;
      return parseFloat(m[0]);
    }
    function primary() {
      skip();
      if (peek() === '(') { i++; const v = expr0(); skip(); if (peek() !== ')') throw new Error('paren'); i++; return v; }
      const fm = s.slice(i).match(/^(sqrt|ln|log|exp|fact)\(/);
      if (fm) {
        i += fm[0].length; const v = expr0(); skip(); if (peek() !== ')') throw new Error('paren'); i++;
        switch (fm[1]) {
          case 'sqrt': return Math.sqrt(v);
          case 'ln': return Math.log(v);
          case 'log': return Math.log10(v);
          case 'exp': return Math.exp(v);
          case 'fact': return factorial(v);
        }
      }
      return number();
    }
    function postfix() {
      let v = primary();
      skip();
      while (peek() === '!') { i++; v = factorial(v); skip(); }
      return v;
    }
    function unary() { skip(); if (peek() === '-') { i++; return -unary(); } if (peek() === '+') { i++; return unary(); } return power(); }
    function power() { const b = postfix(); skip(); if (peek() === '^') { i++; return Math.pow(b, unary()); } return b; }
    function term() {
      let v = unary();
      for (;;) {
        skip();
        if (peek() === '*') { i++; v *= unary(); }
        else if (peek() === '/') { i++; v /= unary(); }
        else if (peek() === '(' || /[a-z]/.test(peek() || '')) { v *= unary(); }
        else return v;
      }
    }
    function expr0() {
      let v = term();
      for (;;) { skip(); if (peek() === '+') { i++; v += term(); } else if (peek() === '-') { i++; v -= term(); } else return v; }
    }
    const v = expr0();
    skip();
    if (i < s.length) throw new Error('syntax');
    return v;
  }
  function factorial(n) {
    if (n < 0 || Math.floor(n) !== n || n > 170) return NaN;
    let r = 1; for (let k = 2; k <= n; k++) r *= k; return r;
  }
  function fmt(v) {
    if (!isFinite(v)) return 'Error';
    if (v === 0) return '0';
    const a = Math.abs(v);
    if (a >= 1e12 || a < 1e-9) return v.toExponential(8).replace(/\.?0+e/, 'e');
    return String(parseFloat(v.toPrecision(12)));
  }

  const KEYS = [
    ['MC', 'mc'], ['MR', 'mr'], ['M+', 'm+'], ['M\u2212', 'm-'], ['C', 'clear'],
    ['(', '('], [')', ')'], ['x\u00b2', 'sq'], ['x\u02b8', '^'], ['\u232b', 'back'],
    ['\u221a', 'sqrt'], ['ln', 'ln'], ['log', 'log'], ['e\u02e3', 'exp'], ['n!', '!'],
    ['7', '7'], ['8', '8'], ['9', '9'], ['\u00f7', '/'], ['1/x', 'inv'],
    ['4', '4'], ['5', '5'], ['6', '6'], ['\u00d7', '*'], ['\u03c0', 'pi'],
    ['1', '1'], ['2', '2'], ['3', '3'], ['\u2212', '-'], ['\u00b1', 'neg'],
    ['0', '0'], ['.', '.'], ['EXP', 'e'], ['+', '+'], ['=', '=']
  ];

  function create(container) {
    const el = document.createElement('div');
    el.className = 'calc';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Calculator');
    el.hidden = true;
    el.innerHTML =
      '<div class="calc-bar"><span>Calculator</span><button type="button" class="calc-x" aria-label="Close calculator">\u00d7</button></div>' +
      '<div class="calc-screen"><div class="calc-expr" aria-live="polite"></div><div class="calc-val">0</div><div class="calc-mem"></div></div>' +
      '<div class="calc-keys">' + KEYS.map(([l, k]) =>
        '<button type="button" data-k="' + k + '" class="' + (/^[0-9.]$/.test(k) ? 'num' : (k === '=' ? 'eq' : '')) + '">' + l + '</button>').join('') + '</div>';
    container.appendChild(el);

    let expr = '', mem = 0, justEvaluated = false;
    const exprEl = el.querySelector('.calc-expr'), valEl = el.querySelector('.calc-val'), memEl = el.querySelector('.calc-mem');
    const current = () => { try { return expr ? evaluate(expr) : 0; } catch (e) { return NaN; } };
    const show = () => {
      exprEl.textContent = expr.replace(/\*/g, '\u00d7').replace(/\//g, '\u00f7');
      const v = current();
      valEl.textContent = expr ? (isNaN(v) ? '\u2026' : fmt(v)) : '0';
      memEl.textContent = mem !== 0 ? 'M = ' + fmt(mem) : '';
    };
    const wrap = fn => { expr = fn + '(' + (expr || '0') + ')'; };

    function press(k) {
      if (justEvaluated && /^[0-9.(]$|^pi$|^sqrt$|^ln$|^log$|^exp$/.test(k) && !['sqrt', 'ln', 'log', 'exp'].includes(k)) expr = '';
      justEvaluated = false;
      switch (k) {
        case 'clear': expr = ''; break;
        case 'back': expr = expr.slice(0, -1); break;
        case '=': {
          const v = current();
          exprEl.textContent = expr ? expr.replace(/\*/g, '\u00d7').replace(/\//g, '\u00f7') + ' =' : '';
          expr = isFinite(v) ? fmt(v) : '';
          valEl.textContent = isFinite(v) ? fmt(v) : 'Error';
          justEvaluated = true;
          return;
        }
        case 'sq': expr = '(' + (expr || '0') + ')^2'; break;
        case 'inv': expr = '1/(' + (expr || '0') + ')'; break;
        case 'neg': expr = '-(' + (expr || '0') + ')'; break;
        case 'sqrt': case 'ln': case 'log': case 'exp': wrap(k); break;
        case 'pi': expr += '\u03c0'; break;
        case 'mc': mem = 0; break;
        case 'mr': expr += (mem < 0 ? '(' + fmt(mem) + ')' : fmt(mem)); break;
        case 'm+': { const v = current(); if (isFinite(v)) mem += v; break; }
        case 'm-': { const v = current(); if (isFinite(v)) mem -= v; break; }
        default: expr += k;
      }
      show();
    }

    el.querySelector('.calc-keys').addEventListener('click', e => {
      const b = e.target.closest('button'); if (b) press(b.dataset.k);
    });
    el.querySelector('.calc-x').addEventListener('click', () => toggle(false));
    el.addEventListener('keydown', e => {
      const map = { Enter: '=', '=': '=', Backspace: 'back', Escape: 'clear', Delete: 'clear' };
      let k = map[e.key] || (/^[0-9.+\-*/^()!]$/.test(e.key) ? e.key : null);
      if (k) { e.preventDefault(); e.stopPropagation(); press(k); }
    });

    // Dragging by the title bar.
    const bar = el.querySelector('.calc-bar');
    bar.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - r.left, dy = e.clientY - r.top;
      bar.setPointerCapture(e.pointerId);
      const move = ev => {
        el.style.left = Math.max(0, Math.min(window.innerWidth - r.width, ev.clientX - dx)) + 'px';
        el.style.top = Math.max(0, Math.min(window.innerHeight - 40, ev.clientY - dy)) + 'px';
        el.style.right = 'auto';
      };
      const up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
    });

    function toggle(force) {
      el.hidden = force === undefined ? !el.hidden : !force;
      if (!el.hidden) { el.tabIndex = -1; el.focus(); }
      document.dispatchEvent(new CustomEvent('calc-toggle', { detail: !el.hidden }));
    }
    show();
    return { el, toggle, isOpen: () => !el.hidden, evaluate };
  }

  window.Calculator = { create, evaluate, fmt };
})();
