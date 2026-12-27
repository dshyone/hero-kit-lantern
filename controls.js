// Control panel for the lantern. Only loaded with ?tune in the address.
import { defaults } from './lantern/lantern.js';

const pct = (min, max) => ({ min, max, step: 1, unit: '%', scale: 100 });
const num = (min, max, step, unit = '') => ({ min, max, step, unit, scale: 1 });
// [setting, label, control]. A leading @ is stored separately for phone and desktop.
const GROUPS = [
  ['Position and size', [
    ['@x', 'Across the page', num(0, 100, .5, '%')],
    ['@hook', 'Hang from', { ...num(0, 80, .5, '%'), tip: '0 = top' }],
    ['@rope', 'Rope length', { ...pct(0, 300), px: 'rope' }],
    ['@size', 'Lantern size', { ...pct(30, 200), px: 'height' }],
    ['turn', 'Turn', num(-180, 180, 1, '°')],
  ]],
  ['Rope', [
    ['ropeWidth', 'Thickness', num(.5, 12, .5, 'px')],
    ['ropeDay', 'Colour when out', 'color'],
    ['ropeNight', 'Colour when lit', 'color'],
  ]],
  ['Lantern body', [
    ['paint', 'Paint', 'color', '#2f6397'],
    ['shine', 'Polish', pct(0, 100)],
    ['bodyDay', 'Brightness when out', pct(20, 250)],
    ['bodyNight', 'Brightness when lit', pct(0, 400)],
    ['glass', 'Glass', pct(0, 200)],
    ['soot', 'Soot on the glass', pct(0, 220)],
  ]],
  ['Flame', [
    ['flameHeight', 'Height', pct(40, 125)],
    ['flameWidth', 'Width', pct(40, 180)],
    ['flameColor', 'Colour', 'color'],
    ['halo', 'Glow inside the glass', pct(0, 300)],
    ['flicker', 'Flicker', pct(0, 200)],
    ['flickerSpeed', 'Flicker speed', pct(10, 300)],
  ], true],
  ['Light on the page', [
    ['reach', 'Reach', num(60, 1100, 10, 'px')],
    ['falloff', 'Fade to dark', num(.4, 3, .05)],
    ['floor', 'Brightness far away', pct(5, 90)],
    ['warmth', 'Warm glow', pct(0, 100)],
    ['frameShadow', 'Shadow of the frame', pct(0, 200)],
    ['shadows', 'Text shadows', pct(0, 300)],
  ], true],
  ['Movement and timing', [
    ['swingSpeed', 'Swing speed', pct(30, 250)],
    ['drag', 'Settles', { ...num(.1, 5, .05), tip: 'Higher stops sooner' }],
    ['scrollSwing', 'Swing from scrolling', pct(0, 300)],
    ['duration', 'Time to light', num(100, 4000, 50, 'ms')],
    ['offDuration', 'Time to go out', num(100, 4000, 20, 'ms')],
  ]],
  ['Label', [
    ['label', 'Show label', 'check'],
    ['labelOff', 'Text when out', 'text'],
    ['labelOn', 'Text when lit', 'text'],
    ['labelSize', 'Text size', num(10, 40, 1, 'px')],
    ['labelGap', 'Distance from lantern', num(-20, 80, 1, 'px')],
  ]],
];
const KEY = 'hero-kit-lantern-tune';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const merge = (a, b) => ({ ...a, ...b, desktop: { ...a.desktop, ...b.desktop }, phone: { ...a.phone, ...b.phone } });

export function savedSettings() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }

