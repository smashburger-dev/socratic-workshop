/* controls.js: what 2D and 3D figures share around the drawing. inline.py adds it to a page by itself.
   inputs: [{ id, label, min, max, step, value, format | unit }]   a slider
           [{ id, label, options: ['none', 'one'], value }]        a choice, its value is the index
           [{ id, label, toggle: true, value }]                    a switch, true or false
   A caption says what happens now, notes hold what the figure simplifies. */
(function () {
'use strict';
const CSS = `
:root{--dock:52px}.is-compact{--dock:48px}
.stage-tools{position:absolute;top:50%;right:28px;transform:translateY(-50%);display:flex;gap:8px}
.stage-header .stage-tools>.theme-toggle{position:static;transform:none}.stage-tools .td-save{width:36px;padding:0;justify-content:center}.stage-header:has(.stage-part){padding-right:360px}
/* the selected part: its controls beside the tools of the page; on a phone it takes the bar over */
.stage-part{display:flex;height:36px;border-radius:var(--r-control);box-shadow:inset 0 0 0 1px var(--sep-strong);opacity:0;visibility:hidden;transform:translateY(6px);transition:opacity 200ms var(--ease-out),transform 200ms var(--ease-out),visibility 0s 200ms}
.is-part .stage-part{opacity:1;visibility:visible;transform:none!important;transition-delay:0s}
.stage-part button{flex:none;width:40px;padding:0;border:0;background:none;display:grid;place-items:center;color:var(--ink-2);cursor:pointer;transition:background 120ms var(--ease-out),color 120ms var(--ease-out)}.stage-part button+button+button{box-shadow:inset 1px 0 0 var(--sep-soft)}
.stage-part svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}.stage-part button:disabled{color:var(--ink-4);cursor:default}.stage-part button:active:not(:disabled){background:var(--press)}
.stage-part button[aria-pressed=true]{color:var(--ink-1);background:var(--lit)}.stage-part button:focus-visible{outline:2px solid var(--amber);outline-offset:-2px}.stage-part .part-name{display:none}
@media(hover:hover) and (pointer:fine){.stage-part button:hover:not(:disabled){color:var(--ink-1)}}
.is-compact .stage-header{padding:10px 64px 10px 16px;height:var(--head,auto);overflow:hidden;transition:height 200ms var(--ease-out)}.is-compact .stage-header h1{font-size:20px;line-height:24px}.is-compact .td-hint{display:none}
.is-compact .stage-header>div:first-child,.is-compact .stage-tools,.is-compact .stage-header>.theme-toggle{transition:opacity 160ms linear 50ms,transform 200ms var(--ease-out),visibility 0s}
.is-compact .stage-tools{top:0;height:var(--head,100%);right:0;transform:none;gap:0;flex-direction:column-reverse}
.is-compact .stage-header .theme-toggle{flex:1 1 0;width:52px;height:auto;min-height:44px;padding:0;justify-content:center;border-radius:0;box-shadow:inset 1px 0 0 var(--sep-strong)}.is-compact .stage-header>.theme-toggle{position:absolute;inset:0 0 0 auto;transform:none}.is-compact .stage-header .td-save{box-shadow:inset 1px 0 0 var(--sep-strong),inset 0 1px 0 var(--sep-soft)}
.is-compact .theme-toggle #theme-label{display:none}
.is-short .stage-header{padding:0 0 0 16px;display:flex;align-items:center}.is-short .stage-header>div:first-child{flex:1 1 0;min-width:0;display:flex;align-items:baseline;gap:14px}
.is-short .stage-header h1{flex:none;max-width:100%;font-size:16px;line-height:24px;letter-spacing:-.015em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.is-short .stage-header .intro{flex:1 1 0;min-width:0;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.is-short .stage-tools{position:static;flex-direction:row-reverse;align-self:stretch}.is-short .stage-header .theme-toggle{position:static;flex:none;align-self:stretch;width:48px;box-shadow:inset 1px 0 0 var(--sep-soft)}
.is-compact .stage-header.is-part{height:48px}
.is-compact .is-part>div:first-child,.is-compact .is-part>:is(.stage-tools,.theme-toggle){opacity:0;visibility:hidden;transform:translateY(-32px);transition:opacity 80ms linear,transform 200ms var(--ease-out),visibility 0s 80ms}.is-compact .is-part .stage-part{transition:opacity 160ms linear 50ms,transform 200ms var(--ease-out),visibility 0s}
.is-compact .stage-part{position:absolute;inset:0 0 auto;height:48px;border-radius:0;box-shadow:none;transform:translateY(32px);transition:opacity 80ms linear,transform 200ms var(--ease-out),visibility 0s 80ms}.is-compact .stage-part button{width:48px}.is-compact .stage-part button+button{box-shadow:inset 1px 0 0 var(--sep-soft)}
.is-compact .stage-part .part-name{flex:1 1 0;min-width:0;display:grid;grid-template-columns:minmax(0,1fr) 16px;align-content:center;align-items:center;justify-items:start;gap:0 8px;padding:0 12px 0 16px;color:var(--ink-1);text-align:left}
.part-name b{font:600 15px/19px var(--font);letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.part-name i{grid-row:2;font:400 11px/14px var(--mono);color:var(--ink-3)}.stage-part .part-name svg{grid-area:1/2/3/3;width:16px;height:16px;color:var(--ink-3);transition:transform 160ms var(--ease-out)}.part-name[aria-expanded=true] svg{transform:rotate(180deg)}
.td-bar{height:var(--dock)}
.td-bar .td-readout.is-macro{background:none;box-shadow:none}.td-readout.is-macro::before{display:none!important}.td-bar .fc-cell{flex:2 1 0;min-width:max-content;min-height:0;align-self:stretch;padding:0 16px;box-shadow:inset 1px 0 0 var(--sep-soft)}
.fc{position:fixed;left:0;right:0;bottom:var(--dock);z-index:9;display:flex;flex-wrap:wrap;background:var(--glass);-webkit-backdrop-filter:var(--frost);backdrop-filter:var(--frost);box-shadow:inset 0 1px 0 var(--edge)}
.fc-say{flex:1 1 100%;margin:0;padding:11px 20px;font:500 14px/20px var(--font);color:var(--ink-1);box-shadow:inset 0 -1px 0 var(--sep-soft);text-wrap:pretty}
.fc-say:empty{display:none}
.fc-cell{position:relative;flex:1 1 230px;min-width:0;display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:48px;padding:0 20px;font:500 13px/16px var(--font);color:var(--ink-2);box-shadow:inset 1px 0 0 var(--sep-soft)}
.fc-cell>span,.fc-cell>output{position:relative;z-index:1;pointer-events:none;white-space:nowrap}
.fc-cell output{text-align:right;font:500 12px/16px var(--mono);font-variant-numeric:tabular-nums;color:var(--ink-1)}
@property --duck{syntax:'<percentage>';inherits:false;initial-value:100%}
.fc-cell .td-spread{--duck:100%;transition:--duck 120ms var(--ease-out);display:block;position:absolute;inset:1px 0 0 1px;width:calc(100% - 1px);height:calc(100% - 1px);margin:0;border-radius:0;box-shadow:none;touch-action:pan-y;background:linear-gradient(to right,transparent calc(var(--x) - 1px),var(--amber) 0 calc(var(--x) + 1px),transparent 0) left bottom/100% var(--duck) no-repeat,linear-gradient(90deg in oklab,rgba(var(--text-rgb),.02),rgba(var(--text-rgb),.13)) left center/var(--x) 100% no-repeat}.fc-cell .td-spread.is-under{--duck:22%}
.fc-cell .td-spread:active{box-shadow:none}.fc-cell .td-spread:focus-visible{outline-offset:-2px}.fc-cell .td-spread::-webkit-slider-thumb{height:46px}
.fc-pick{justify-content:flex-start;flex:2 1 320px;display:flex;align-items:stretch;gap:0;padding:0 0 0 20px;overflow-x:auto;scrollbar-width:none}
.fc-switch{flex:0 1 auto}
.fc-pick>span{align-self:center;margin-right:14px;white-space:nowrap}
.fc-pick button{flex:1 0 auto;min-height:44px;padding:0 14px;border:0;background:none;font:500 13px/16px var(--font);color:var(--ink-3);white-space:nowrap;cursor:pointer;box-shadow:inset 1px 0 0 var(--sep-soft);transition:background 120ms var(--ease-out),color 120ms var(--ease-out)}
.fc-pick button[aria-checked=true]{color:var(--ink-1);background:var(--lit);box-shadow:inset 1px 0 0 var(--sep-soft),inset 0 -1.5px 0 var(--amber)}
.fc-pick button:focus-visible{outline:2px solid var(--amber);outline-offset:-2px}
.fc-notes{position:fixed;right:20px;z-index:8;max-width:min(320px,calc(100vw - 40px));font:400 12px/18px var(--font);color:var(--ink-2)}
.fc-notes summary{list-style:none;cursor:pointer;display:grid;place-items:center;width:44px;height:44px;margin:-4px -13px 0 auto;color:var(--ink-3);font:500 12px/16px var(--font)}
.fc-notes summary::-webkit-details-marker{display:none}.fc-notes summary svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.4;stroke-linecap:round}
.fc-notes[open]{padding:4px 14px 12px;border-radius:var(--r-surface);background:var(--glass-dense);-webkit-backdrop-filter:var(--frost);backdrop-filter:var(--frost);box-shadow:var(--lens-edge)}
.fc-notes ul{margin:0;padding:0 0 0 14px}.fc-notes li+li{margin-top:4px}
.td-cinema .fc,.td-cinema .fc-notes,.td-cinema .td-shelf,.td-cinema .td-more{display:none!important}
@media(max-width:700px){.fc-cell{flex-basis:100%;gap:10px;padding:0 16px}.fc-pick{padding:0 0 0 14px}.fc-say{padding:9px 14px;font-size:13px;line-height:18px}.fc-notes{right:14px}}
/* choices: equal cells in even rows, in the panel and on a phone */
:is(.fp,.is-below) .fc-pick{display:grid;gap:0;padding:0}:is(.fp,.is-below) .fc-pick>span{grid-column:1/-1;padding:12px 16px 0;margin:0}:is(.fp,.is-below) .fc-pick button{min-height:48px;padding:4px 6px;white-space:normal}:is(.fp,.is-below) .fc-pick .is-first:not([aria-checked=true]){box-shadow:none}:is(.fp,.is-below) .fc-pick .is-low.is-first:not([aria-checked=true]){box-shadow:inset 0 1px 0 var(--sep-soft)}:is(.fp,.is-below) .fc-pick .is-low:not(.is-first,[aria-checked=true]){box-shadow:inset 1px 1px 0 var(--sep-soft)}
:is(.fp,.is-below) .fc-switch{display:grid;grid-template-columns:1fr repeat(2,25%)}:is(.fp,.is-below) .fc-switch>span{grid-column:auto;padding:0 16px}
/* the driver: Run and the slider, under it the steps of a sequence as one control: back, where we are, forward */
.fp-drive{--row:48px;display:grid;grid-template-columns:72px 1fr 72px;grid-auto-rows:minmax(48px,auto)}.fp-drive .fc-cell{grid-column:2/-1;box-shadow:none;min-height:0}.fp-drive.no-run .fc-cell,.fp-drive .fp-run:only-child{grid-column:1/-1}
.fp-drive button{border:0;border-radius:0;background:none;cursor:pointer}.fp-run{font:600 13px/16px var(--font);color:var(--amber)!important;box-shadow:inset -1px 0 0 var(--sep-soft)}
.fc-marks{position:absolute!important;inset:auto 0 0;height:7px}.fc-marks i{position:absolute;bottom:0;width:1px;height:7px;background:var(--ink-3)}.fc-marks i.is-off{opacity:.35}
.fg-steps{grid-column:1/-1;display:grid;grid-template-columns:72px 1fr 72px;min-height:48px;box-shadow:inset 0 1px 0 var(--sep-soft)}
.fg-steps button{display:grid;place-items:center;min-width:0;padding:0;color:var(--ink-2)}.fg-steps button:first-child{box-shadow:inset -1px 0 0 var(--sep-soft)}.fg-steps button:last-child{box-shadow:inset 1px 0 0 var(--sep-soft)}.fg-steps svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.fg-steps .fg-now{display:flex;align-items:center;justify-content:center;gap:10px;padding:0 12px;color:var(--ink-1)}.fg-now b{min-width:0;font:600 13px/16px var(--font);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fg-now b:empty{display:none}.fg-now i{flex:none;font:500 12px/16px var(--mono);font-variant-numeric:tabular-nums;color:var(--ink-3)}
.fp-drive button:disabled{color:var(--ink-4);cursor:default}.fp-drive button:active:not(:disabled){background:var(--press)}.fp-drive button:focus-visible{outline:2px solid var(--amber);outline-offset:-2px}
@media(hover:hover) and (pointer:fine){.fp-drive button:hover:not(:disabled){background:var(--lit)}}
.fc>.fp-drive{flex:1 1 100%;box-shadow:inset 0 1px 0 var(--sep-soft)}
/* the card of a part: a title line that folds; on a phone the title stands in the header and only the text is here */
.td-popover .td-pop-head{align-items:center;gap:8px;height:44px;padding:0 0 0 14px;cursor:pointer}.td-pop-head h3{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.td-fold{flex:none;width:36px;height:44px;padding:0;border:0;background:none;display:grid;place-items:center;color:var(--ink-3);cursor:pointer}.td-fold svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round;transform:rotate(180deg);transition:transform 160ms var(--ease-out)}.is-folded .td-fold svg{transform:none}.td-fold:focus-visible{outline:2px solid var(--amber);outline-offset:-2px}
.td-popover.is-folded>:not(.td-pop-head){display:none}.td-popover.is-folded .td-pop-head{box-shadow:none}
.is-compact .td-popover.is-row{position:static;order:-1;flex:none;width:100%;max-width:none;opacity:1;transform:none;border-radius:0;background:none;box-shadow:inset 0 -1px 0 var(--sep-strong);-webkit-backdrop-filter:none;backdrop-filter:none;transition:none}
.is-row .td-pop-job{padding:14px 16px 12px;font:400 13px/20px var(--font)}.is-row .td-specs{padding:0 16px 10px}.is-row .td-specs>div{line-height:20px;padding:4px 0}.is-compact .td-popover.is-row.is-folded{display:none}
.is-row .td-pop-actions button{height:48px}
.is-compact .td-leader line{display:none}
.td-shelf{position:fixed;left:0;right:0;bottom:var(--dock);z-index:9;display:flex;flex-direction:column;max-height:58svh;overflow-y:auto;scrollbar-width:none;background:var(--glass-dense);box-shadow:inset 0 1px 0 var(--sep-strong)}.td-shelf .fc{position:static;flex:none;background:none;-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none}.td-shelf .fp-drive{flex:none}.is-short .td-shelf{flex-direction:row;flex-wrap:wrap}.is-short .td-shelf .fc{display:contents}.is-short .td-shelf .fc-say{padding:8px 16px}.is-short .td-shelf .fc-cell{flex:1 1 200px}.is-short .td-shelf .fp-drive{flex:1 1 260px}.is-short .part-on:has(>.is-side:not(.is-folded)) .td-shelf{right:280px}.is-short:has(.part-on) .fc-notes{right:300px}.td-shelf:not(:has(>:not([hidden]))){display:none}
.is-short .td-popover.is-side{position:fixed;top:48px;right:0;left:auto;width:280px;max-height:calc(100svh - 48px - var(--dock));overflow-y:auto;background:var(--glass-dense);box-shadow:inset 1px 0 0 var(--sep-strong),inset 0 -1px 0 var(--sep-strong)}`;
const NARROW = '(max-width:900px) and (max-aspect-ratio:1/1)', SHORT = '(max-height:560px)';
/* What every page has: the header and the sizes. is-compact marks phones, is-below the upright ones where the panel
   stands under the stage, is-short the lying ones. The header holds the page; while a part is selected (is-part) a phone gives the bar to it. */
let below;
window.FigureChrome = () => {
  if (below) return { below, compact };
  document.head.append(Object.assign(document.createElement('style'), { id: 'fc-css', textContent: CSS })); below = matchMedia(NARROW);
  const all = document.documentElement.classList, mark = () => { all.toggle('is-below', below.matches); all.toggle('is-short', compact.matches && !below.matches); all.toggle('is-compact', compact.matches); }, h1 = document.querySelector('.stage-header h1');
  mark(); compact.addEventListener('change', mark); below.addEventListener('change', mark); if (h1) h1.title = h1.textContent;
  const text = h1?.parentElement, header = h1?.closest('.stage-header'), size = () => header.style.setProperty('--head', room.full = below.matches ? Math.max(96, text.offsetHeight + 20) + 'px' : '48px'); if (header) { size(); new ResizeObserver(size).observe(text); compact.addEventListener('change', size); }
  return { below, compact };
};
const room = { full: '96px' }, calm = matchMedia('(prefers-reduced-motion: reduce)'), chev = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
/* How far down the header reaches, or will reach when its motion is over. */
window.FigureHead = () => { const h = document.querySelector('.stage-header'); return !h ? 0 : compact.matches ? h.classList.contains('is-part') ? 48 : parseFloat(room.full) : h.getBoundingClientRect().bottom; };
/* Something folds in a box that stands on the dock: its upper edge glides to the new height. room() is the height it is
   going to, so that the scene can move with it. */
window.FigureMove = (el, settle = () => {}) => {
  let depth = 0, run = null, to = 0;
  return { room: () => run ? to : el.offsetHeight, busy: () => !!run, move(change) {
    if (depth) return change(); const was = el.isConnected ? el.getBoundingClientRect().height : 0; run?.cancel(); run = null; depth++; change(); depth--; to = el.offsetHeight;
    if (calm.matches || !was || Math.abs(to - was) < 1) return settle(to);
    settle(Math.min(was, to)); const mine = run = el.animate([{ height: was + 'px' }, { height: to + 'px' }], { duration: 200, easing: 'cubic-bezier(0.23,1,0.32,1)' }); mine.onfinish = () => { if (run === mine) { run = null; settle(to); } };
  } };
};
/* A sequence is one control in one row: back, the step we are in with its number, forward. Names and count come from the
   figure; without names the number stands alone. A sequence that ends where it began runs round in both directions,
   any other one goes quiet at its ends. go(step, way), way 1 or -1. */
window.FigureStepper = go => {
  const el = Object.assign(document.createElement('div'), { className: 'fg-steps' }), make = (c, h) => { const b = Object.assign(document.createElement('button'), { type: 'button', className: c, innerHTML: h }); el.append(b); return b; };
  const back = make('fg-back', chev('m10 3-5 5 5 5')), now = make('fg-now', '<b></b><i></i>'), next = make('fg-next', chev('m6 3 5 5-5 5')), [name, num] = now.children; let to = {};
  el.setAttribute('role', 'group'); now.tabIndex = -1; const fore = () => next.disabled || go(to.next, 1), aft = () => back.disabled || go(to.back, -1);
  back.addEventListener('click', aft); next.addEventListener('click', fore); now.addEventListener('click', fore);
  el.addEventListener('keydown', e => { const f = { ArrowRight: fore, ArrowLeft: aft }[e.key]; if (f) { e.preventDefault(); e.stopPropagation(); f(); } });
  return { el, set(steps, q, end = 1, loop = false) {
    const i = Math.max(0, steps.findLastIndex(s => s.at <= q + 1e-4)), n = steps.length, s = steps[i], more = i + 1 < n && steps[i + 1].at <= end + 1e-4, inside = q > s.at + .004; to = { next: steps[more ? i + 1 : 0], back: inside ? s : steps[i ? i - 1 : n - 1] };
    if (name.textContent !== (s.name || '')) name.textContent = s.name || ''; num.textContent = `${i + 1} / ${n}`; window.FigureEnds(back, next, !i && !inside && !loop, !more && !(loop && end >= 1));
    el.setAttribute('aria-label', `Step ${i + 1} of ${n}${s.name ? ', ' + s.name : ''}`); next.setAttribute('aria-label', 'Next step' + (to.next.name ? ', ' + to.next.name : '')); back.setAttribute('aria-label', 'Previous step' + (to.back.name ? ', ' + to.back.name : '')); return s;
  } };
};
/* Two buttons, back and forward: the one at its end goes quiet and hands the keyboard focus to the other. */
window.FigureEnds = (back, next, first, last) => {
  const on = document.activeElement; if (!first) back.disabled = false; if (!last) next.disabled = false;
  if (first && on === back && !last) next.focus({ preventScroll: true }); else if (last && on === next && !first) back.focus({ preventScroll: true });
  back.disabled = first; next.disabled = last;
};
/* The steps a stepper goes through: the named ones, or all of them when none has a name. */
window.FigureSteps = steps => { const named = (steps || []).filter(s => s.name); return named.length ? named : steps || []; };
const compact = matchMedia(NARROW + ',' + SHORT);
const INFO = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8a6.2 6.2 0 1 0 0 12.4A6.2 6.2 0 0 0 8 1.8M8 7.3v3.6M8 5v.1"/></svg>';
/* One cell that is a slider from edge to edge: its name and its value stand inside, a needle marks the value. */
/* The handle never runs through the words of its cell: where it meets a name or a value it passes below them. */
function duck(cell, input) {
  const look = () => {
    const box = input.getBoundingClientRect(), x = box.left + box.width * parseFloat(input.style.getPropertyValue('--p')) / 100, walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT), r = document.createRange(); let on = false;
    while (!on && walk.nextNode()) { r.selectNodeContents(walk.currentNode); const t = r.getBoundingClientRect(); on = t.width > 0 && x > t.left - 6 && x < t.right + 6; } input.classList.toggle('is-under', on);
  };
  const watch = new MutationObserver(look); watch.observe(input, { attributes: true, attributeFilter: ['style'] }); watch.observe(cell, { subtree: true, childList: true, characterData: true }); new ResizeObserver(look).observe(cell);
}
function slider(label, d) {
  const el = Object.assign(document.createElement('label'), { className: 'fc-cell' }), input = Object.assign(document.createElement('input'), { type: 'range', min: d.min, max: d.max, step: d.step ?? 'any', className: 'td-spread' }), out = document.createElement('output');
  input.value = d.value ?? d.min; el.append(Object.assign(document.createElement('span'), { textContent: label }), input, out); duck(el, input);
  return { el, input, out, marks(list) { const m = Object.assign(document.createElement('span'), { className: 'fc-marks' }); m.setAttribute('aria-hidden', 'true'); m.append(...list.map(u => { const i = document.createElement('i'); i.style.left = `calc(${u * 100}% - ${u}px)`; return i; })); el.append(m); return m.children; } };
}
window.FigureSlider = slider;
/* Choices stand side by side in equal cells, in as many even rows as their names need; the last one takes what is left. */
function even(box) {
  const b = [...box.querySelectorAll('button')], n = b.length, long = Math.max(...b.map(q => q.textContent.length)), k = n < 4 || n === 4 && long < 11 ? n : n === 4 || long > 14 && n % 3 ? 2 : 3, rest = n % k;
  box.style.gridTemplateColumns = `repeat(${k},1fr)`; b.forEach((q, i) => { q.classList.toggle('is-first', !(i % k)); q.classList.toggle('is-low', i >= k); }); if (rest) b[n - 1].style.gridColumn = `span ${k - rest + 1}`;
}
window.FigureControls = function (host, { inputs = [], onChange, caption = false, notes, into }) {
  window.FigureChrome();
  const values = {}, show = {}, strip = document.createElement('div'), say = Object.assign(document.createElement('p'), { className: 'fc-say' });
  strip.className = 'fc'; say.setAttribute('aria-live', 'polite'); if (caption) strip.append(say);
  for (const d of inputs) {
    if (d.options || d.toggle) {
      const box = Object.assign(document.createElement('div'), { className: 'fc-cell fc-pick' + (d.toggle ? ' fc-switch' : '') }), names = d.options || ['Off', 'On'];
      box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', d.label || d.id); if (d.label) box.append(Object.assign(document.createElement('span'), { textContent: d.label }));
      const pick = i => { values[d.id] = d.toggle ? !!i : i; show[d.id](); onChange?.(values, d.id); };
      names.forEach((n, i) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', textContent: n }); b.setAttribute('role', 'radio'); b.addEventListener('click', () => pick(i));
        b.addEventListener('keydown', e => { const s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!s) return; e.preventDefault(); e.stopPropagation(); const k = (i + s + names.length) % names.length; pick(k); box.querySelectorAll('button')[k].focus(); }); box.append(b);
      });
      values[d.id] = d.toggle ? !!d.value : d.value ?? 0;
      show[d.id] = () => box.querySelectorAll('button').forEach((b, i) => { const on = +values[d.id] === i; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
      if (!d.toggle) even(box); strip.append(box);
    } else {
      const { el: cell, input: r, out: o } = slider(d.label || d.id, d); values[d.id] = d.value ?? d.min;
      show[d.id] = () => { const v = values[d.id]; o.textContent = d.format ? d.format(v) : v + (d.unit ? ' ' + d.unit : ''); r.style.setProperty('--p', (v - d.min) / (d.max - d.min) * 100 + '%'); if (r.valueAsNumber !== v) r.value = v; };
      r.addEventListener('input', () => { values[d.id] = r.valueAsNumber; show[d.id](); onChange?.(values, d.id); });
      strip.append(cell);
    }
    show[d.id]();
  }
  if (inputs.length || caption) (into || host).append(strip);
  if (notes?.length) {
    const box = document.createElement('details'); box.className = 'fc-notes'; box.innerHTML = `<summary title="What is simplified" aria-label="What is simplified">${INFO}</summary><ul></ul>`; notes.forEach(n => box.lastChild.append(Object.assign(document.createElement('li'), { textContent: n }))); document.body.append(box);
    const place = () => { box.style.top = (document.querySelector('.stage-header')?.getBoundingClientRect().bottom || 0) + 8 + 'px'; }; place(); addEventListener('resize', place); const head = document.querySelector('.stage-header'); if (head) new ResizeObserver(place).observe(head);
  }
  return { el: strip.isConnected ? strip : null, values, say: t => { if (caption && say.textContent !== t) say.textContent = t; }, set: o => { Object.assign(values, o); for (const k in o) show[k]?.(); onChange?.(values); } };
};

/* The panel docked beside a 3D stage: a second view, the numbers, what happens now, the controls. Beside the stage when
   wide, below it when narrow. The stage ends where the panel begins, so nothing lies over the object. One grid: every row
   is as high as the next, everything starts on one line, and the columns of the driver, the states and the switches are
   the same. What is not needed at once folds: each view by its title, the simplifications behind the i.
   { title, state(v, q), draw(p, v, q) or views: [{ title, draw }], legend: { colour: name }, values(v, q) => [[name, value]] } */
const PANEL_CSS = `
.has-panel{--fp-w:clamp(320px,29vw,392px)}
.has-panel .td-stage,.has-panel .td-bar{right:var(--fp-w)}
.fp{--row:48px;position:fixed;top:var(--fp-top);right:0;bottom:0;width:var(--fp-w);z-index:9;display:flex;flex-direction:column;overflow-y:auto;scrollbar-width:none;background:var(--glass-dense);-webkit-backdrop-filter:var(--frost);backdrop-filter:var(--frost);box-shadow:inset 1px 0 0 var(--sep-strong);color:var(--ink-2)}
.fp>*{flex:none}
.fp button{border:0;border-radius:0;background:none;font:500 13px/16px var(--font);color:var(--ink-3);cursor:pointer;transition:background 120ms var(--ease-out),color 120ms var(--ease-out)}
.fp button:focus-visible{outline:2px solid var(--amber);outline-offset:-2px}
@media(hover:hover) and (pointer:fine){.fp button:hover{color:var(--ink-1)}}
.fp-head{display:flex;align-items:center;height:var(--row);padding-right:6px}
.fp-head h2{flex:1 1 auto;min-width:0;margin:0;padding-left:16px;font:600 15px/20px var(--font);color:var(--ink-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fp-state{margin:0 6px 0 12px;font:500 11px/16px var(--mono);letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;color:var(--ink-1);box-shadow:inset 0 -1.5px 0 var(--amber)}.fp-state:empty{display:none}
.fp .fp-icon{flex:none;width:32px;height:var(--row);padding:0;display:grid;place-items:center}.fp-icon svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round}
.fp-icon[aria-expanded=true]{color:var(--ink-1)}.fp-fold svg{transition:transform 160ms var(--ease-out)}.fp-fold[aria-expanded=true] svg{transform:rotate(180deg)}
.fp-notes{margin:0;padding:0 16px 14px 30px;font:400 12px/18px var(--font)}.fp-notes li+li{margin-top:4px}
.fp-title{display:flex;align-items:center;height:36px;padding-right:6px}.fp .fp-title .fp-icon{height:36px}
.fp-title span{flex:1;padding-left:16px;font:500 13px/16px var(--font);color:var(--ink-2)}
.fp .fp-view{flex:1 1 200px;min-height:150px;max-height:340px;margin:0;display:flex;flex-direction:column}
.fp .fp-view.is-folded{flex:none;min-height:0}.is-folded svg.fp-art,.fp.is-quiet .fp-legend{display:none}
.fp-art{flex:1 1 0;min-height:0;width:calc(100% - 32px);margin:0 16px 8px;display:block;overflow:visible}
.fp-view+.fp-view{box-shadow:inset 0 1px 0 var(--sep-soft)}
.fp-legend{display:flex;flex-wrap:wrap;gap:4px 16px;margin:0;padding:0 16px 12px;list-style:none;font:400 12px/16px var(--font);color:var(--ink-3)}
.fp-legend li{display:flex;align-items:center;gap:6px}.fp-legend i{width:10px;height:10px;border-radius:2px}
.fp-values{display:grid;align-items:center;min-height:var(--row);margin:0;padding:6px 0;row-gap:8px;box-shadow:inset 0 1px 0 var(--sep-strong)}
.fp-values>div{min-width:0;padding-left:16px;overflow:hidden;white-space:nowrap}
.fp-values dt{font:400 11px/16px var(--font);color:var(--ink-3)}
.fp-values dd{margin:0;font:500 13px/20px var(--mono);font-variant-numeric:tabular-nums;color:var(--ink-1)}
.fp .fc{position:static;display:block;background:none;-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none}
.fp .fc-say{padding:14px 16px;font:400 13px/20px var(--font);box-shadow:inset 0 1px 0 var(--sep-strong)}
.fp .fc-cell,.fp-drive{min-height:var(--row);box-shadow:inset 0 1px 0 var(--sep-soft)}.fp .fp-drive .fc-cell{box-shadow:none}
/* phones: the driver and what it shows first; the panel keeps the height it has with the full header, so what a slim header frees goes to the scene */
.is-compact .fp .fc{display:contents}.is-compact .fp .fc>*{flex:none}.is-compact .fp .fp-drive{order:1;position:sticky;bottom:0;z-index:1;background:var(--surface)}.is-compact .fp .fc-say{order:3;padding:12px 16px}.is-compact .fp-values{order:4}.is-compact .fp .fc-cell{order:5}.is-compact .fp .fp-drive .fc-cell{order:0}.is-compact .fp.has-steps .fp-drive{order:6;margin-top:auto}
.is-compact .fp .fp-icon{width:48px}.is-compact .fp-head,.is-compact .fp-title{padding-right:0}.is-compact .fp-title,.is-compact .fp .fp-title .fp-icon{height:var(--row)}
.is-below .has-panel .td-stage{right:0;bottom:calc(var(--fp-h) + var(--dock))}.is-below .has-panel .td-bar{right:0}
.is-below .fp{top:auto;bottom:var(--dock);left:0;width:auto;max-height:max(200px,calc(100svh - var(--fp-full) - var(--dock) - 204px));box-shadow:inset 0 1px 0 var(--sep-strong)}
.is-below .fp .fp-view{flex:none;min-height:0}.is-below .fp-view:not(.is-folded) .fp-art{flex:none;height:152px}
.td-cinema .fp{display:none}.td-cinema .has-panel .td-stage{right:0;bottom:0}`;
window.FigurePanel = function (host, { title = '', state, views, draw, legend, values }, { steps = [], notes, go, wake, reach = () => 1, loop = false }) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: PANEL_CSS })); host.classList.add('has-panel');
  const make = (tag, className, more = {}) => Object.assign(document.createElement(tag), { className, ...more }), el = make('aside', 'fp'), badge = make('span', 'fp-state'), head = make('div', 'fp-head'), { below } = window.FigureChrome(), named = window.FigureSteps(steps);
  const icon = (className, path, name, open, act) => { const b = make('button', 'fp-icon ' + className, { type: 'button', innerHTML: path }), show = on => b.setAttribute('aria-expanded', String(on)); b.set = on => { mover.move(() => { show(on); act(on); }); wake(); }; b.setAttribute('aria-label', name); show(open); b.addEventListener('click', e => { e.stopPropagation(); own = null; b.set(b.getAttribute('aria-expanded') !== 'true'); }); return b; }; let own = null; // how the views stood before a part was opened, until the learner folds one
  const mover = window.FigureMove(el, h => { if (below.matches) host.style.setProperty('--fp-h', h + 'px'); });
  el.setAttribute('aria-label', title); head.append(make('h2', '', { textContent: title, title }), badge); el.append(head);
  if (notes?.length) { const box = make('ul', 'fp-notes', { hidden: true }); box.append(...notes.map(n => make('li', '', { textContent: n }))); head.append(icon('', INFO, 'What is simplified', false, on => { box.hidden = !on; })); el.append(box); }
  const list = (views || (draw ? [{ draw }] : [])).map((v, i) => {
    const box = make('figure', 'fp-view'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), open = !below.matches || i === 0 && innerHeight >= 720, fold = on => { box.classList.toggle('is-folded', !on); el.classList.toggle('is-quiet', !el.querySelector('.fp-view:not(.is-folded)')); }, b = icon('fp-fold', '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6.2 4 4 4-4"/></svg>', 'Show ' + (v.title || title), open, fold);
    svg.setAttribute('class', 'fp-art'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', v.title || title);
    if (v.title) { const row = make('figcaption', 'fp-title'); row.append(make('span', '', { textContent: v.title }), b); box.append(row); row.addEventListener('click', () => b.click()); } else { head.append(b); head.addEventListener('click', e => { if (!e.target.closest('button')) b.click(); }); } // a single view folds by the title of the panel
    box.append(svg); el.append(box); fold(open); return { svg, draw: v.draw, name: v.title || title, pen: Plane.on(svg), fold: b.set, open: () => b.getAttribute('aria-expanded') === 'true' };
  });
  if (legend) { const ul = make('ul', 'fp-legend'); for (const c in legend) { const li = make('li', '', { textContent: legend[c] }), i = make('i', ''); i.style.background = Plane.mix(c, c); li.prepend(i); ul.append(li); } el.append(ul); }
  const table = make('dl', 'fp-values'), drive = make('div', 'fp-drive'); if (values) el.append(table);
  let last = '', cols = 0; host.append(el); const header = document.querySelector('.stage-header');
  const place = () => { const set = (k, v) => host.style.setProperty(k, v + 'px'); set('--fp-full', parseFloat(room.full)); set('--fp-top', window.FigureHead()); if (!mover.busy()) set('--fp-h', el.offsetHeight); }, watch = new ResizeObserver(place);
  place(); watch.observe(el); if (header) watch.observe(header);
  let step = null, marks = [], wide = 0;
  return { el, views: list, still: false, room: mover.room, move: f => below.matches ? mover.move(f) : f(),
    /* A part is open: its row stands on top, the views fold to their titles and come back afterwards. */
    part(on) { if (on && !own) { const was = list.map(k => k.open()); list.forEach(k => k.fold(false)); own = was; } else if (!on && own) { own.forEach((o, i) => list[i].fold(o)); own = null; } },
    /* The driver: Run in the first column, the rest one slider with its name and its value inside. */
    driver(label, run, slide) {
      const b = run ? make('button', 'fp-run', { type: 'button', textContent: 'Run' }) : null, cell = slide ? slider(label, { min: 0, max: 100, step: 'any', value: 0 }) : null; drive.classList.toggle('no-run', !b); drive.append(...[b, cell?.el].filter(Boolean));
      if (named.length > 1) { step = window.FigureStepper(go); marks = cell.marks(named.map(s => s.at)); drive.append(step.el); el.classList.add('has-steps'); }
      return { run: b, input: cell?.input, out: cell?.out };
    },
    /* The rest of the interface moves in. A sequence is always the lowest row: every other slider and choice stands above it. */
    fill(strip) { const say = strip?.querySelector('.fc-say'), own = drive.children.length ? [drive] : []; if (step && strip) strip.append(drive); else if (say) say.after(...own); else if (strip) strip.prepend(...own); else el.append(...own); },
    /* Everything follows from the same values and q as the scene. True while something still moves. */
    update(v, q, t) {
      const sizes = list.map(k => [k.svg.clientWidth, k.svg.clientHeight]), key = JSON.stringify([v, q, t, sizes]); if (key === last) return false; last = key;
      const end = reach(), now = step ? step.set(named, q, end, loop) : named.filter(s => s.at <= q + 1e-4).pop(); badge.textContent = state ? state(v, q) : now?.name || ''; [...marks].forEach((m, i) => m.classList.toggle('is-off', named[i].at > end + 1e-4));
      if (values) {
        const rows = values(v, q); if (table.children.length !== rows.length) { table.replaceChildren(...rows.map(() => { const d = make('div', ''); d.append(make('dt', ''), make('dd', '')); return d; })); cols = rows.length > 4 ? 3 : rows.length; }
        rows.forEach(([name, value], i) => { const [dt, dd] = table.children[i].children; if (dt.textContent !== name) dt.textContent = name; dd.textContent = value; });
        const set = () => { table.style.gridTemplateColumns = `repeat(${cols},1fr)`; }; set(); while (cols > 1 && [...table.children].some(d => d.scrollWidth > d.clientWidth)) { cols = cols === 4 ? 2 : cols - 1; set(); }
      }
      // The longest sentence of the steps has its room from the start; one that comes as a surprise makes room once.
      const say = el.querySelector('.fc-say'); if (say?.clientWidth) { if (say.clientWidth !== wide) { wide = say.clientWidth; const was = say.textContent; say.style.minHeight = ''; for (const k of steps) { say.textContent = k.label || ''; say.style.minHeight = say.offsetHeight + 'px'; } say.textContent = was; } if (say.offsetHeight > (parseFloat(say.style.minHeight) || 0)) { const h = say.offsetHeight; this.move(() => { say.style.minHeight = h + 'px'; }); } }
      let busy = false; list.forEach((k, i) => { if (sizes[i][1] && k.pen.draw(...sizes[i], t, p => k.draw(p, v, q), this.still)) busy = true; }); if (busy) last = ''; return busy;
    } };
};
})();