export function mountControls(lantern, page) {
  const base = merge(defaults, page), rows = [];
  let mine = savedSettings(), undo = null;
  const css = el('link', { rel: 'stylesheet', href: 'controls.css' }); document.head.append(css);

  const split = k => k[0] === '@' ? [lantern.device, k.slice(1)] : [null, k];
  const read = (o, k) => { const [d, n] = split(k); return d ? o[d]?.[n] : o[n]; };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch {} };
  function write(k, value) {
    const [d, n] = split(k); undo = null; resetAll.textContent = 'Reset all';
    if (d) { mine[d] = { ...mine[d], [n]: value }; lantern.set({ [d]: { [n]: value } }); }
    else { mine[n] = value; lantern.set({ [n]: value }); }
    save(); refresh();
  }
  function restore(k) {
    const [d, n] = split(k); write(k, read(base, k));
    if (d) delete mine[d][n]; else delete mine[n];
    save(); refresh();
  }

  function row([k, label, type, fallback]) {
    const id = 'tune-' + k.replace('@', ''), name = el('label', { htmlFor: id, textContent: label });
    const reset = el('button', { type: 'button', className: 'ctl-reset', textContent: 'Reset', onclick: () => { restore(k); first.focus(); } });
    reset.setAttribute('aria-label', `Reset ${label.toLowerCase()}`);
    const div = el('div', { className: 'ctl-row' }); let first, show;
    if (typeof type === 'object') {
      const s = type.scale, attrs = { min: type.min, max: type.max, step: type.step };
      const range = first = el('input', { type: 'range', id, ...attrs });
      const box = el('input', { type: 'number', ...attrs, inputMode: 'decimal' }); box.setAttribute('aria-label', `${label}, exact value`);
      const px = el('small');
      range.oninput = () => write(k, +range.value / s);
      // Typed values apply once finished, kept inside the range.
      box.onchange = () => { if (box.value !== '') write(k, Math.min(type.max, Math.max(type.min, +box.value)) / s); refresh(); };
      show = v => {
        const n = +(v * s).toFixed(2); range.value = n; if (document.activeElement !== box || +box.value !== n) box.value = n;
        px.textContent = type.px ? `${Math.round(lantern.box[type.px])}px` : type.tip || '';
      };
      name.append(' ', px);
      div.append(name, reset, el('span', { className: 'ctl-num' }, box, type.unit), range);
    } else {
      const input = first = el('input', { id, type: type === 'check' ? 'checkbox' : type, autocomplete: 'off', spellcheck: false });
      const prop = type === 'check' ? 'checked' : 'value';
      input.oninput = () => write(k, input[prop]);
      show = v => { v ??= fallback; if (input[prop] !== v) input[prop] = v; };
      div.append(name, reset, input); div.classList.add('ctl-' + type);
    }
    rows.push({ k, show, reset }); return div;
  }

  const light = el('button', { type: 'button', onclick: () => lantern.toggle() });
  const push = el('button', { type: 'button', textContent: 'Push it', onclick: () => lantern.push() });
  const side = el('button', { type: 'button', className: 'ctl-side', textContent: 'Move panel', onclick: () => panel.classList.toggle('right') });
  const resetAll = el('button', { type: 'button', textContent: 'Reset all', onclick: () => {
    const next = undo ? undo : {}, was = undo ? null : mine;
    lantern.set(merge(base, next)); mine = next; undo = was; save(); refresh();
    resetAll.textContent = undo ? 'Undo reset' : 'Reset all';
  } });
  const copy = el('button', { type: 'button', className: 'ctl-main', textContent: 'Copy settings', onclick: async () => {
    const all = merge(page, mine), text = 'export default ' + JSON.stringify(all, null, 2) + ';\n';
    try { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; }
    catch { copy.textContent = 'Could not copy'; }
    setTimeout(() => copy.textContent = 'Copy settings', 1500);
  } });
  const device = el('p', { className: 'ctl-note' });
  const body = el('form', { className: 'ctl-body', onsubmit: e => e.preventDefault() }, ...GROUPS.map(([title, items, litOnly], i) => {
    const d = el('details', { open: i === 0 }, el('summary', { textContent: title }));
    if (i === 0) d.append(device);
    if (litOnly) d.append(el('p', { className: 'ctl-note ctl-unlit', textContent: 'Light the lantern to see these.' }));
    d.append(...items.map(row)); return d;
  }));
  const panel = el('details', { className: 'ctl', open: true },
    el('summary', { textContent: 'Lantern controls' }),
    el('div', { className: 'ctl-bar' }, light, push, side), body, el('div', { className: 'ctl-bar' }, resetAll, copy));
  document.body.append(panel);

  function refresh() {
    const o = lantern.options;
    for (const { k, show, reset } of rows) { show(read(o, k)); reset.hidden = read(o, k) === read(base, k); }
    const phone = lantern.device === 'phone';
    device.textContent = phone ? 'Changing the phone layout. Widen the window for desktop.' : 'Changing the desktop layout. Phones keep their own.';
    light.textContent = lantern.lit ? 'Put it out' : 'Light it';
  }
  addEventListener('resize', refresh); refresh();
  return { refresh };
}
