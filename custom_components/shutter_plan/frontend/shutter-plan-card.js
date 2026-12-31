/* Shutter Card. German UI. */
const SP_DAYS = [['mon','Mo'],['tue','Di'],['wed','Mi'],['thu','Do'],['fri','Fr'],['sat','Sa'],['sun','So']];
const SP_GROUPS = [['week','Mo bis Fr',['mon','tue','wed','thu','fri']],['end','Sa und So',['sat','sun']]];
const SP_MODES = [['close','auto'],['midnight','zur Uhrzeit'],['position','nur bis %'],['manual','nur manuell']];
/* Outline of rectangles stacked in consecutive rows (top to bottom, each overlapping the one above), as a rounded SVG path. */
function spOutline(rs) {
  const pts = [[rs[0].l, rs[0].t]];
  rs.forEach((q, i) => {
    const n = rs[i + 1];
    pts.push([q.r, q.t], [q.r, q.b]);
    if (n) { const x = Math.min(q.r, n.r); pts.push([x, q.b], [x, n.t]); }
  });
  for (let i = rs.length - 1; i >= 0; i--) {
    const q = rs[i], u = rs[i - 1];
    pts.push([q.l, q.b], [q.l, q.t]);
    if (u) { const x = Math.max(q.l, u.l); pts.push([x, q.t], [x, u.b]); }
  }
  /* Drop repeated and collinear points. */
  let v = pts.filter((p, i) => { const o = pts[(i + pts.length - 1) % pts.length]; return Math.hypot(p[0] - o[0], p[1] - o[1]) > 0.01; });
  v = v.filter((p, i) => { const a = v[(i + v.length - 1) % v.length], c = v[(i + 1) % v.length]; return Math.abs((p[0] - a[0]) * (c[1] - p[1]) - (p[1] - a[1]) * (c[0] - p[0])) > 0.01; });
  const n = v.length, f = (x) => Math.round(x * 100) / 100, seg = [];
  for (let i = 0; i < n; i++) {
    const a = v[i], c = v[(i + 1) % n], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    seg.push({ len, dx: (c[0] - a[0]) / len, dy: (c[1] - a[1]) / len });
  }
  const corner = (i) => {
    const pi = seg[(i + n - 1) % n], po = seg[i], cross = pi.dx * po.dy - pi.dy * po.dx, cv = cross > 0;
    const r = Math.max(0, Math.min(cv ? 20 : 16, pi.len / 2, po.len / 2));
    const p = v[i];
    return { r, cv, a: [p[0] - pi.dx * r, p[1] - pi.dy * r], b: [p[0] + po.dx * r, p[1] + po.dy * r] };
  };
  const cs = v.map((_, i) => corner(i));
  let d = `M${f(cs[0].b[0])} ${f(cs[0].b[1])}`;
  for (let k = 1; k <= n; k++) {
    const c = cs[k % n];
    d += `L${f(c.a[0])} ${f(c.a[1])}A${f(c.r)} ${f(c.r)} 0 0 ${c.cv ? 1 : 0} ${f(c.b[0])} ${f(c.b[1])}`;
  }
  return d + 'Z';
}
const SP_DEFAULTS = { title: 'Rollläden', columns: 4, wide_cols: 0, fav_cols_wide: 0, floor_cols_wide: {}, controls: 'both', buttons: 'all', floors: [], highlight: [], order: [], floor_of: {}, types: {}, floor_place: 'panel', floor_show: 'both', safety: 'off', highlight_color: '#FFE8A2', safety_auto: false, highlight_always: false, highlight_strength: 50, click_head: false, click_floor: false, fav_place: 'top', fav_on_closed: true, fav_on_open: true, fav_floor_keep: true, fav_star: false, popup_extras: false, floor_flow: false, floor_break: {}, floor_order: [], floor_cols: {}, floor_color: {}, floor_tone: 'alt', floor_join: true, floor_right: {}, floor_lead: {}, safety_auto_mode: '', stages: false, fav_cols: 0, short: {}, show_icons: true, head_icon: '', icon_style: '3d-frei' };
const SP_VERSION = '0.24.0';
/* Windows per row: 1 to 8. A card from SP_WIDE px on counts as wide and may have its own number. */
const SP_NUMS = [1, 2, 3, 4, 5, 6, 7, 8], SP_WIDE = 480;
const spNum = (v, d) => (SP_NUMS.includes(Number(v)) ? Number(v) : d);
const SP_TONES = ['#9AC1E4', '#CCCCFF'];
const SP_FLOOR_COLORS = [['Blau', '#9AC1E4'], ['Lila', '#CCCCFF'], ['Gelb', '#FFE8A2'], ['Grün', '#C6E0B4'], ['Rosa', '#FFCCFF'], ['Orange', '#F8CBAD'], ['Türkis', '#CCFFFF'], ['Grau', '#EDEDED']];
/* Own floor order first (as saved), floors not listed keep their position after it. */
const spOrder = (floors, order = []) => { const r = (f) => { const i = order.indexOf(f.name); return i < 0 ? order.length : i; }; return floors.map((f, i) => [f, i]).sort((a, b) => r(a[0]) - r(b[0]) || a[1] - b[1]).map((x) => x[0]); };
const SP_PART = { morning: ['06:00','08:00'], evening: ['17:00','22:00'] };
const spEsc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* Shared with the other cards: names with own line break, symbol styles, fold triangle (right side, tip up = open). */
const spShy = (t) => t.replace(/([a-zäöüß]{3,})(zimmer|raum|keller|abgang|schrank|küche|haus|garten|boden|flur)/g, '$1&shy;$2');
const spLabel = (t) => spShy(spEsc(t)).split('|').map((p) => p.trim()).reduce((o, p, i, a) => (i === 0 ? p : `${o}${/[A-Za-zÄÖÜäöüß]$/.test(a[i - 1]) && /^[a-zäöüß]/.test(p) ? '-' : ''}<br>${p}`), '');
const spPlain = (t) => String(t || '').replace(/(.)?\s*\|\s*(.)?/g, (m, a, b) => `${a || ''}${a && b && /[A-Za-zÄÖÜäöüß]/.test(a) && /[a-zäöüß]/.test(b) ? '' : ' '}${b || ''}`).trim();
const SP_STYLES = [['3d-frei', '3D'], ['3d', '3D Sockel'], ['2d-frei', '2D'], ['2d', '2D Sockel'], ['icon-frei', 'Icon'], ['icon', 'Icon Sockel'], ['linie', 'Linie']];
const spStyle = (v, d = '3d-frei') => (SP_STYLES.some(([k]) => k === v) ? v : d);
// Symbol als HTML: farbiges Bild der Smart-Home-Icons in der gewählten Form, „Linie“ und Home-Assistant-Symbole als ha-icon
function spSymHtml(icon, style, cls, size = 22) {
  if (String(icon).startsWith('shi:')) {
    const n = icon.slice(4);
    if (style !== 'linie' && window.shiBild) {
      const alt = style === 'icon' ? 'icon-frei' : '';
      const u = window.shiBild(n, style) || (alt && window.shiBild(n, alt)) || window.shiBild(n, '3d-frei');
      if (u) return `<img class="${cls}" src="${u}" alt="" draggable="false">`;
    }
    const has = window.customIcons?.shi || window.shiBild;
    return `<span class="${cls} ln"><ha-icon icon="${has ? spEsc(icon) : 'mdi:window-shutter'}" style="--mdc-icon-size:${size}px"></ha-icon></span>`;
  }
  return `<span class="${cls} ln"><ha-icon icon="${spEsc(icon)}" style="--mdc-icon-size:${size}px"></ha-icon></span>`;
}

const spTri = (open) => `<svg class="tri" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="${open ? 'M7 14l5-5 5 5z' : 'M7 10l5 5 5-5z'}" fill="currentColor"/></svg>`;
/* Take over new HTML without rebuilding: unchanged elements stay, so nothing jumps, a running drag, the focus
   and the scroll position survive. Elements filled by script carry data-keep and are only replaced when its value changes. */
function spMorph(a, b) {
  const an = [...a.childNodes], bn = [...b.childNodes];
  bn.forEach((y, i) => {
    const x = an[i];
    if (!x) { a.appendChild(y); return; }
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { a.replaceChild(y, x); return; }
    if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; }
    if (x.getAttribute('data-keep') !== y.getAttribute('data-keep')) { a.replaceChild(y, x); return; }
    if (x.classList.contains('on') && x.matches('.swipe, .vs')) return; // slider under the finger
    for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
    for (const at of [...y.attributes]) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
    if (x.nodeName === 'INPUT') {
      if (x.type === 'checkbox') x.checked = y.hasAttribute('checked');
      else if (x.type === 'range' || x.getRootNode().activeElement !== x) { const v = y.getAttribute('value') ?? ''; if (x.value !== v) x.value = v; }
    }
    if (x.hasAttribute('data-keep')) return;
    spMorph(x, y);
  });
  for (let i = an.length - 1; i >= bn.length; i--) an[i].remove();
}
function spPatch(root, html, upright = false) {
  const t = document.createElement('template');
  t.innerHTML = html;
  t.content.querySelectorAll('input.sl, .range input').forEach((el) => (upright && el.closest('.tile.tight') ? spUprightWrap(el) : spSwipeWrap(el)));
  spMorph(root, t.content);
}
/* One listener per element, selector and event, although the elements stay over many renders. */
const spOn = (root, sel, ev, fn) => root.querySelectorAll(sel).forEach((el) => {
  const k = `${ev}|${sel}`, done = (el._on ??= new Set());
  if (done.has(k)) return;
  done.add(k);
  el.addEventListener(ev, (e) => { if (el.matches(sel)) fn(el, e); });
});

const spName = (hass, id) => hass.states[id]?.attributes.friendly_name || id;
const spFloor = (hass, id) => {
  const e = hass.entities?.[id];
  const area = hass.areas?.[e?.area_id || hass.devices?.[e?.device_id]?.area_id];
  const f = hass.floors?.[area?.floor_id];
  return f ? { name: f.name, level: f.level ?? 50 } : { name: 'Ohne Stockwerk', level: 99 };
};
const spByFloor = (hass, ids, over = {}) => {
  const map = new Map();
  ids.forEach((id) => {
    const set = Object.values(hass.floors || {}).find((x) => x.name === over[id]);
    const f = set ? { name: set.name, level: set.level ?? 50 } : spFloor(hass, id);
    if (!map.has(f.name)) map.set(f.name, { name: f.name, level: f.level, ids: [] });
    map.get(f.name).ids.push(id);
  });
  return [...map.values()].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
};

const spSort = (ids, order = []) => {
  const rank = (id) => (order.indexOf(id) + 1) || order.length + 1;
  return [...ids].sort((a, b) => rank(a) - rank(b));
};
/* Sliders react to a sideways swipe only, so scrolling or tapping never moves a shutter.
   The value changes relative to where it was; 'input' and 'change' fire as for a native slider. */
/* Upright slider beside upright buttons. Only a short hold on the knob grabs it,
   everywhere else the page scrolls. */
const spUprightWrap = (input) => {
  if (input.disabled) return;
  const box = document.createElement('span');
  box.className = 'vs';
  box.style.cssText = `--v:${input.value}%;--vn:${input.value}`;
  input.replaceWith(box);
  box.innerHTML = '<span class="tr"><i></i><b></b></span><span class="bub"></span>';
  box.append(input);
  input.hidden = true;
};
const spUpright = (box) => {
  if (box._b) return;
  box._b = true;
  const input = box.querySelector('input');
  const track = box.firstChild, knob = track.lastChild, bub = box.querySelector('.bub');
  const paint = () => {
    box.style.setProperty('--v', `${input.value}%`);
    box.style.setProperty('--vn', input.value);
    bub.textContent = start?.off ? 'Abbrechen' : `${input.value} %`;
    box.classList.toggle('off', !!start?.off);
  };
  let start = null, timer = null;
  paint();
  /* Follow the finger on the window, so leaving the small knob does not end the drag. */
  const move = (e) => {
    if (!start) return;
    if (!start.on) { if (Math.abs(e.clientY - start.y) > 8) end(); return; }
    const r = track.getBoundingClientRect();
    start.off = Math.abs(e.clientX - start.x) > SP_CANCEL || e.clientY < r.top - SP_CANCEL || e.clientY > r.bottom + SP_CANCEL;
    input.value = start.off ? start.v : Math.round(Math.max(0, Math.min(100, start.v + ((start.y - e.clientY) / Math.max(track.clientHeight, SP_SPAN)) * 100)));
    paint();
    input.dispatchEvent(new Event('input'));
  };
  const up = () => { if (start?.on) input.dispatchEvent(new Event(start.off ? 'cancel' : 'change')); end(); };
  const cancel = () => {
    if (start?.on) { input.value = start.v; paint(); input.dispatchEvent(new Event('input')); input.dispatchEvent(new Event('cancel')); }
    end();
  };
  const listen = (how) => [['pointermove', move], ['pointerup', up], ['pointercancel', cancel]].forEach(([t, f]) => window[how](t, f));
  const end = () => { clearTimeout(timer); box.classList.remove('on', 'off'); start = null; listen('removeEventListener'); };
  knob.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    start = { x: e.clientX, y: e.clientY, v: Number(input.value), on: false, off: false };
    listen('addEventListener');
    timer = setTimeout(() => { if (start) { start.on = true; box.classList.add('on'); paint(); } }, 100);
  });
  knob.addEventListener('contextmenu', (e) => e.preventDefault());
};
/* Sideways slider: grab it anywhere on the bar, the value moves relative to where it was.
   While dragging a bubble shows the value; pulling the finger well above or below the bar, or well past
   one of its ends, cancels (the bubble says so), coming back continues. */
const SP_CANCEL = 60;
/* Short sliders get at least this many pixels for 0 to 100 %, so one percent is about two pixels and easy to hit. */
const SP_SPAN = 200;
const spSwipeWrap = (input) => {
  if (input.disabled) return;
  const box = document.createElement('span');
  box.className = 'swipe';
  input.replaceWith(box);
  box.append(input);
  const bub = document.createElement('span');
  bub.className = 'bub';
  box.append(bub);
  input.style.pointerEvents = 'none';
};
const spSwipe = (box) => {
  if (box._b) return;
  box._b = true;
  const input = box.querySelector('input'), bub = box.querySelector('.bub');
  let start = null;
  const show = () => {
    const flip = input.dir === 'rtl';
    const v = Number(input.value), at = flip ? 100 - v : v;
    bub.style.left = `${at}%`;
    bub.textContent = start?.off ? 'Abbrechen' : `${v} %`;
    box.classList.toggle('off', !!start?.off);
  };
  const finish = () => { box.classList.remove('on', 'off'); start = null; };
  box.addEventListener('pointerdown', (e) => {
    start = { x: e.clientX, y: e.clientY, v: Number(input.value), on: false, off: false };
  });
  box.addEventListener('pointermove', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!start.on) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { start = null; return; }
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      start.on = true;
      start.x = e.clientX;
      box.setPointerCapture?.(e.pointerId);
      box.classList.add('on');
    }
    const r = box.getBoundingClientRect();
    start.off = Math.abs(e.clientY - start.y) > SP_CANCEL || e.clientX < r.left - SP_CANCEL || e.clientX > r.right + SP_CANCEL;
    input.value = start.off ? start.v : Math.round(Math.max(0, Math.min(100, start.v + ((input.dir === 'rtl' ? start.x - e.clientX : e.clientX - start.x) / Math.max(box.clientWidth, SP_SPAN)) * 100)));
    show();
    input.dispatchEvent(new Event('input'));
  });
  box.addEventListener('pointerup', () => {
    if (start?.on) input.dispatchEvent(new Event(start.off ? 'cancel' : 'change'));
    finish();
  });
  box.addEventListener('pointercancel', () => {
    if (start?.on) { input.value = start.v; input.dispatchEvent(new Event('input')); input.dispatchEvent(new Event('cancel')); }
    finish();
  });
};
/* A touch that scrolls (or stops a running scroll) must not press anything. */
const spCalm = (host, root) => {
  let start = null, moved = false, scrolled = 0;
  const onScroll = () => { scrolled = Date.now(); if (start) moved = true; };
  const nodes = [];
  for (let n = host; n; n = n.parentNode || n.host) nodes.push(n);
  nodes.push(window);
  nodes.forEach((n) => n.addEventListener('scroll', onScroll, { passive: true }));
  root.addEventListener('scroll', (e) => { if (!e.target.classList?.contains('wheel')) onScroll(); }, { capture: true, passive: true });
  root.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY }; moved = Date.now() - scrolled < 250; }, true);
  root.addEventListener('pointermove', (e) => { if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) moved = true; }, true);
  root.addEventListener('pointercancel', () => { moved = true; }, true);
  root.addEventListener('click', (e) => {
    const block = moved && e.detail !== 0;
    start = null;
    moved = false;
    if (block) { e.stopPropagation(); e.preventDefault(); }
  }, true);
};
/* Last known settings, so a rebuilt card or preview is never empty for a moment. */
const spCache = { data: null };
/* Rules changed in the editor wait here until Home Assistant saves the card. The card config carries only
   the token; the card on the dashboard that receives this token writes the rules to the integration.
   Cancelling the dialog never brings the token to the dashboard, so nothing is saved. */
let spDraft = null;
const spInDialog = (el) => { for (let n = el; n; n = n.parentNode || n.host) if (/dialog/i.test(n.localName || '')) return true; return false; };
const spClone = (v) => JSON.parse(JSON.stringify(v));
/* Only what the editor changed, on top of the current settings (someone else may have changed others meanwhile). */
const spMerge = (base, draft, now) => {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), out = {};
  ['enabled', 'auto_everyone', 'persons', 'notify', 'when', 'morning', 'evening'].forEach((k) => { if (draft[k] !== undefined && !same(base[k], draft[k])) out[k] = draft[k]; });
  if (!same(base.covers, draft.covers)) {
    out.covers = { ...now.covers };
    Object.keys({ ...base.covers, ...draft.covers }).forEach((id) => {
      if (same(base.covers[id], draft.covers[id])) return;
      if (draft.covers[id]) out.covers[id] = draft.covers[id]; else delete out.covers[id];
    });
  }
  return out;
};
const SP_COLORS_MORE = ['#F2F2F2', '#D9D9D9', '#BFBFBF', '#A6A6A6', '#808080', '#FFFFFF', '#FFF3B0', '#FFD54F', '#FFB300', '#FF8A65', '#E57373', '#81C784', '#4DD0E1', '#9575CD'];
/* Floors hidden in the top area; old configs listed the shown ones instead. */
const spHidden = (cfg, names) => cfg.floors_off ?? (cfg.floors?.length ? names.filter((n) => !cfg.floors.includes(n)) : []);
const SP_COLORS = ['#FFE8A2', '#FFC20D', '#FFFFCC', '#CC9900', '#EF8D4B', '#F8CBAD', '#FF9999', '#FFCCFF', '#CCCCFF', '#CCFFFF', '#BCDFCE', '#C6E0B4', '#9AC1E4', '#5B9BD5', '#8497B0', '#EDEDED'];
const spColor = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : '#FFE8A2');
const spHue = (h) => '#' + [0, 8, 4].map((n) => Math.round(255 * (0.75 - 0.25 * Math.max(-1, Math.min((n + h / 30) % 12 - 3, 9 - (n + h / 30) % 12, 1)))).toString(16).padStart(2, '0')).join('').toUpperCase();
/* Buttons that move a shutter; stop is never guarded. */
const SP_GUARDED = '[data-move], [data-auto], [data-svc]:not([data-svc="stop_cover"])';
const spMorning = (c) => c.morning || (c.open ? 'auto' : 'manual');
/* How the all/floor buttons and floor sliders treat a cover: none (normal), up/down/all (left out)
   or auto (exactly like its automation settings). Older settings: skip_all; partial (0.20.0) = auto. */
const spSkip = (c) => (c?.skip === 'partial' ? 'auto' : ['none', 'up', 'down', 'all', 'auto'].includes(c?.skip) ? c.skip : c?.skip_all ? 'all' : 'none');
/* What the buttons do with one cover in one direction: null (stays), 'full' or a partial target in %. */
const spBtn = (c, dir) => {
  const skip = spSkip(c);
  if (skip === 'all' || skip === dir) return null;
  if (skip !== 'auto') return 'full';
  const rule = dir === 'up' ? spMorning(c) : c.evening;
  if (rule === 'manual') return null;
  return rule === 'position' ? (dir === 'up' ? (c.morning_position ?? 50) : (c.position ?? 20)) : 'full';
};
/* Contact guard, same rules as in the integration: '' (free or no contact), 'open' (never lowered)
   or 'weak' (contact gone or battery low: only the own button lowers the cover). */
const spLocks = (c) => !!c?.contact && c.lock !== false;
/* Position of a contact: [state, short word, long text]. A window contact may also report tilted. */
const spContact = (hass, c) => {
  if (!c?.contact) return null;
  const s = hass.states[c.contact], kind = s?.attributes.device_class, what = kind === 'door' ? 'Tür' : kind === 'window' ? 'Fenster' : 'Kontakt';
  if (!s || !['on', 'off'].includes(s.state)) return ['none', '?', 'Kontakt fehlt'];
  if (s.state === 'off') return ['shut', 'zu', `${what} zu`];
  const dev = hass.entities?.[c.contact]?.device_id;
  const tilt = dev && Object.values(hass.entities).some((e) => e.device_id === dev && hass.states[e.entity_id]?.state === 'tilted');
  return tilt ? ['tilt', 'gekippt', `${what} gekippt`] : ['open', 'offen', `${what} offen`];
};
const spGuard = (hass, c) => {
  if (!spLocks(c)) return '';
  const s = hass.states[c.contact]?.state;
  if (s === 'on') return 'open';
  if (s !== 'off') return 'weak';
  const dev = hass.entities?.[c.contact]?.device_id;
  if (!dev) return '';
  const bat = Object.values(hass.entities).filter((e) => e.device_id === dev && hass.states[e.entity_id]?.attributes.device_class === 'battery').map((e) => e.entity_id);
  const flag = bat.filter((id) => id.startsWith('binary_sensor.') && ['on', 'off'].includes(hass.states[id].state)).pop();
  if (flag) return hass.states[flag].state === 'on' ? 'weak' : '';
  return bat.some((id) => id.startsWith('sensor.') && parseFloat(hass.states[id].state) <= 10) ? 'weak' : '';
};
/* Short and long text for a guard state. */
const spGuardText = (hass, c, g) => {
  const kind = hass.states[c.contact]?.attributes.device_class, what = kind === 'door' ? 'Tür' : kind === 'window' ? 'Fenster' : 'Kontakt';
  if (g === 'open') return [`${what} offen`, 'Runter ist gesperrt.'];
  return [`${what}kontakt prüfen`.replace('Kontaktkontakt', 'Kontakt'), 'Kontakt nicht erreichbar oder Batterie schwach: Runter nur mit den Tasten dieses Fensters.'];
};
/* Favorite stays visible while folded; older settings decided this card-wide (fav_on_closed, highlight_always). */
const spKeep = (cfg, covers, id) => {
  if (Array.isArray(cfg.fav_hidden)) return !cfg.fav_hidden.includes(id);
  const fav = !!covers[id]?.favorite, old = (cfg.highlight || []).includes(id);
  return (fav && cfg.fav_on_closed !== false) || (old && !!cfg.highlight_always);
};
/* Same switch, named after where the favorites stand. */
const spKeepLabel = (cfg) => (cfg.fav_place === 'floor' ? 'Zugeklappt sichtbar' : 'Im Favoritenbereich');
/* What a tap on the header folds: nothing, the favorites area or everything below (default).
   Older settings (stages, click_head) are replaced by this choice. */
const spHead = (cfg) => (['none', 'favs', 'all'].includes(cfg.head_tap) ? cfg.head_tap : 'all');
const SP_SKIPS = [['none', 'Normal'], ['up', 'Nicht hoch'], ['down', 'Nicht runter'], ['all', 'Nie'], ['auto', 'Wie Auto']];
const spShort = (name) => name.replace(/^(Rollo|Rollladen)\s+/i, '');

/* Endless scroll wheel (hours, minutes): the numbers repeat, at rest it jumps back to the middle copy unnoticed. */
function spWheel(el, count, value, onChange) {
  const copies = Math.max(5, Math.ceil(200 / count) | 1), mid = Math.floor(copies / 2), row = 36;
  el.innerHTML = [...Array(count * copies)].map((_, i) => `<button type="button" data-n="${i % count}">${String(i % count).padStart(2, '0')}</button>`).join('');
  let cur = value, timer = null;
  const mark = (n) => { el.querySelectorAll('.sel').forEach((b) => b.classList.remove('sel')); for (let k = 0; k < copies; k++) el.children[k * count + n]?.classList.add('sel'); };
  const here = () => Math.round(el.scrollTop / row);
  const park = (n) => { el.scrollTop = (mid * count + n) * row; };
  park(value);
  mark(value);
  el.addEventListener('scroll', () => {
    const n = ((here() % count) + count) % count;
    if (n !== cur) { cur = n; mark(n); onChange(n); }
    clearTimeout(timer);
    timer = setTimeout(() => { if (Math.floor(here() / count) !== mid) park(n); }, 140);
  });
  [...el.children].forEach((b, i) => b.addEventListener('click', (e) => { e.stopPropagation(); el.scrollTo({ top: i * row, behavior: 'smooth' }); }));
}

/* Scroll wheel for a number with a natural end (percent): stops at both ends, no repeat. */
function spWheelN(el, min, max, value, onChange) {
  const row = 36, count = max - min + 1;
  el.innerHTML = [...Array(count)].map((_, i) => `<button type="button" data-n="${min + i}">${min + i}</button>`).join('');
  let cur = value;
  const mark = (n) => { el.querySelector('.sel')?.classList.remove('sel'); el.children[n - min]?.classList.add('sel'); };
  el.scrollTop = (value - min) * row;
  mark(value);
  el.addEventListener('scroll', () => {
    const n = Math.max(min, Math.min(max, min + Math.round(el.scrollTop / row)));
    if (n !== cur) { cur = n; mark(n); onChange(n); }
  });
  [...el.children].forEach((b, i) => b.addEventListener('click', (e) => { e.stopPropagation(); el.scrollTo({ top: i * row, behavior: 'smooth' }); }));
  /* Typed or set from outside: move the wheel without calling onChange. */
  el.set = (n) => { cur = n; mark(n); el.scrollTop = (n - min) * row; };
}
/* Percent entry shared by card popup and editor: wheel and free number field, both stay in step. */
const spPctPanel = (w, cls) => `<div class="${cls}" role="dialog" aria-label="${spEsc(w.label)}"><div class="ph"><b>${spEsc(w.label)}</b><button class="x" data-pcancel aria-label="abbrechen">&times;</button></div>
  <div class="pnum"><input type="text" inputmode="numeric" maxlength="3" value="${w.value}" data-pnum autocomplete="off" aria-label="Prozent"><span>%</span></div>
  <div class="wheels pw"><div class="wheel" data-keep="${spEsc(w.key)}" data-pwheel aria-label="Prozent"></div></div><button class="xd" data-pdone>Fertig</button></div>`;
/* Wire wheel and number field inside a rendered panel; returns nothing, keeps w.value current. */
const spPctBind = (root, w) => {
  const wheel = root.querySelector('[data-pwheel]'), num = root.querySelector('[data-pnum]');
  if (!wheel || !num) return;
  spWheelN(wheel, 0, 100, Number(w.value), (n) => { w.value = n; num.value = String(n); });
  num.addEventListener('input', () => {
    const digits = num.value.replace(/\D/g, '').slice(0, 3);
    if (digits !== num.value) num.value = digits;
    if (digits === '') return;
    const n = Math.max(0, Math.min(100, Number(digits)));
    if (n !== Number(digits)) num.value = String(n);
    w.value = n;
    wheel.set(n);
  });
  num.addEventListener('change', () => { num.value = String(w.value); });
  num.addEventListener('keydown', (e) => { if (e.key === 'Enter') root.querySelector('[data-pdone]')?.click(); });
};

/* Set one end of a time window; if it passes the other end, that one moves one hour away. */
const spWindowFix = (old, i, value) => {
  const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const txt = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  if (!value) return [...old];
  const w = [...old];
  w[i] = txt(Math.max(i ? 2 : 1, Math.min(i ? 1439 : 1438, min(value))));
  if (min(w[0]) >= min(w[1])) w[1 - i] = txt(i ? Math.max(1, min(w[1]) - 60) : Math.min(1439, min(w[0]) + 60));
  return w;
};

/* Isometric windows and doors; the shutter follows the position (100 = open). */
const SP_TYPES = { single: ['Einflügelig', 48, 82, 1], double: ['Zweiflügelig', 70, 86, 2], small: ['Klein', 52, 52, 1], door: ['Balkontür', 46, 108, 1], patio: ['Terrassentür', 72, 100, 2] };
const spType = (cfg, id, name) => cfg?.types?.[id] || (/tür|door/i.test(name) ? 'door' : 'double');
function spWindow(pos, type = 'double') {
  const [, w, h, wings] = SP_TYPES[type] || SP_TYPES.double;
  const tall = type === 'door' || type === 'patio';
  const x0 = (106 - w - 12) / 2 + 3, y0 = (142 - h - w / 2) / 2 + 3;
  const P = (x, y) => [x0 + x, y0 + y + x * 0.5];
  const poly = (pts, fill, extra = '') => `<polygon points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="${fill}" ${extra}/>`;
  const face = (a, b, c, d, fill, extra) => poly([P(a,b), P(c,b), P(c,d), P(a,d)], fill, extra);
  const sh = (q) => [q[0] + 12, q[1] - 6], off = (q) => [q[0] - 5, q[1] + 2.5];
  const foot = P(w / 2 + 6, h);
  let s = `<ellipse cx="${foot[0]}" cy="${foot[1] + 5}" rx="${w / 2 + 9}" ry="7" fill="#000" opacity=".13"/>` +
    poly([P(0,0), P(w,0), sh(P(w,0)), sh(P(0,0))], '#fff') + poly([P(w,0), P(w,h), sh(P(w,h)), sh(P(w,0))], '#C9CDD6') +
    face(0,0,w,h,'#ECEEF3');
  const top = 10, bottom = h - (tall ? 3 : 6), wing = (w - 14) / wings;
  for (let i = 0; i < wings; i++) {
    const l = 7 + i * wing + (i ? 1.5 : 0), r = 7 + (i + 1) * wing - (i < wings - 1 ? 1.5 : 0);
    if (type === 'door') {
      // Glass door leaf: slim frame, full glazing and a lever handle.
      s += face(l, top, r, bottom, '#D5D8E0') + face(l + 4, top + 4, r - 4, bottom - 9, 'url(#spg)') +
        poly([P(l + 7, bottom - 9), P(l + 16, top + 4), P(l + 22, top + 4), P(l + 13, bottom - 9)], '#fff', 'opacity=".28"') +
        face(r - 9, h * 0.54, r - 1.5, h * 0.54 + 2.4, '#5F6779') + face(r - 4, h * 0.52, r - 1.5, h * 0.6, '#5F6779');
    } else {
      s += face(l, top, r, bottom, 'url(#spg)') + poly([P(l + wing * 0.15, bottom), P(l + wing * 0.55, top), P(l + wing * 0.8, top), P(l + wing * 0.4, bottom)], '#fff', 'opacity=".25"');
      const hx = i ? l + 2 : r - 4;
      if (type !== 'small') s += face(hx, h * 0.52, hx + 2, h * 0.52 + 9, '#fff');
    }
  }
  if (tall) s += face(0, h - 3, w, h, '#8497B0');
  const c = (bottom - top) * (100 - pos) / 100;
  if (c > 0) {
    s += face(7,top,w - 7,top + c,'#E3E6F5');
    for (let y = top + 5; y < top + c - 2; y += 6) s += face(7,y,w - 7,y + 1.3,'#AFB4C6');
    s += face(7,Math.max(top, top + c - 3),w - 7,top + c,'#8497B0');
  }
  const a = P(3,0), b = P(w - 3,0), cc = P(w - 3,11), d = P(3,11);
  s += poly([a, b, off(b), off(a)], '#D5D8E0') + poly([off(b), b, cc, off(cc)], '#7F879B') + poly([off(a), off(b), off(cc), off(d)], '#AEB4C2');
  return `<svg class="win" xmlns="http://www.w3.org/2000/svg" viewBox="2 -2 106 148"><defs><linearGradient id="spg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CCFFFF"/><stop offset="1" stop-color="#5B9BD5"/></linearGradient></defs>${s}</svg>`;
}

const spIcon = (t, size = 18) => {
  const body = {
    up: '<path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    down: '<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor"/>',
    moon: '<path d="M10 3a9 9 0 1 0 11 12A8 8 0 0 1 10 3z" fill="currentColor"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
    lock: '<path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="4.5" y="10.5" width="15" height="11" rx="2.5" fill="currentColor"/>',
    hand: '<path d="M7 13V7a1.5 1.5 0 013 0V4a1.5 1.5 0 013 0v1a1.5 1.5 0 013 0v2a1.5 1.5 0 013 0v8a7 7 0 01-7 7c-3 0-5-2-8-7 1-2 2-1 3 0z" fill="currentColor"/>',
  }[t];
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24">${body}</svg>`;
};

class ShutterPlanCard extends HTMLElement {
  static getStubConfig() { return { title: 'Rollläden' }; }
  static getConfigElement() { return document.createElement('shutter-plan-card-editor'); }

  setConfig(config) {
    if (this._config && this.shadowRoot) {
      /* Repeated setConfig means an open editor: keep the preview from shrinking and shoving the dialog. */
      this._minH = Math.max(this._minH || 0, this.offsetHeight);
      this.style.minHeight = `${this._minH}px`;
    }
    if (this._config?.title !== config?.title) this._shutS = undefined;
    this._config = { ...SP_DEFAULTS, ...config };
    if (this._config.safety === 'both') this._config.safety = 'either';
    if (this._open === undefined) {
      try { this._open = localStorage.getItem(this._openKey()) === '1'; } catch (e) { this._open = false; }
      try { this._mini = localStorage.getItem(this._miniKey()) === '1'; } catch (e) { this._mini = false; }
      try { this._favHid = localStorage.getItem(this._favKey()) === '1'; } catch (e) { this._favHid = false; }
    }
    if (this._data) this._render();
    this._commit();
  }
  /* Open or closed is remembered on this device only. */
  _openKey() { return `shutter-plan-open:${this._config.title}`; }
  _miniKey() { return `shutter-plan-mini:${this._config.title}`; }
  _favKey() { return `shutter-plan-favs:${this._config.title}`; }
  /* Header tap folds the favorites area or everything below, as chosen; the next tap brings back what was there.
     The arrow at "Einzelne Fenster" only folds the floors, never the favorites. */
  _isMini() { return spHead(this._config) === 'all' && !!this._mini; }
  _favsHidden() { return spHead(this._config) === 'favs' && !!this._favHid; }
  getCardSize() { return this._isMini() ? 2 : this._open ? 10 : 3; }
  /* Per-device: collapsed floors. Favorites live in the integration, shared by all devices. */
  _store(key) { try { const v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  _keep(key, list) { try { localStorage.setItem(key, JSON.stringify(list)); } catch (e) { /* storage blocked */ } }
  _shut() { return (this._shutS ??= this._store(`shutter-plan-floors:${this._config.title}`)); }
  /* Favorites are highlighted; windows highlighted with older versions count as favorites until the editor moves them over. */
  _favs() {
    const covers = this._data?.covers || {}, old = this._config.highlight || [];
    return new Set(Object.keys(covers).filter((id) => covers[id].favorite || old.includes(id)));
  }
  /* Favorite shown while the card or its floor is folded. Older settings: card-wide switches. */
  _keepShown(id) { return spKeep(this._config, this._data.covers, id); }
  _toggleOpen() {
    this._open = !this._open;
    this._mini = false;
    try { localStorage.setItem(this._openKey(), this._open ? '1' : '0'); localStorage.setItem(this._miniKey(), '0'); } catch (e) { /* storage blocked */ }
    this._render();
  }
  _toggleMini() {
    if (spHead(this._config) === 'favs') this._favHid = !this._favHid;
    else this._mini = !this._mini;
    try { localStorage.setItem(this._miniKey(), this._mini ? '1' : '0'); localStorage.setItem(this._favKey(), this._favHid ? '1' : '0'); } catch (e) { /* storage blocked */ }
    this._render();
  }

  connectedCallback() {
    this._onData = (ev) => { this._use(spCache.data = ev.detail); this._render(); };
    this._onDraft = () => { if (this._data && spInDialog(this)) { this._use(this._data); this._render(); } };
    window.addEventListener('shutter-plan-data', this._onData);
    window.addEventListener('shutter-plan-draft', this._onDraft);
    this._onKey = (e) => { if (e.key !== 'Escape' || !this._popup) return; if (this._xw) this._xw = null; else { this._popup = null; this._xerr = ''; } this._render(); };
    window.addEventListener('keydown', this._onKey);
    this._commit();
    if (this._hass && this.shadowRoot) this._load();
    this._wro = new ResizeObserver(() => { if (this._data && this.offsetWidth && !this._dragging && this._layout() !== this._lay) this._render(); });
    this._wro.observe(this);
  }
  disconnectedCallback() { this._wro?.disconnect(); window.removeEventListener('keydown', this._onKey); window.removeEventListener('shutter-plan-data', this._onData); window.removeEventListener('shutter-plan-draft', this._onDraft); }

  /* The preview in the editor shows the unsaved rules, every other card the saved ones. */
  _use(data) { this._data = spDraft && spInDialog(this) ? spDraft.data : data; }
  /* Home Assistant has saved the card (its config with the token arrived on the dashboard): write the rules. */
  async _commit() {
    if (!spDraft || !this._hass || !this.isConnected || this._config?.rules !== spDraft.token || spInDialog(this)) return;
    const draft = spDraft;
    spDraft = null;
    try {
      const now = await this._hass.callWS({ type: 'shutter_plan/get' }), changes = spMerge(draft.base, draft.data, now);
      if (!Object.keys(changes).length) return;
      const data = await this._hass.callWS({ type: 'shutter_plan/save', ...changes });
      this._error = '';
      window.dispatchEvent(new CustomEvent('shutter-plan-data', { detail: data }));
    } catch (e) { this._error = 'Regeln nicht gespeichert: ' + (e.message || e.code); this._render(); }
  }
  /* In the preview a change belongs to the editor and waits for "Speichern" like all others. */
  _staged(changes) {
    if (!spInDialog(this)) return false;
    window.dispatchEvent(new CustomEvent('shutter-plan-stage', { detail: changes }));
    return true;
  }
  _stagedCover(id, change) { return this._staged({ covers: { ...this._data.covers, [id]: { ...this._data.covers[id], ...change } } }); }

  set hass(hass) {
    this._hass = hass;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
      spCalm(this, this.shadowRoot);
      if (spCache.data) { this._use(spCache.data); this._render(); }
      this._load();
      this._commit();
      return;
    }
    if (this._signature() !== this._sig && !this._dragging) this._render();
  }

  async _load() {
    try { this._use(spCache.data = await this._hass.callWS({ type: 'shutter_plan/get' })); this._error = ''; }
    catch (e) { this._error = e.message || 'Integration "Shutter Card" nicht eingerichtet'; }
    this._render();
  }

  _signature() {
    return JSON.stringify([this._hass.themes?.darkMode, [...(this._pending?.keys() || [])], Object.keys(this._data?.covers || {}).map((id) => [this._hass.states[id]?.state, this._hass.states[id]?.attributes.current_position, this._hass.states[id]?.last_updated, spGuard(this._hass, this._data.covers[id]), spContact(this._hass, this._data.covers[id])])]);
  }
  _pos(id) {
    const s = this._hass.states[id];
    return s?.attributes.current_position ?? (s?.state === 'closed' ? 0 : 100);
  }

  /* 'up' | 'down' while Home Assistant reports the cover moving. Right after a command, until
     Home Assistant reports anything about that cover (at most 5 s), the sent direction is shown. */
  _moving(id) {
    const s = this._hass.states[id];
    const p = this._pending?.get(id);
    if (p && (s?.last_updated !== p.stamp || Date.now() >= p.until)) this._pending.delete(id);
    if (s?.state === 'opening') return 'up';
    if (s?.state === 'closing') return 'down';
    return this._pending?.get(id)?.dir || '';
  }
  /* Show feedback at once, before the device reports that it moves. */
  _sent(ids, dir) {
    this._pending ??= new Map();
    ids.forEach((id) => {
      const pos = this._pos(id);
      if (dir === 'stop' || (dir === 'up' && pos >= 100) || (dir === 'down' && pos <= 0)) this._pending.delete(id);
      else this._pending.set(id, { dir, stamp: this._hass.states[id]?.last_updated, until: Date.now() + 5000 });
    });
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this._render(), 5100);
    this._render();
  }
  /* Covers an all/floor button moves in this direction. */
  /* Covers a button really moves: partial targets only towards their value, like the automation. */
  _targets(ids, dir) {
    return ids.filter((id) => {
      if (dir === 'down' && spGuard(this._hass, this._data.covers[id])) return false;
      const t = spBtn(this._data.covers[id], dir);
      return t === 'full' || (typeof t === 'number' && (dir === 'up' ? this._pos(id) < t : this._pos(id) > t));
    });
  }

  /* Covers with a contact: the integration checks it before anything moves. */
  async _drive(id, position, single) {
    const g = spGuard(this._hass, this._data.covers[id]), cur = this._pos(id), dir = position > cur ? 'up' : 'down';
    if (position !== cur && (dir === 'up' || !g || (g === 'weak' && single))) this._sent([id], dir); else this._render();
    try {
      const r = await this._hass.callWS({ type: 'shutter_plan/drive', entities: [id], position, single });
      if (r?.blocked?.length && this._pending?.delete(id)) this._render();
    } catch (e) { this._error = e.message || e.code; this._render(); }
  }

  _controls(id, kind) {
    const s = this._hass.states[id];
    const off = !s || s.state === 'unavailable' ? 'disabled' : '';
    if (kind === 'none') return '';
    const shut = spGuard(this._hass, this._data.covers[id]) === 'open';
    const buttons = `<div class="seg">${[['open_cover','up','hoch'], ['stop_cover','stop','stopp'], ['close_cover','down','runter']].map(([svc, icon, label]) =>
      `<button data-svc="${svc}" data-id="${id}" aria-label="${label}${shut && icon === 'down' ? ' (gesperrt)' : ''}" ${shut && icon === 'down' ? 'class="lock"' : ''} ${off}>${spIcon(icon, icon === 'stop' ? 16 : 18)}</button>`).join('')}</div>`;
    const canSet = (s?.attributes.supported_features ?? 0) & 4;
    const slider = canSet ? `<input class="sl" dir="rtl" type="range" min="0" max="100" value="${this._pos(id)}" style="--p:${this._pos(id)}%" data-slide="${id}" aria-label="Position" ${off}>` : '';
    return (kind !== 'buttons' ? slider : '') + (kind !== 'slider' ? buttons : '');
  }

  /* Short name of the card (| sets the line break), otherwise the name without "Rollo". */
  _nm(id, name) { return spLabel(this._config.short?.[id] || spShort(name)); }
  /* Two lines for the names of all tiles as soon as one of them needs it, so the buttons stay in line. */
  _twoLines(ids, cols) {
    const w = ((this.offsetWidth || 390) - 28) / cols - 12;
    return ids.some((id) => { const n = this._config.short?.[id] || spShort(spName(this._hass, id)); return n.includes('|') || n.length * 5.7 > w; });
  }

  /* Width of the card in px; wide switches back a little later than on, so a scroll bar never makes it flip. */
  _wideNow() { const w = this.offsetWidth || 390; this._wide = w >= SP_WIDE - (this._wide ? 20 : 0); return this._wide && spNum(this._config.wide_cols, 0) > 0; }
  _cols() { const n = spNum(this._config.columns, 4); return this._wideNow() ? spNum(this._config.wide_cols, n) : n; }
  /* Tight tiles from five per row on while a tile is narrow; from seven on a very narrow tile only has room for the buttons. */
  _tileW(k) { return ((this.offsetWidth || 390) - 28) / k; }
  _tight(k) { return k > 4 && this._tileW(k) < 76; }
  _slim(k) { return k > 6 && this._tileW(k) < 50; }
  _kind(k) { const c = this._config.controls; return c !== 'none' && this._slim(k) ? 'buttons' : c; }
  /* Everything in the layout that depends on the width; the card is only drawn again when this changes. */
  _layout() { return JSON.stringify([this._cols(), ...SP_NUMS.map((k) => [this._tight(k), this._slim(k)])]); }
  _tile(id, place = '', k = this._cols()) {
    const c = this._data.covers[id];
    const s = this._hass.states[id];
    const name = spName(this._hass, id);
    const pct = s?.attributes.current_position;
    const text = !s || s.state === 'unavailable' ? 'nicht erreichbar' : pct != null ? `${pct} %` : s.state === 'closed' ? 'zu' : 'offen';
    const mark = c.evening === 'midnight' ? `<mark class="m">${spIcon('moon', 9)}${c.time || '00:00'}</mark>`
      : c.evening === 'position' ? `<mark class="p">${c.position} %</mark>`
      : c.evening === 'manual' ? `<mark class="h" title="nur manuell">${spIcon('hand', 12)}</mark>` : '';
    const move = this._moving(id);
    const g = spGuard(this._hass, c), ct = spContact(this._hass, c);
    const chip = ct ? `<span class="cc ${ct[0]}" title="${spEsc(g ? spGuardText(this._hass, c, g)[1] : ct[2])}">${g ? spIcon('lock', 9) : ''}${this._tight(k) ? ct[1] : ct[2]}</span>` : '';
    const status = move ? `<b class="go">${move === 'up' ? '&#9650; öffnet' : move === 'down' ? '&#9660; schließt' : 'fährt'}</b>` : text;
    const fav = !!c.favorite;
    const star = !this._config.fav_star ? '' : `<button class="star ${fav ? 'on' : ''}" data-star="${id}" aria-pressed="${fav}" aria-label="${fav ? 'Favorit entfernen' : 'Als Favorit markieren'}">${spIcon('star', 13)}</button>`;
    return `<div class="tile ${this._tight(k) ? 'tight' : ''}${this._slim(k) ? ' slim' : ''} ${this._favSet?.has(id) ? 'hl' : ''} ${move ? 'mv' : ''}"${place ? ` style="${place}"` : ''}>${star}${mark}
      <button class="pic" data-pic="${id}" aria-label="${spEsc(name)}">${spWindow(this._pos(id), spType(this._config, id, name))}${chip}</button>
      <div class="nm" title="${spEsc(name)}"><span lang="de">${this._nm(id, name)}</span></div><div class="pc">${status}</div><div class="ctl">${this._controls(id, this._kind(k))}</div></div>`;
  }

  /* Flat one-line row, used wherever one or two windows share a line:
     name, state, slider and/or buttons like a floor row. */
  _flat(id, place = '') {
    const c = this._data.covers[id], s = this._hass.states[id], name = spName(this._hass, id), kind = this._config.controls;
    const pct = s?.attributes.current_position, move = this._moving(id), off = !s || s.state === 'unavailable';
    const text = off ? 'n. erreichbar' : pct != null ? `${pct} %` : s.state === 'closed' ? 'zu' : 'offen';
    /* State always readable: the number stays in narrow rows too (short form). Where a slider would be but
       has no room, a stripe like the slider without knob shows the position below the number. */
    const g = spGuard(this._hass, c), ct = spContact(this._hass, c);
    const canSet = (s?.attributes.supported_features ?? 0) & 4;
    const gauge = kind === 'both' && canSet && !off ? `<i class="gg" style="--p:${this._pos(id)}%" aria-hidden="true"></i>` : '';
    const status = (move ? `<b class="go">${move === 'up' ? '&#9650;' : move === 'down' ? '&#9660;' : '&#8230;'}</b>`
      : `<span class="lt">${text}</span><span class="sh">${off ? '&ndash;' : text}</span>`) + gauge;
    const fav = !!c.favorite;
    const star = !this._config.fav_star ? '' : `<button class="star ${fav ? 'on' : ''}" data-star="${id}" aria-pressed="${fav}" aria-label="${fav ? 'Favorit entfernen' : 'Als Favorit markieren'}">${spIcon('star', 13)}</button>`;
    return `<div class="fr ${kind === 'both' ? 'b' : kind === 'slider' ? 's' : ''} ${this._favSet?.has(id) ? 'hl' : ''} ${move ? 'mv' : ''}"${place ? ` style="${place}"` : ''}>${star}<button class="fn${ct ? ' two' : ''}" data-pic="${id}" title="${spEsc(name)}"><span lang="de">${this._nm(id, name)}</span>${ct ? `<small class="cs ${ct[0]}" title="${spEsc(g ? spGuardText(this._hass, c, g)[1] : ct[2])}">${g ? spIcon('lock', 9) : ''}<u class="lw">${ct[2]}</u><u class="sw2">${ct[1]}</u></small>` : ''}</button><span class="st" title="${spEsc(text)}">${status}</span>${this._controls(id, kind)}</div>`;
  }
  /* Flat rows only for one or two windows per line; from three on the tiles stay as before. */
  _frs(ids, k = this._cols()) { return `<div class="frs" style="--n:${k}">${ids.map((id) => this._flat(id)).join('')}</div>`; }

  /* Covers the floor slider may move: position support and not left out completely at the buttons. */
  _slidable(ids) {
    return ids.filter((id) => ((this._hass.states[id]?.attributes.supported_features ?? 0) & 4) && spSkip(this._data.covers[id]) !== 'all');
  }
  _fl(name) { return this._floors.find((f) => f.name === name) || { name, ids: Object.keys(this._data.covers) }; }

  _chev(f) { return `<span class="chev">${spTri(!this._shut().includes(f.name))}</span>`; }
  _floorBar(f, fold = false) {
    const n = spEsc(f.name), slide = this._slidable(f.ids);
    const avg = slide.length ? Math.round(slide.reduce((a, id) => a + this._pos(id), 0) / slide.length) : 0;
    const busy = f.ids.some((id) => this._moving(id));
    return `<div class="fb ${busy ? 'busy' : ''}" ${fold ? `data-ffold="${n}"` : ''}><h2>${n}</h2>
      ${slide.length ? `<input class="sl" dir="rtl" type="range" min="0" max="100" value="${avg}" style="--p:${avg}%" data-fslide="${n}" aria-label="${n} Position">` : '<span class="gap"></span>'}<div class="seg">
        <button data-move="up" data-floor="${n}" aria-label="${n} hoch">${spIcon('up')}</button>
        <button data-stop="${n}" aria-label="${n} stopp">${spIcon('stop', 16)}</button>
        <button data-move="down" data-floor="${n}" aria-label="${n} runter">${spIcon('down')}</button></div>${fold ? this._chev(f) : ''}</div>`;
  }

  /* One or two windows per line: flat rows everywhere in the card; from three on tiles. */
  _grid(ids, k = this._cols()) { if (k <= 2) return this._frs(ids, k); return `<div class="grid${this._tight(k) ? ' tg' : ''}" ${k !== this._cols() ? `style="--cols:${k}"` : ''}>${ids.map((id) => this._tile(id, '', k)).join('')}</div>`; }

  _render() {
    if (!this._hass || !this.shadowRoot || !this._config) return;
    /* While a time wheel is open nothing is rebuilt, so the wheel never jumps under the finger. */
    if (this._xw?.live) return;
    this._sig = this._signature();
    const root = this.shadowRoot, cfg = this._config, d = this._data;
    const keepScroll = root.querySelector('.pop')?.scrollTop || 0;
    const dark = this._hass.themes?.darkMode ?? true;
    const cols = this._cols(), wide = this._wideNow();
    this._lay = this._layout();
    const str = Math.max(0, Math.min(100, Number(cfg.highlight_strength ?? 50) || 0));
    let body = '';
    if (d) {
      const ids = Object.keys(d.covers);
      const floors = spOrder(spByFloor(this._hass, ids, cfg.floor_of).map((f) => ({ ...f, ids: spSort(f.ids, cfg.order) })), cfg.floor_order);
      const open = ids.filter((id) => this._pos(id) > 0).length;
      const moving = ids.filter((id) => this._moving(id)).length;
      const hidden = spHidden(cfg, floors.map((f) => f.name));
      const selected = floors.filter((f) => !hidden.includes(f.name));
      const inline = cfg.buttons === 'inline' || cfg.buttons === 'inline_slider';
      const all = { name: '*', ids };
      const bar = (id) => `<div class="seg mini"><button data-move="up" aria-label="Alle hoch">${spIcon('up')}</button><button data-stop="*" aria-label="Alle stopp">${spIcon('stop', 16)}</button><button data-move="down" aria-label="Alle runter">${spIcon('down')}</button></div>`;
      const top = inline ? (cfg.buttons === 'inline_slider' && this._slidable(ids).length ? `<div class="stack"><div class="fb"><h2>Alle</h2>${this._floorBar(all).match(/<input[^>]*>/)[0]}</div></div>` : '')
        : cfg.buttons === 'floors'
        ? (selected.length ? `<div class="stack">${selected.map((f) => this._floorBar(f)).join('')}</div>` : '')
        : `<div class="all"><button class="up" data-move="up">${spIcon('up')} Alle hoch</button><button class="dn" data-move="down">${spIcon('down')} Alle runter</button></div>`;
      const flowOn = !!cfg.floor_flow;
      const gathered = cfg.floor_place === 'top' || flowOn;
      const bars = gathered && selected.length && (cfg.floor_show === 'both' || (cfg.floor_show === 'open') === !!this._open)
        ? `<div class="stack">${selected.map((f) => this._floorBar(f)).join('')}</div>` : '';
      const above = gathered ? (cfg.buttons === 'floors' ? '' : top) + bars : (this._open && cfg.buttons === 'floors' ? '' : top);
      /* Favorites (always highlighted): at the very top (only those switched on for the favorites area,
         the others are highlighted in their floor) or first in their floor. */
      /* Folded floors only count while folding floors is switched on; otherwise every floor is open. */
      const favs = this._favSet = this._favs(), shut = cfg.click_floor ? this._shut() : [];
      const kept = new Set([...favs].filter((id) => this._keepShown(id)));
      const favK = spNum(wide ? cfg.fav_cols_wide : cfg.fav_cols, cols);
      /* Favorites area: every favorite switched on for it, whether the single windows are open or not. */
      const topIds = cfg.fav_place === 'floor' ? [] : [...kept];
      const favTop = topIds.length ? `<div class="favs">${this._grid(spSort(topIds, cfg.order), favK)}</div>` : '';
      const floorFav = favs.size > 0 && cfg.fav_place === 'floor';
      const idsOf = (f, only) => {
        const mine = f.ids.filter((id) => favs.has(id)), closed = shut.includes(f.name) && !only;
        return only ? mine.filter((id) => kept.has(id)) : closed ? (floorFav && cfg.fav_floor_keep ? mine.filter((id) => kept.has(id)) : []) : floorFav ? [...mine, ...f.ids.filter((id) => !favs.has(id))] : f.ids;
      };
      const kOf = (name) => spNum((wide ? cfg.floor_cols_wide : cfg.floor_cols)?.[name], cols);
      const section = (f, only) => {
        const ids = idsOf(f, only), tint = cfg.floor_color?.[f.name];
        /* Every floor (open or folded) heads with the same compact bar: name, slider, up, stop, down,
           so folding a floor never changes the height of its head. */
        const bar = !only ? this._floorBar(f, cfg.click_floor) : gathered ? `<div class="fb" ${cfg.click_floor && !only ? `data-ffold="${spEsc(f.name)}"` : ''}><h2>${spEsc(f.name)}</h2><span class="gap"></span>${cfg.click_floor && !only ? this._chev(f) : ''}</div>` : this._floorBar(f, cfg.click_floor && !only);
        return `<section class="fl${tint ? ' tint' : ''}" ${tint ? `style="--t:${tint}"` : ''}>${bar}${ids.length ? this._grid(ids, kOf(f.name)) : ''}</section>`;
      };
      /* Floors continue in one row. Every floor is one frame: pieces in neighbouring rows that overlap
         are joined through the gap between the rows, so the frame reads as a single shape.
         Inner corners where the shape steps are rounded (radius R). */
      /* 60 tracks per row (120 with eight, times seven with seven windows): every floor has its own windows per row and floors can share a row. */
      const flow = (list) => {
        const used = [cols, ...list.map(([f]) => kOf(f.name))], T = 60 * (used.includes(8) ? 2 : 1) * (used.includes(7) ? 7 : 1);
        const gap = this._tight(cols) ? 10 : 14, join = cfg.floor_join !== false;
        let row = 0, o = 0, lim = T, out = '', gid = 0;
        const nextRow = () => { row += 1; o = 0; lim = T; };
        const room = (w) => { if (o + w > lim) nextRow(); };
        list.forEach(([f, ids, only], fi) => {
          const k = kOf(f.name), w = T / k;
          const flat = k <= 2;
          if (fi > 0 && cfg.floor_break?.[f.name] === 'new' && (o || lim < T)) nextRow();
          const fold = cfg.click_floor && !only, tone = cfg.floor_color?.[f.name] || (cfg.floor_tone === 'same' ? '#8497B0' : SP_TONES[fi % SP_TONES.length]);
          const legend = (first) => `<span class="lg${first ? '' : ' again'}" ${fold && first ? `data-ffold="${spEsc(f.name)}"` : ''}>${spEsc(f.name)}${fold && first ? this._chev(f) : ''}</span>`;
          if (!ids.length && !only && shut.includes(f.name)) {
            if (o || lim < T) nextRow();
            gid += 1;
            out += `<div class="ff only bar" data-g="${gid}" style="--t:${tone};grid-row:${row + 1};grid-column:1 / span ${T}">${this._floorBar(f, true)}</div>`;
            nextRow();
            return;
          }
          if (!ids.length) {
            const cw = T / cols;
            room(cw);
            gid += 1;
            out += `<div class="ff only" data-g="${gid}" style="--t:${tone};grid-row:${row + 1};grid-column:${o + 1} / span ${cw}">${legend(true)}</div>`;
            o += cw;
            return;
          }
          const segs = [];
          /* Incomplete row on top: it takes the right end of the free space, the rows below are complete. */
          let rest = ids;
          const rem = cfg.floor_lead?.[f.name] === 'start' && ids.length > k ? ids.length % k : 0;
          if (rem) {
            const pw = rem * w;
            room(pw);
            const st = lim - pw;
            segs.push({ row, start: st, end: lim, ids: ids.slice(0, rem).map((id, j) => [id, st + j * w]) });
            nextRow();
            rest = ids.slice(rem);
          }
          rest.forEach((id) => {
            room(w);
            const last = segs[segs.length - 1];
            if (last && last.row === row) { last.end = o + w; last.ids.push([id, o]); } else segs.push({ row, start: o, end: o + w, ids: [[id, o]] });
            o += w;
          });
          /* Last row of this floor to the right edge of the floor, if chosen for this floor.
             The free space to its left stays in that row for the next floor. */
          if (cfg.floor_right?.[f.name] && segs.length > 1) {
            const last = segs[segs.length - 1], edge = Math.max(...segs.slice(0, -1).map((x) => x.end)), shift = edge - last.end;
            if (shift > 0) {
              last.start += shift; last.end += shift; last.ids.forEach((x) => { x[1] += shift; });
              if (last.start > 0) { o = 0; lim = last.start; } else o = last.end;
            }
          }
          /* Overlap with the piece in the row above, in tracks. */
          segs.forEach((sg, i) => {
            const up = segs[i - 1];
            sg.up = join && !only && up && up.row === sg.row - 1 && Math.min(up.end, sg.end) > Math.max(up.start, sg.start)
              ? [Math.max(up.start, sg.start), Math.min(up.end, sg.end)] : null;
          });
          segs.forEach((sg, si) => {
            if (!sg.up) gid += 1;
            out += `<div class="ff" data-g="${gid}" style="--t:${tone};grid-row:${sg.row + 1};grid-column:${sg.start + 1} / ${sg.end + 1}">${sg.up ? '' : legend(si === 0)}</div>`;
            sg.ids.forEach(([id, at]) => { out += (flat ? this._flat(id, `grid-row:${sg.row + 1};grid-column:${at + 1} / span ${w}`) : this._tile(id, `grid-row:${sg.row + 1};grid-column:${at + 1} / span ${w}`, k)); });
          });
        });
        /* The frames themselves are drawn by _frames() as one outline per connected group of pieces. */
        return `<div class="flow" style="--g:${gap}px;--T:${T}"><svg class="fsvg" aria-hidden="true" data-keep></svg>${out}</div>`;
      };
      const closedFavs = !this._open && floorFav
        ? (flowOn ? flow(floors.filter((f) => f.ids.some((id) => kept.has(id))).map((f) => [f, idsOf(f, true), true])) : floors.filter((f) => f.ids.some((id) => kept.has(id))).map((f) => section(f, true)).join('')) : '';
      /* Header only plus the all-buttons (not the floor buttons) while folded down to the header. */
      const mini = this._isMini(), headTap = spHead(cfg) !== 'none';
      const global = cfg.buttons === 'floors' ? '' : top;
      const sym = cfg.show_icons === false ? '' : `<div class="orb">${cfg.head_icon || window.shiBild ? spSymHtml(cfg.head_icon || 'shi:rollladen', spStyle(cfg.icon_style), 'hsym', 28) : spWindow(50)}</div>`;
      const headOpen = spHead(cfg) === 'favs' ? !this._favHid : !this._mini;
      body = `<div class="head ${headTap ? 'tap' : ''}${inline ? ' inl' : ''}" ${headTap ? `data-hfold role="button" tabindex="0" aria-expanded="${headOpen}"` : ''}>${sym}<div class="ti"><h1>${spEsc(cfg.title)}</h1><i>${moving ? `<b class="go">${moving} ${moving === 1 ? 'Rollladen fährt' : 'Rollläden fahren'} …</b>` : `${open}${inline ? '/' : ' von '}${ids.length} offen`}</i></div>
          ${inline ? bar() : ''}<button class="auto ${d.enabled ? 'on' : ''}" data-auto ${this._hass.user?.is_admin || d.auto_everyone ? '' : 'disabled'}><s></s>${inline ? 'Auto' : 'Automatik'}${d.enabled ? '' : ' aus'}</button>${headTap ? spTri(headOpen) : ''}</div>` +
        (!ids.length ? '<p class="empty">Noch keine Fenster. Karte bearbeiten und unter "Fenster" auswählen.</p>' : mini ? global : (this._favsHidden() ? global : above + favTop + closedFavs) +
          `<button class="fold" data-fold aria-expanded="${this._open}">Einzelne Fenster<span></span>${spTri(this._open)}</button>` +
          (this._open ? (flowOn ? flow(floors.map((f) => [f, idsOf(f, false), false])) : floors.map((f) => section(f, false)).join('')) : ''));
      this._floors = floors;
    }
    let popup = '';
    if (this._popup && d?.covers[this._popup]) {
      const id = this._popup;
      const ex = !!cfg.popup_extras;
      popup = `<div class="veil" data-close><div class="pop${ex ? ' ex' : ''}"><div class="ph"><b>${spEsc(spName(this._hass, id))}</b><button class="x" data-x aria-label="Schließen" title="Schließen">&times;</button></div>
        <div class="big">${spWindow(this._pos(id), spType(cfg, id, spName(this._hass, id)))}</div><div class="pc">${this._pos(id)} %</div>${this._popContact(d.covers[id])}${this._controls(id, 'both')}${ex ? this._extras(id) : ''}</div>${this._xw ? this._wheelPanel() : ''}</div>`;
    }
    spPatch(root, `<style>${SP_CSS}</style><ha-card class="${dark ? 'dk' : 'lt'}${d && this._twoLines(Object.keys(d.covers), cols) ? ' nl2' : ''}" style="--cols:${cols};--hl:${spColor(cfg.highlight_color)};--hla:${Math.round(0.44 * str)}%;--hlb:${Math.round(0.1 * str)}%;--hlc:${Math.min(100, Math.round(1.5 * str))}%">
      ${this._error ? `<p class="err">${spEsc(this._error)}</p>` : ''}${body}</ha-card>${popup ? `<div class="${dark ? 'dk' : 'lt'}">${popup}</div>` : ''}`, cfg.controls === 'both');
    const pop = root.querySelector('.pop');
    if (pop && keepScroll) pop.scrollTop = keepScroll;
    if (this._xw) this._xw.live = true;
    this._bind();
    this._frames();
  }

  /* One outline per group of joined pieces: right side down, left side up, corners rounded (convex 20, concave 16). */
  _frames() {
    const flow = this.shadowRoot?.querySelector('.flow');
    this._fro?.disconnect();
    if (!flow) return;
    const draw = () => {
      const svg = flow.querySelector('.fsvg');
      if (!svg) return;
      const base = flow.getBoundingClientRect(), groups = new Map();
      flow.querySelectorAll('.ff').forEach((el) => {
        const b = el.getBoundingClientRect(), g = el.dataset.g;
        if (!groups.has(g)) groups.set(g, { tone: el.style.getPropertyValue('--t'), rects: [] });
        groups.get(g).rects.push({ l: b.left - base.left + 0.5, r: b.right - base.left - 0.5, t: b.top - base.top + 0.5, b: b.bottom - base.top - 0.5 });
      });
      svg.innerHTML = [...groups.values()].map((g) => `<path class="fp" style="--t:${g.tone}" d="${spOutline(g.rects)}"/>`).join('');
    };
    draw();
    this._fro = new ResizeObserver(draw);
    this._fro.observe(flow);
  }

  _popContact(c) {
    const ct = spContact(this._hass, c), g = spGuard(this._hass, c);
    if (!ct) return '';
    return `<div class="gl"><span class="cc ${ct[0]}">${g ? spIcon('lock', 11) : ''}${ct[2]}</span>${g ? `<p>${spGuardText(this._hass, c, g)[1]}</p>` : ''}</div>`;
  }
  /* Automation extras of one shutter, shown in the popup; who may change them follows the automation switch. */
  _extras(id) {
    const c = this._data.covers[id], can = !!(this._hass.user?.is_admin || this._data.auto_everyone), dis = can ? '' : 'disabled';
    const chips = (key, cur, opts) => `<div class="chips">${opts.map(([v, t]) => `<button data-xmode="${key}" data-v="${v}" class="${cur === v ? 'sel' : ''}" aria-pressed="${cur === v}" ${dis}>${t}</button>`).join('')}</div>`;
    const clock = (key, value, label) => `<button class="xface" data-xclock="${key}" data-value="${value}" data-label="${label}" ${dis}><span>${label}</span><strong>${value}</strong></button>`;
    const range = (key, value, label) => `<div class="xr"><input class="sl" dir="rtl" type="range" min="0" max="100" value="${value}" style="--p:${value}%" data-xpos="${key}" aria-label="Position" ${dis}><button class="pv" data-xpct="${key}" data-value="${value}" data-label="${label}" aria-label="${label}: Zahl eingeben" ${dis}>${value} %</button></div>`;
    const morning = spMorning(c), mt = c.morning_time || '07:00', mp = c.morning_position ?? 50, et = c.time || '00:00', ep = c.position ?? 20;
    return `<div class="xt"><em>Automation nur für dieses Fenster</em><em>Morgens</em>${chips('morning', morning, [['auto', 'Auto'], ['time', 'Uhrzeit'], ['position', 'Teilweise'], ['manual', 'Manuell']])}
      ${morning === 'time' ? clock('morning_time', mt, 'Öffnet um') : ''}${morning === 'position' ? range('morning_position', mp, 'Öffnet bis') : ''}
      <em>Abends</em>${chips('evening', c.evening, [['close', 'Auto'], ['midnight', 'Uhrzeit'], ['position', 'Teilweise'], ['manual', 'Manuell']])}
      ${c.evening === 'midnight' ? clock('time', et, 'Schließt um') : ''}${c.evening === 'position' ? range('position', ep, 'Schließt bis') : ''}
      <em class="sec">Bei Alle- und Etagentasten</em>${chips('skip', spSkip(c), SP_SKIPS).replace('class="chips"', 'class="chips c5"')}
      ${this._xerr ? `<p class="err">${spEsc(this._xerr)}</p>` : ''}</div>`;
  }
  /* Floating time picker over the popup; nothing behind it moves. */
  _wheelPanel() {
    const w = this._xw;
    if (w.kind === 'pct') return spPctPanel(w, 'wp');
    return `<div class="wp" role="dialog" aria-label="${spEsc(w.label)}"><div class="ph"><b>${spEsc(w.label)}</b><button class="x" data-xcancel aria-label="abbrechen">&times;</button></div>
      <div class="xtime"><strong>${w.value}</strong></div><div class="wheels"><div class="wheel" data-xwheel="0" aria-label="Stunde"></div><b>:</b><div class="wheel" data-xwheel="1" aria-label="Minute"></div></div>
      <small class="hint" ${w.key === 'time' && w.value < '12:00' ? '' : 'hidden'}>Nach Mitternacht: zählt zum Vorabend.</small><button class="xd" data-xdone>Fertig</button></div>`;
  }
  async _extra(id, changes) {
    if (this._stagedCover(id, { ...changes, ...('morning' in changes ? { open: changes.morning !== 'manual' } : {}), ...('skip' in changes ? { skip_all: changes.skip === 'all' } : {}) })) return;
    try {
      const data = await this._hass.callWS({ type: 'shutter_plan/cover', entity_id: id, changes });
      this._xerr = '';
      window.dispatchEvent(new CustomEvent('shutter-plan-data', { detail: data }));
    } catch (e) { this._xerr = 'Nicht gespeichert: ' + (e.message || e.code); this._render(); }
  }

  /* Optional protection against accidental taps: hold for a moment, or tap twice. */
  _guard() {
    const root = this.shadowRoot;
    if (this._guarded) return;
    this._guarded = true;
    const norm = (m) => (m === 'both' ? 'either' : m || 'off');
    /* The automation switch has its own mode; 'same' follows the one of the buttons. */
    const modeOf = (btn) => {
      const c = this._config;
      if (!btn.hasAttribute('data-auto')) return norm(c.safety);
      const a = c.safety_auto_mode || (c.safety_auto ? 'same' : 'off');
      return a === 'same' ? norm(c.safety) : norm(a);
    };
    const hit = (e) => e.target.closest?.(SP_GUARDED) || null;
    const key = (btn) => JSON.stringify(btn.dataset);
    const armed = (btn) => this._armed?.key === key(btn) && Date.now() < this._armed.until;
    let timer = null, held = null, fired = false;
    root.addEventListener('click', (e) => {
      const btn = hit(e), mode = btn ? modeOf(btn) : 'off';
      if (!btn || mode === 'off' || btn._go || e.detail === 0) return;
      /* The click that follows a completed hold counts for nothing. */
      if (!fired && mode !== 'hold') {
        if ((mode === 'double' || mode === 'either') && armed(btn)) { this._armed = null; return; }
        this._armed = { key: key(btn), until: Date.now() + 2500 };
        btn.classList.add('armed');
        setTimeout(() => btn.classList.remove('armed'), 2500);
      }
      e.stopPropagation();
    }, true);
    const release = () => {
      if (!held) return;
      clearTimeout(timer);
      held.classList.remove('holding');
      held = null;
      this._dragging = false;
    };
    root.addEventListener('pointerdown', (e) => {
      fired = false;
      const btn = hit(e), mode = btn ? modeOf(btn) : 'off';
      if (!btn || btn.disabled || !(mode === 'hold' || mode === 'either')) return;
      held = btn;
      this._dragging = true;
      btn.classList.add('holding');
      timer = setTimeout(() => {
        release();
        fired = true;
        this._armed = null;
        btn.classList.remove('armed');
        btn._go = true;
        btn.click();
        btn._go = false;
      }, 600);
    });
    ['pointerup', 'pointercancel'].forEach((type) => root.addEventListener(type, release));
    root.addEventListener('pointerout', (e) => { if (held && !held.contains(e.relatedTarget)) release(); });
    root.addEventListener('contextmenu', (e) => { const b = hit(e); if (b && modeOf(b) !== 'off') e.preventDefault(); });
  }

  _bind() {
    const all = (sel, ev, fn) => spOn(this.shadowRoot, sel, ev, fn);
    const fail = (e) => { this._error = e.message || e.code; this._render(); };
    this._guard();
    this.shadowRoot.querySelectorAll('.vs').forEach(spUpright);
    this.shadowRoot.querySelectorAll('.swipe').forEach(spSwipe);
    all('input.sl', 'cancel', () => { this._dragging = false; });
    all('[data-fold]', 'click', () => this._toggleOpen());
    all('[data-hfold]', 'keydown', (el, e) => { if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this._toggleMini(); } });
    all('[data-hfold]', 'click', (el, e) => { if (e.target.closest('button')) return; this._toggleMini(); });
    all('[data-ffold]', 'click', (el, e) => {
      if (e.target.closest('button, input, .swipe, .vs')) return;
      const n = el.dataset.ffold, list = this._shut(), next = list.includes(n) ? list.filter((x) => x !== n) : [...list, n];
      this._shutS = next;
      this._keep(`shutter-plan-floors:${this._config.title}`, next);
      this._render();
    });
    all('[data-star]', 'click', async (el) => {
      const id = el.dataset.star;
      if (this._stagedCover(id, { favorite: !this._data.covers[id].favorite })) return;
      try {
        const data = await this._hass.callWS({ type: 'shutter_plan/favorite', entity_id: id, favorite: !this._data.covers[id].favorite });
        window.dispatchEvent(new CustomEvent('shutter-plan-data', { detail: data }));
      } catch (e) { fail(e); }
    });
    all('[data-auto]', 'click', async () => {
      if (this._staged({ enabled: !this._data.enabled })) return;
      try {
        const data = await this._hass.callWS({ type: 'shutter_plan/auto', enabled: !this._data.enabled });
        window.dispatchEvent(new CustomEvent('shutter-plan-data', { detail: data }));
      } catch (e) { fail(e); }
    });
    all('[data-move]', 'click', (el) => {
      const floor = this._floors.find((f) => f.name === el.dataset.floor);  // none = all windows
      const rules = this._data.covers;
      const ids = this._targets(floor ? floor.ids : Object.keys(rules), el.dataset.move);
      this._sent(ids, el.dataset.move);
      this._hass.callWS({ type: 'shutter_plan/move', direction: el.dataset.move, ...(floor ? { entities: floor.ids } : {}) }).catch(fail);
    });
    all('[data-stop]', 'click', (el) => {
      const ids = this._fl(el.dataset.stop).ids;
      this._sent(ids, 'stop');
      this._hass.callService('cover', 'stop_cover', { entity_id: ids });
    });
    all('[data-fslide]', 'input', (el) => { this._dragging = true; el.style.setProperty('--p', `${el.value}%`); });
    all('[data-fslide]', 'change', (el) => {
      this._dragging = false;
      const pos = Number(el.value), goals = new Map();
      // Same rules as the floor buttons, per cover in its own direction; partial values cap the way.
      this._slidable(this._fl(el.dataset.fslide).ids).forEach((id) => {
        const cur = this._pos(id), dir = pos > cur ? 'up' : 'down';
        if (pos === cur) return;
        const t = spBtn(this._data.covers[id], dir);
        if (t === null) return;
        const goal = t === 'full' ? pos : dir === 'up' ? Math.min(pos, t) : Math.max(pos, t);
        if (goal === cur || (dir === 'up' ? goal < cur : goal > cur)) return;
        if (spLocks(this._data.covers[id])) { this._drive(id, goal, false); return; }
        goals.set(goal, [...(goals.get(goal) || []), id]);
        this._sent([id], dir);
      });
      goals.forEach((ids, goal) => this._hass.callService('cover', 'set_cover_position', { entity_id: ids, position: goal }));
    });
    all('[data-svc]', 'click', (el) => {
      if (el.dataset.svc === 'close_cover' && spLocks(this._data.covers[el.dataset.id])) { this._drive(el.dataset.id, 0, true); return; }
      this._hass.callService('cover', el.dataset.svc, { entity_id: el.dataset.id });
      this._sent([el.dataset.id], { open_cover: 'up', close_cover: 'down', stop_cover: 'stop' }[el.dataset.svc]);
    });
    all('[data-slide]', 'input', (el) => { this._dragging = true; el.style.setProperty('--p', `${el.value}%`); });
    all('[data-slide]', 'change', (el) => {
      this._dragging = false;
      if (spLocks(this._data.covers[el.dataset.slide])) { this._drive(el.dataset.slide, Number(el.value), true); return; }
      this._hass.callService('cover', 'set_cover_position', { entity_id: el.dataset.slide, position: Number(el.value) });
    });
    all('[data-pic]', 'click', (el) => {
      this._popup = el.dataset.pic; this._render();
    });
    const leave = () => { this._popup = null; this._xw = null; this._xerr = ''; this._render(); };
    all('[data-x]', 'click', leave);
    all('[data-close]', 'click', (el, e) => { if (e.target === el) leave(); });
    all('[data-xmode]', 'click', (el) => this._extra(this._popup, { [el.dataset.xmode]: el.dataset.v }));
    all('[data-xclock]', 'click', (el) => { this._xw = { key: el.dataset.xclock, value: el.dataset.value, label: el.dataset.label }; this._render(); });
    all('[data-xcancel]', 'click', () => { this._xw = null; this._render(); });
    all('[data-xdone]', 'click', () => { const w = this._xw; this._xw = null; this._extra(this._popup, { [w.key]: w.value }); this._render(); });
    all('[data-xpos]', 'input', (el) => { this._dragging = true; el.style.setProperty('--p', `${el.value}%`); const out = el.closest('.xr')?.querySelector('.pv'); if (out) { out.textContent = `${el.value} %`; out.dataset.value = el.value; } });
    all('[data-xpct]', 'click', (el) => { this._xw = { kind: 'pct', key: el.dataset.xpct, value: Number(el.dataset.value), label: el.dataset.label }; this._render(); });
    all('[data-pcancel]', 'click', () => { this._xw = null; this._render(); });
    all('[data-pdone]', 'click', () => { const w = this._xw; this._xw = null; this._extra(this._popup, { [w.key]: Number(w.value) }); this._render(); });
    if (this._xw?.kind === 'pct') spPctBind(this.shadowRoot, this._xw);
    all('[data-xpos]', 'change', (el) => { this._dragging = false; this._extra(this._popup, { [el.dataset.xpos]: Number(el.value) }); });
    all('[data-xwheel]', 'wheel', () => {});
    this.shadowRoot.querySelectorAll('[data-xwheel]').forEach((el) => {
      const part = Number(el.dataset.xwheel);
      if (this._xw?.kind === 'pct') return;
      spWheel(el, part ? 60 : 24, Number(this._xw.value.split(':')[part]), (n) => {
        const t = this._xw.value.split(':');
        t[part] = String(n).padStart(2, '0');
        this._xw.value = t.join(':');
        const box = el.closest('.wp');
        box.querySelector('.xtime strong').textContent = this._xw.value;
        const hint = box.querySelector('.hint');
        if (hint) hint.hidden = !(this._xw.key === 'time' && this._xw.value < '12:00');
      });
    });
  }
}

const SP_CSS = `
.dk,.lt{--fg:var(--primary-text-color);--mut:var(--secondary-text-color);--bg:var(--card-background-color,#1c1c1c);--soft:var(--secondary-background-color,#EDEDED);--tile:var(--soft)}
.dk{--edge:#ffffff12;--seg:#ffffff14;--track:#ffffff30;--ic:var(--primary-text-color);--hlr:var(--hl);--go:#5B9BD5}
.lt{--edge:#00000014;--seg:#0000000f;--track:#00000033;--ic:#2b5f8f;--hlr:color-mix(in srgb,var(--hl) 68%,#000);--go:#2F6FA8}
ha-card{display:block;padding:12px 14px;color:var(--fg);overflow:hidden}
.tri{flex:none;color:var(--mut)}
button{border:0;background:none;color:inherit;font:inherit;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px}
button:disabled{opacity:.4;cursor:default}
.head{display:flex;align-items:center;gap:8px;box-sizing:border-box;min-height:52px;padding:5px 8px 5px 7px;border-radius:14px;background:var(--soft)}.head .tri{margin-left:-4px}.head:focus-visible{outline:2px solid #5B9BD5;outline-offset:1px}.head .ti{flex:1;min-width:0}.head .seg.mini{flex:none;width:auto;margin:0;gap:0;background:none}.head .seg.mini button{width:38px;height:42px;min-width:0;padding:0}.head .seg.mini svg{width:22px;height:22px}.orb{flex:none;width:42px;height:42px;color:#5B9BD5;display:flex;align-items:center;justify-content:center}
.orb .win{width:34px}.orb .hsym{width:42px;height:42px;object-fit:contain;display:flex;align-items:center;justify-content:center}.head.inl{gap:5px}.head.inl .auto{padding:9px 9px;font-size:11.5px}.ti{flex:1;min-width:0}h1{margin:0;font-size:16px;line-height:1.25;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}i{font-style:normal;font-size:12px;color:var(--mut)}.ti i{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.auto{flex:none;position:relative;border-radius:20px;padding:9px 12px;font-size:12px;font-weight:600;background:var(--seg);color:var(--mut)}.auto s{width:7px;height:7px;border-radius:7px;background:currentColor}
.dk .auto.on{background:#C6E0B42e;color:#C6E0B4}.lt .auto.on{background:#C6E0B4;color:#17301a}.auto:disabled{opacity:1}
.all,.floor{display:flex;gap:8px;margin-top:12px;align-items:center}.all button{flex:1;height:48px;border-radius:14px;font-size:14px;font-weight:600}
.up{background:linear-gradient(135deg,#9AC1E4,#5B9BD5);color:#000}.dn{background:var(--soft);color:var(--ic)}.lt .dn{background:#5B9BD53d;color:#1d4a73}
.floor span{flex:1;font-size:13px;font-weight:600}.floor button{width:68px;height:40px;border-radius:14px}
.fold{width:100%;min-height:40px;margin-top:6px;padding:0 8px 0 0;color:var(--fg);font-size:13px;font-weight:600;gap:10px}.fold span{flex:1;height:1px;background:var(--edge)}
.fl{margin:10px -7px 0;padding:4px 6px 6px;border-radius:16px;background:#8497B014;box-shadow:inset 0 0 0 1px var(--edge)}
.fb{display:flex;align-items:center;gap:8px;padding:0 2px 4px 8px}.fb.busy h2{color:var(--go)}
h2{font-size:13px;margin:0;font-weight:600;max-width:34%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fb .gap{flex:1}.fb .seg{margin:0;width:96px;flex:none;background:none;color:var(--mut)}.fb .seg button{height:36px}.fb .sl{flex:1;min-width:40px;height:8px;border-radius:4px;margin:0;background:linear-gradient(90deg,#5B9BD5 calc(100% - var(--p)),var(--track) calc(100% - var(--p)))}
.grid{display:flex;flex-wrap:wrap;justify-content:center;gap:7px;margin-top:8px}.fb+.grid{margin-top:0}
.tile{position:relative;box-sizing:border-box;width:calc((100% - (var(--cols) - 1) * 7px) / var(--cols));min-width:0;border-radius:12px;padding:6px 5px 5px;text-align:center;background:var(--tile);box-shadow:inset 0 0 0 1px var(--edge)}
.tile.hl{background:linear-gradient(165deg,color-mix(in srgb,var(--hl) var(--hla,22%),transparent),color-mix(in srgb,var(--hl) var(--hlb,5%),transparent));box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--hlr) var(--hlc,75%),transparent)}
.head.tap,.fb[data-ffold]{cursor:pointer}.chev{display:flex;flex:none;color:var(--mut)}.favs .grid{margin-top:10px}
.star{position:absolute;left:3px;top:3px;z-index:1;width:22px;height:22px;color:var(--mut)}.star.on{color:#FFC20D}.star:not(.on) path{fill:none}.star:disabled{opacity:1;cursor:default}
.stack{display:flex;flex-direction:column;gap:6px;margin-top:10px}.stack .fb{padding:4px 4px 4px 12px;border-radius:12px;background:var(--soft)}.stack h2{min-width:30%}
button{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}button.armed{background:#FFC20D!important;color:#000!important}
button.holding{animation:sp-hold .6s linear forwards}@keyframes sp-hold{from{box-shadow:inset 0 0 0 0 #5B9BD5}to{box-shadow:inset 0 -48px 0 0 #5B9BD5aa}}
.pic{width:100%;height:66px}.pic .win{width:50px;height:65px}
mark{position:absolute;right:5px;top:5px;display:flex;gap:2px;align-items:center;border-radius:8px;padding:1px 5px;font-size:9px;font-weight:700;color:#222;box-shadow:0 2px 6px #0003;pointer-events:none}
mark.m{background:#CCCCFF}mark.p{background:#FFE8A2}mark.h{background:#FFC20D;padding:2px 3px}
.nm{display:flex;align-items:center;justify-content:center;font-size:10.5px;line-height:12px;font-weight:600}.nm span,.fr .fn span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:break-word;hyphens:auto;min-width:0;max-width:100%}.nl2 .nm{min-height:24px}.pc{font-size:10px;color:var(--mut);white-space:nowrap}
.seg{display:flex;margin-top:5px;background:var(--seg);border-radius:12px;color:var(--ic)}.seg button{position:relative;flex:1;height:36px;min-width:0}.tile .seg{margin-left:-3px;margin-right:-3px}.tile .seg button::after{content:"";position:absolute;inset:-4px 0 -5px}
.ctl{display:contents}.tile.tight .ctl{display:flex;gap:2px;align-items:stretch;justify-content:center;width:100%;margin-top:4px}.tile.tight .ctl .seg{flex:1;min-width:0;margin:0}.tile.tight .seg button::after{inset:0}
.vs input{display:none!important}.vs{user-select:none;-webkit-user-select:none;position:relative;flex:1;min-width:0;min-height:96px;touch-action:pan-y}.vs .tr{position:absolute;top:11px;bottom:11px;left:50%;width:8px;margin-left:-4px;border-radius:8px;background:var(--track)}
.vs i{position:absolute;left:0;right:0;top:0;height:calc(100% - var(--v));border-radius:8px;background:#5B9BD5}.vs b{position:absolute;left:50%;bottom:var(--v);width:20px;height:20px;margin:0 0 -10px -10px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #0008;touch-action:none;cursor:grab}.vs.on b{box-shadow:0 0 0 5px #5B9BD580}
.frs{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.fl .frs,.favs .frs{margin-top:6px}.fb+.frs{margin-top:0}
.fr{container-type:inline-size;position:relative;box-sizing:border-box;display:flex;align-items:center;gap:6px;min-width:0;height:40px;padding:0 4px 0 12px;border-radius:12px;background:var(--soft);width:calc((100% - (var(--n,1) - 1) * 6px) / var(--n,1))}
.flow .fr{width:auto;z-index:1;margin:0 calc(var(--g,14px) / 2)}
.fr .fn{display:block;flex:1 1 0;min-width:0;height:100%;padding:0;border:0;background:none;color:inherit;font:inherit;font-size:12px;font-weight:700;text-align:left;line-height:14px;overflow:hidden;cursor:pointer}
.fr.b .fn{flex:0 1 38%}.fr.s .fn{flex:0 1 44%}
.fr .st{flex:none;min-width:34px;text-align:right;font-size:10px;color:var(--mut);white-space:nowrap;font-variant-numeric:tabular-nums}.fr .st .go{color:var(--go)}.fr .st .sh,.fr .gg{display:none}
.fr .gg{height:6px;margin-top:3px;border-radius:3px;background:linear-gradient(90deg,#5B9BD5 calc(100% - var(--p)),var(--track) calc(100% - var(--p)))}
.fr .swipe{flex:1 1 0;min-width:36px;padding:8px 0}.fr .sl{height:8px;border-radius:4px;margin:0;background:linear-gradient(90deg,#5B9BD5 calc(100% - var(--p)),var(--track) calc(100% - var(--p)))}
.fr .seg{margin:0;width:90px;flex:none;background:none;color:var(--mut)}.fr .seg button{height:32px}
.fr .star{position:static;flex:none;width:18px;height:18px;margin-left:-6px}
@container (max-width:199px){.fr .star{width:14px;margin-left:-4px}}
.fr.hl{background:linear-gradient(165deg,color-mix(in srgb,var(--hl) var(--hla,22%),transparent),color-mix(in srgb,var(--hl) var(--hlb,5%),transparent));box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--hlr) var(--hlc,75%),transparent)}
.fr.mv{animation:sp-pulse 1.2s ease-in-out infinite}
.cs u{text-decoration:none}.cs .sw2{display:none}
@container (max-width:259px){.cs{gap:1px;font-size:9px}.cs svg{width:8px;height:8px;flex:none}.cs .lw{display:none}.cs .sw2{display:inline}.fr.b .swipe,.fr.b .sl,.fr .st .lt{display:none}.fr .st .sh{display:inline}.fr.b .fn{flex:1 1 0}.fr .st{min-width:0;font-size:9.5px}
.fr.b{gap:3px}.fr.b .st{width:26px;min-width:26px;display:flex;flex-direction:column;align-items:stretch;text-align:center;font-size:9.5px}.fr.b .st .sh,.fr.b .st .go{line-height:12px}.fr.b .gg{display:block}}
@container (max-width:199px){.fr{padding-left:9px;gap:3px}.fr .fn{font-size:11px;line-height:12px}.fr .fn span{-webkit-line-clamp:3}.fr .cs{line-height:11px}.fr .seg{width:72px}.fr .seg button{height:30px}.fr.s .fn{flex-basis:50%}.fr.b{gap:2px}.fr.b .seg{width:68px}}
.grid.tg{gap:4px}.grid.tg .tile{width:calc((100% - (var(--cols) - 1) * 4px) / var(--cols) - .01px)}.tile.tight{padding-left:2px;padding-right:2px;min-width:0}.tile.tight .seg{flex-direction:column;display:flex}.tile.tight .nm,.tile.tight .pc{font-size:10px}.tile.tight mark{font-size:8px;padding:1px 3px}.tile.slim .seg button{min-height:34px}.fl.tint{background:color-mix(in srgb,var(--t) 14%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--t) 55%,transparent)}
.swipe{position:relative;display:block;touch-action:pan-y;cursor:pointer}
.bub{display:none;position:absolute;bottom:calc(100% + 14px);transform:translateX(-50%);z-index:5;padding:3px 9px;border-radius:10px;background:#5B9BD5;color:#000;font-size:15px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums;box-shadow:0 4px 12px #0006;pointer-events:none}
.on>.bub{display:block}.off>.bub{background:#FF9999}.off .sl{opacity:.45}
.vs>.bub{top:auto;bottom:calc(11px + (100% - 22px) * var(--vn) / 100);left:auto;right:calc(50% + 16px);transform:translateY(50%)}.fb .swipe{flex:1;min-width:40px;padding:8px 0}
.sl{-webkit-appearance:none;appearance:none;display:block;width:100%;height:16px;margin:6px 0 0;border-radius:8px;cursor:pointer;background:linear-gradient(90deg,#5B9BD5 calc(100% - var(--p)),var(--track) calc(100% - var(--p)))}
.sl::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:20px;border-radius:6px;background:#fff;box-shadow:0 0 4px #0008}
.sl::-moz-range-thumb{width:14px;height:20px;border:0;border-radius:6px;background:#fff;box-shadow:0 0 4px #0008}
.veil{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;color:var(--fg)}
.pop{box-sizing:border-box;width:min(94vw,460px);max-height:88vh;overflow-y:auto;border-radius:16px;padding:12px 14px 14px;background:var(--bg);text-align:center}.ph{display:flex;justify-content:space-between;align-items:center}.ph b{font-size:16px;font-weight:500;text-align:left}.x{font-size:28px;line-height:1;width:36px;height:36px;margin-right:-4px}
.big .win{width:84px;height:109px}.pop .sl{height:22px;border-radius:11px;margin-top:10px}.pop .sl::-webkit-slider-thumb{height:26px;width:16px}.pop .seg{margin-top:10px}.pop .seg button{height:40px}
.go{color:var(--go);font-weight:700}button:active:not(:disabled){transform:scale(.94);filter:brightness(1.25)}
.tile.mv{animation:sp-pulse 1.2s ease-in-out infinite}@keyframes sp-pulse{0%,100%{box-shadow:0 0 0 1px #5B9BD566}50%{box-shadow:0 0 0 3px #5B9BD5}}
.dk{--warn:#EF8D4B}.lt{--warn:#A8501A}.lt .fp{stroke:color-mix(in srgb,var(--t) 70%,#000 25%)}.pic{position:relative}.cc{display:inline-flex;align-items:center;justify-content:center;gap:2px;box-sizing:border-box;border-radius:7px;padding:1px 6px;font-size:9px;line-height:12px;font-weight:700;color:#222;white-space:nowrap;box-shadow:0 1px 4px #0005}.pic .cc{position:absolute;left:50%;bottom:0;transform:translateX(-50%);max-width:100%}.tight .cc{padding:1px 4px;font-size:8.5px}
.cc.shut{background:#C6E0B4}.cc.open{background:#EF8D4B}.cc.tilt{background:#FFE8A2}.cc.none{background:#D9D9D9}.cs{display:flex;align-items:center;gap:3px;font-size:9.5px;line-height:12px;font-weight:600;color:var(--mut)}.cs.open,.cs.tilt,.cs.none{color:var(--warn)}
.fr .fn.two{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:0}.fr .fn.two span{-webkit-line-clamp:1;line-height:15px}
@container (max-width:199px){.fr .fn.two span{-webkit-line-clamp:2;line-height:12px}}
.tile .pc{height:12px;line-height:12px}.gl{min-height:52px;margin-top:6px;font-size:11px;line-height:1.35;text-align:center}.gl .cc{font-size:11px;line-height:16px;padding:1px 9px;border-radius:9px}.gl p{margin:4px 0 0;color:var(--mut)}.seg button.lock{opacity:.3}
.empty,.err{font-size:13px;color:var(--mut)}.err{color:var(--error-color,#c00)}
.flow{position:relative;display:grid;grid-template-columns:repeat(var(--T,60),minmax(0,1fr));column-gap:0;row-gap:28px;margin:24px calc(var(--g,14px) / -2) 0}
.flow .tile{width:auto;z-index:1;margin:0 calc(var(--g,14px) / 2)}
.ff{position:relative;z-index:0;margin:-4px calc(var(--g,14px) / 2 - 4px)}
.fsvg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:0}
.fp{fill:color-mix(in srgb,var(--t) 14%,transparent);stroke:color-mix(in srgb,var(--t) 55%,transparent);stroke-width:1}
.lg{position:absolute;left:12px;top:-15px;z-index:2;max-width:calc(100% - 24px);display:flex;align-items:center;gap:1px;box-sizing:border-box;height:19px;padding:0 9px;border-radius:10px;font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dk .lg{background:color-mix(in srgb,var(--t) 38%,var(--bg));color:var(--fg)}.lt .lg{background:color-mix(in srgb,var(--t) 75%,var(--bg));color:var(--fg)}
.lg.again{opacity:.65;font-weight:600}.lg[data-ffold]{cursor:pointer;padding-right:2px}.lg[data-ffold]::after{content:"";position:absolute;inset:-10px}
.ff.only.bar{z-index:1}.ff.only.bar .fb{padding:6px 4px 6px 12px}.ff.only{align-self:start;margin:0 calc(var(--g,14px) / 2)}.ff.only .lg{position:static;height:34px;max-width:none;background:none!important;border-radius:20px;padding:0 10px;justify-content:center}
.pop.ex{text-align:left;overscroll-behavior:contain}.pop.ex .big{display:flex;justify-content:center}.pop.ex .big .win{width:64px;height:84px}.pop.ex .pc{text-align:center}
.xt em{display:block;font-style:normal;font-size:11px;color:var(--mut);margin:12px 0 4px}.xt em:first-child,.xt em.sec{margin-top:14px;font-weight:700;letter-spacing:.2px}.xt em.sec{margin-top:18px;padding-top:14px;border-top:1px solid var(--edge)}
.chips.c5{gap:3px}.chips.c5 button{font-size:11.5px;padding:8px 1px;line-height:1.15}
.chips{display:flex;gap:4px}.chips button{flex:1;min-width:0;padding:8px 2px;font-size:12px;border-radius:12px;background:var(--seg)}.chips button.sel{background:#5B9BD5;color:#000;font-weight:600}
.xface{width:100%;justify-content:space-between;padding:8px 12px;margin-top:6px;border-radius:12px;background:var(--seg);font-size:13px}.xface strong{font-size:18px;font-variant-numeric:tabular-nums;color:var(--ic)}
.xr{display:flex;align-items:center;gap:10px;margin-top:8px}.xr .swipe{flex:1}.pop .xr .sl{margin:0}.xr output{width:44px;text-align:right;font-size:12px;font-variant-numeric:tabular-nums}
.xs{display:flex;align-items:center;gap:10px;padding:14px 0 2px;cursor:pointer}.xs span{flex:1;font-size:12.5px}.xs input{position:absolute;opacity:0;width:0;height:0}
.xs b{width:38px;height:22px;border-radius:22px;background:#80808066;position:relative;flex:none}.xs b::after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:16px;background:#fff;transition:left .15s}
.xs input:checked+b{background:#5B9BD5}.xs input:checked+b::after{left:19px}.xs input:focus-visible+b{outline:2px solid #5B9BD5;outline-offset:2px}
.wp{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:3;box-sizing:border-box;width:min(260px,86vw);border-radius:16px;padding:12px;background:var(--bg);box-shadow:0 14px 40px #000c,0 0 0 1px var(--edge);text-align:center}
.xtime strong{font-size:24px;font-variant-numeric:tabular-nums;color:var(--ic)}
.wheels{position:relative;display:flex;justify-content:center;align-items:center;gap:6px;margin-top:4px}.wheels>b{font-size:20px}
.wheels::before{content:"";position:absolute;left:12%;right:12%;top:72px;height:36px;border-radius:12px;background:#5B9BD5;opacity:.28;pointer-events:none}
.wheel{position:relative;width:80px;height:180px;overflow-y:auto;overscroll-behavior:contain;scroll-snap-type:y mandatory;scrollbar-width:none;touch-action:pan-y;-webkit-mask-image:linear-gradient(transparent,#000 32%,#000 68%,transparent);mask-image:linear-gradient(transparent,#000 32%,#000 68%,transparent)}.wheel::-webkit-scrollbar{display:none}
.wheel::before,.wheel::after{content:"";display:block;height:72px}.wheel button{display:block;width:100%;height:36px;padding:0;scroll-snap-align:center;font-size:17px;font-variant-numeric:tabular-nums;opacity:.55;color:var(--fg)}.wheel button.sel{opacity:1;font-size:21px;font-weight:700}
.wp .hint{display:block;margin:4px 0 0;font-size:11px;color:var(--mut)}.wp .hint[hidden]{display:none}
.xd{width:100%;height:40px;margin-top:8px;border-radius:12px;background:#5B9BD5;color:#000;font-weight:600}
.pv{flex:none;min-width:58px;padding:6px 8px;border-radius:10px;background:var(--seg);color:var(--fg);font-size:12px;font-variant-numeric:tabular-nums}.pv:disabled{opacity:.5}
.pnum{display:flex;align-items:center;justify-content:center;gap:4px;margin-top:6px}.pnum span{font-size:18px;color:var(--mut)}
.pnum input{box-sizing:border-box;width:84px;text-align:center;font-size:24px;font-weight:700;font-family:inherit;font-variant-numeric:tabular-nums;color:var(--ic);background:var(--seg);border:0;border-radius:12px;padding:4px 6px}
.wheels.pw::before{left:18%;right:18%}
`;

/* Card editor: display options live in the card, schedule and rules in the integration. */
class ShutterPlanCardEditor extends HTMLElement {
  setConfig(config) {
    /* The own change coming back from Home Assistant draws nothing again. */
    const echo = this._config && JSON.stringify(this._config) === JSON.stringify(config);
    this._config = { ...config };
    if (this._data && !echo) this._render();
  }
  connectedCallback() { this._onStage = (ev) => this._save(ev.detail); window.addEventListener('shutter-plan-stage', this._onStage); }
  disconnectedCallback() { window.removeEventListener('shutter-plan-stage', this._onStage); }
  set hass(hass) {
    this._hass = hass;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
      spCalm(this, this.shadowRoot);
      this._tab = 'covers';
      /* Same dialog (e.g. back from the code editor): go on with the unsaved rules; otherwise start clean. */
      if (spDraft && spDraft.token !== this._config?.rules) spDraft = null;
      if (spDraft || spCache.data) { this._data = spDraft?.data || spCache.data; this._render(); }
      this._loadPicker();
      this._load();
    } else {
      this.shadowRoot.querySelectorAll('ha-selector').forEach((picker) => { picker.hass = hass; });
    }
  }

  /* Home Assistant loads its entity picker only on demand; ask a built-in editor for it. */
  async _loadPicker() {
    if (customElements.get('ha-selector') || !window.loadCardHelpers) return;
    try {
      const card = (await window.loadCardHelpers()).createCardElement({ type: 'entities', entities: [] });
      await card.constructor.getConfigElement();
      await customElements.whenDefined('ha-selector');
      if (this._data) this._render();
    } catch (e) { /* the own search list stays */ }
  }
  async _load() {
    if (spDraft) return;
    try { const now = await this._hass.callWS({ type: 'shutter_plan/get' }); if (spDraft) return; this._data = this._base = spCache.data = now; this._error = ''; }
    catch (e) { this._error = e.message || 'Integration "Shutter Card" nicht eingerichtet'; }
    this._render();
  }
  /* Rules wait for "Speichern": keep them as a draft and tell Home Assistant that the card has changed. */
  _save(changes) {
    const token = Date.now().toString(36);
    spDraft = { token, base: spDraft?.base || spClone(this._base || this._data), data: spClone({ ...this._data, ...changes }) };
    this._data = spDraft.data;
    this._set('rules', token);
    window.dispatchEvent(new CustomEvent('shutter-plan-draft'));
  }
  _set(key, value) {
    this._config = { ...this._config, [key]: value };
    if (key === 'head_tap') { delete this._config.stages; delete this._config.click_head; }
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: this._config }, bubbles: true, composed: true }));
    this._render();
  }

  _allCovers() { return Object.keys(this._hass.states).filter((id) => id.startsWith('cover.') && !this._hass.states[id].attributes.entity_id).sort(); }

  /* A cover that belongs to a device with a fan (e.g. a swivel motor) is not a shutter. */
  _detected(id) {
    if (!['shutter', 'blind'].includes(this._hass.states[id].attributes.device_class)) return false;
    const dev = this._hass.entities?.[id]?.device_id;
    return !dev || !Object.values(this._hass.entities).some((e) => e.device_id === dev && e.entity_id?.startsWith('fan.'));
  }
  _floorsUsed() {
    return spOrder(spByFloor(this._hass, Object.keys(this._data.covers), this._config.floor_of).map((f) => ({ ...f, ids: spSort(f.ids, this._config.order || []) })), this._config.floor_order);
  }
  _chips(attr, current, options) {
    return `<div class="chips">${options.map(([v, t]) => `<button ${attr} data-v="${v}" class="${String(current) === String(v) ? 'sel' : ''}" aria-pressed="${String(current) === String(v)}">${t}</button>`).join('')}</div>`;
  }
  _switch(attr, on, label) { return `<label class="sw"><span>${label}</span><input type="checkbox" ${attr} ${on ? 'checked' : ''}><b></b></label>`; }
  /* Own time picker: two scroll wheels, saved with "Fertig". */
  _clock(key, value, label) {
    const open = this._pick === key;
    const shown = open ? this._wheel : value;
    const wheel = (part) => `<div class="wheel" data-keep="${key}" data-wheel="${part}" aria-label="${part ? 'Minute' : 'Stunde'}"></div>`;
    const evening = key.startsWith('e|');
    return `<div class="clock"><button class="face" data-pick="${key}" data-value="${value}" aria-expanded="${open}"><span>${label}</span><strong>${shown}</strong></button>
      ${open ? `<div class="wheels">${wheel(0)}<b>:</b>${wheel(1)}</div><button class="done" data-done="${key}">Fertig</button>` : ''}
      ${evening ? `<small class="hint" ${shown < '12:00' ? '' : 'hidden'}>Nach Mitternacht: zählt zum Vorabend.</small>` : ''}</div>`;
  }
  _wheels() {
    this.shadowRoot.querySelectorAll('[data-wheel]').forEach((el) => {
      if (el.firstChild) return;
      const part = Number(el.dataset.wheel);
      spWheel(el, part ? 60 : 24, Number(this._wheel.split(':')[part]), (n) => {
        const time = this._wheel.split(':');
        time[part] = String(n).padStart(2, '0');
        this._wheel = time.join(':');
        const clock = el.closest('.clock');
        clock.querySelector('.face strong').textContent = this._wheel;
        const hint = clock.querySelector('.hint');
        if (hint) hint.hidden = this._wheel >= '12:00';
      });
    });
  }
  _setClock(key, value) {
    const [kind, a, b] = key.split('|');
    if (kind === 'w') {
      const w = { ...this._data[a] };
      b.split(',').forEach((day) => { w[day] = spWindowFix(w[day] || SP_PART[a], Number(key.split('|')[3]), value); });
      this._save({ [a]: w });
      return;
    }
    const covers = structuredClone(this._data.covers);
    covers[a][kind === 'm' ? 'morning_time' : 'time'] = value;
    this._save({ covers });
  }

  /* Percent value next to a slider: tap opens a floating wheel with a number field; the slider stays. */
  _pv(target, id, value, label) {
    const key = `${target}|${id}`;
    return `<button class="pv" data-epct="${spEsc(key)}" data-value="${value}" data-label="${spEsc(label)}" aria-label="${spEsc(label)}: Zahl eingeben">${value} %</button>`;
  }
  _pvPanel(target, id) { return this._pct?.key === `${target}|${id}` ? `<div class="anchor">${spPctPanel(this._pct, 'wpe')}</div>` : ''; }

  _summary(c) {
    const morning = { auto: 'auto', time: `um ${c.morning_time || '07:00'}`, position: `bis ${c.morning_position ?? 50} %`, manual: 'nur manuell' }[spMorning(c)];
    const evening = { close: 'auto', midnight: `um ${c.time || '00:00'} zu`, position: `bis ${c.position ?? 20} %`, manual: 'nur manuell' }[c.evening];
    return `morgens ${morning} · abends ${evening}`;
  }

  _floorChips(id) {
    const floors = Object.values(this._hass.floors || {}).sort((a, b) => (a.level ?? 50) - (b.level ?? 50));
    if (floors.length < 2) return '';
    const current = this._config.floor_of?.[id] || spFloor(this._hass, id).name;
    return `<em>Etage auf der Karte</em>${this._chips(`data-level="${id}"`, current, floors.map((f) => [spEsc(f.name), spEsc(f.name)]))}`;
  }

  _row(id) {
    const c = this._data.covers[id], open = this._sel === id, name = spShort(spName(this._hass, id));
    const hl = !!c.favorite || (this._config.highlight || []).includes(id);
    return `<div class="card ${open ? 'open' : ''} ${hl ? 'hl' : ''}" data-row="${id}"><div class="line">
        <button class="grip" data-grip="${id}" aria-label="${spEsc(name)} verschieben">&#8801;</button>
        <button class="main" data-sel="${id}" aria-expanded="${open}">${spWindow(60, spType(this._config, id, name))}<span><strong>${spEsc(name)}</strong><small>${this._summary(c)}</small></span>${spTri(open)}</button></div>
      ${open ? `<div class="body"><em>Morgens</em>${this._chips(`data-morning="${id}"`, spMorning(c), [['auto', 'Auto'], ['time', 'Uhrzeit'], ['position', 'Teilweise'], ['manual', 'Manuell']])}
        ${spMorning(c) === 'time' ? this._clock(`m|${id}`, c.morning_time || '07:00', 'Öffnet um') : ''}
        ${spMorning(c) === 'position' ? `<div class="range"><input type="range" min="0" max="100" value="${c.morning_position ?? 50}" class="pos" dir="rtl" style="--p:${c.morning_position ?? 50}%" data-mpos="${id}" aria-label="Öffnet bis">${this._pv('m', id, c.morning_position ?? 50, 'Öffnet bis')}</div>${this._pvPanel('m', id)}` : ''}
        <em>Abends</em>${this._chips(`data-mode="${id}"`, c.evening, [['close', 'Auto'], ['midnight', 'Uhrzeit'], ['position', 'Teilweise'], ['manual', 'Manuell']])}
        ${c.evening === 'midnight' ? this._clock(`e|${id}`, c.time || '00:00', 'Schließt um') : ''}
        ${c.evening === 'position' ? `<div class="range"><input type="range" min="0" max="100" value="${c.position ?? 20}" class="pos" dir="rtl" style="--p:${c.position ?? 20}%" data-pos="${id}" aria-label="Schließt bis">${this._pv('p', id, c.position ?? 20, 'Schließt bis')}</div>${this._pvPanel('p', id)}` : ''}
        <em>Kurzname auf der Karte <button class="info" data-shinfo aria-label="Erklärung" aria-expanded="${!!this._shinfo}">i</button></em>${this._shinfo ? '<p class="help">Steht nur am Fenster auf der Karte, das Popup zeigt den Namen. Ein senkrechter Strich | setzt den Zeilenumbruch selbst: Arbeits|zimmer ergibt Arbeits- und zimmer, Kleines|Fenster zwei Zeilen ohne Bindestrich.</p>' : ''}
        <div class="tf"><input type="text" data-short="${id}" value="${spEsc(this._config.short?.[id] || '')}" placeholder="${spEsc(name)}"><button class="clr" data-clr aria-label="Leeren">&times;</button></div>
        ${this._floorChips(id)}
        <em class="sec">Bei Alle- und Etagentasten</em>${this._chips(`data-skip="${id}"`, spSkip(c), SP_SKIPS).replace('class="chips"', 'class="chips c5"')}
        ${this._contact(id, c)}
        ${this._switch(`data-fav="${id}"`, hl, 'Favorit (hervorgehoben)')}
        ${hl ? `<div class="sub">${this._switch(`data-keep="${id}"`, spKeep({ ...SP_DEFAULTS, ...this._config }, this._data.covers, id), spKeepLabel({ ...SP_DEFAULTS, ...this._config }))}</div>` : ''}
        <em>Fenstertyp</em><div class="types">${Object.entries(SP_TYPES).map(([k, [label]]) => `<button data-type="${id}" data-v="${k}" class="${spType(this._config, id, name) === k ? 'sel' : ''}">${spWindow(70, k)}<span>${label}</span></button>`).join('')}</div>
        <div class="acts"><button data-step="-1" data-id="${id}">Nach vorne</button><button data-step="1" data-id="${id}">Nach hinten</button>
        <button data-copy="${id}">Regel für ganze Etage</button><button class="del" data-remove="${id}">Entfernen</button></div></div>` : ''}</div>`;
  }

  /* Contact that blocks lowering, and who gets the messages (shared by all windows with a contact). */
  _contact(id, c) {
    const phones = Object.keys(this._hass.services?.notify || {}).filter((n) => n.startsWith('mobile_app_')).sort(), on = this._data.notify || [];
    const label = (n) => spEsc(n.replace('mobile_app_', '').replace(/_/g, ' '));
    return `<em class="sec">Tür- oder Fensterkontakt <button class="info" data-cinfo aria-label="Erklärung" aria-expanded="${!!this._cinfo}">i</button></em>
      ${this._cinfo ? '<p class="help">Die Stellung des Kontakts erscheint am Fenster und im Popup.<br><b>Fliegengitter-Modus:</b> Für Fliegengittertüren und alles andere, was dem Rollladen im Weg stehen kann. Das Fenster fährt nur herunter, solange der Kontakt geschlossen meldet. Hoch geht immer. Öffnet sich der Kontakt beim Schließen, stoppt der Rollladen.<br><b>Kontakt nicht erreichbar oder Batterie schwach:</b> Herunter geht nur noch mit den Tasten und dem Slider dieses Fensters, nicht mit Automatik, Alle- und Etagentasten.<br><b>Wandtaster und andere Apps</b> laufen an der Prüfung vorbei; dort wird bei offenem Kontakt sofort gestoppt.<br><b>Meldungen</b> gelten für alle Fenster im Fliegengitter-Modus. Ohne Auswahl erscheinen sie in Home Assistant.</p>' : ''}
      ${customElements.get('ha-selector') ? `<div data-contact="${id}" data-keep="${id}"></div>` : `<input type="text" data-contacttext="${id}" placeholder="binary_sensor. …" value="${spEsc(c.contact || '')}">`}
      ${c.contact ? this._switch(`data-lock="${id}"`, spLocks(c), 'Fliegengitter-Modus (Runter sperren, wenn offen)') : ''}
      ${spLocks(c) && phones.length ? `<div class="sub"><em>Meldungen an</em>${phones.map((n) => this._switch(`data-notify="${n}"`, on.includes(n), label(n))).join('')}</div>` : ''}`;
  }

  /* Search all cover entities, including groups and ones that were not detected. */
  _adder() {
    if (customElements.get('ha-selector')) return '<h3>Entität hinzufügen</h3><div data-picker data-keep="add"></div><p>Zur Auswahl stehen alle Entitäten vom Typ "cover".</p>';
    const list = Object.keys(this._hass.states).filter((id) => id.startsWith('cover.') && !this._data.covers[id]).sort((a, b) => spName(this._hass, a).localeCompare(spName(this._hass, b)));
    return `<button class="add" data-adding aria-expanded="${!!this._adding}">+ Entität hinzufügen</button>` + (this._adding
      ? `<input type="text" data-search placeholder="Name oder Entitäts-ID suchen" value="${spEsc(this._query || '')}"><div class="pick">${list.map((id) => `<button data-add="${id}" data-text="${spEsc(`${spName(this._hass, id)} ${id}`.toLowerCase())}"><strong>${spEsc(spName(this._hass, id))}</strong><small>${spEsc(id)}${this._hass.states[id].attributes.entity_id ? ' · Gruppe' : ''}</small></button>`).join('')}</div>
        <p>Hinzufügbar sind alle Entitäten vom Typ "cover".</p>` : '');
  }
  _filter() {
    const words = (this._query || '').toLowerCase().split(' ').filter(Boolean);
    this.shadowRoot.querySelectorAll('.pick button').forEach((b) => { b.hidden = !words.every((w) => b.dataset.text.includes(w)); });
  }

  _covers() {
    const used = this._data.covers;
    const all = this._allCovers();
    const free = all.filter((id) => !used[id] && this._detected(id));
    return '<p>Antippen zum Einstellen. Reihenfolge am Griff &#8801; ziehen.</p>' +
      this._floorsUsed().map((f) => `<h3>${spEsc(f.name)}</h3><div class="list">${f.ids.map((id) => this._row(id)).join('')}</div>`).join('') +
      (free.length ? `<h3>Noch nicht verwendet</h3><div class="chips wrap">${free.map((id) => `<button data-add="${id}">+ ${spEsc(spShort(spName(this._hass, id)))}</button>`).join('')}</div>` : '') +
      this._adder();
  }

  _times() {
    const d = this._data;
    const same = (days) => ['morning', 'evening'].every((p) => days.every((k) => JSON.stringify(d[p][k]) === JSON.stringify(d[p][days[0]])));
    const row = (days, label) => `<div class="card pad"><strong>${label}</strong>${[['morning', 'Morgens'], ['evening', 'Abends']].map(([p, t]) => {
      const w = d[p][days[0]], k = days.join(',');
      return this._switch(`data-on="${p}" data-days="${k}"`, w, t) + (w ? [0, 1].map((i) => this._clock(`w|${p}|${k}|${i}`, w[i], i ? 'spätestens' : 'frühestens')).join('') : '');
    }).join('')}</div>`;
    return '<p>Morgens fährt es bei Sonnenaufgang, abends bei Sonnenuntergang, jeweils innerhalb des Zeitfensters.</p>' + SP_GROUPS.map(([key, label, days]) => {
      const split = this['_split_' + key] || !same(days);
      return (split ? days.map((k) => row([k], SP_DAYS.find((x) => x[0] === k)[1])).join('') : row(days, label)) +
        (same(days) ? `<button class="link" data-split="${key}">${split ? 'Tage zusammenfassen' : `${label}: Tage einzeln einstellen`}</button>` : '');
    }).join('');
  }

  _persons() {
    const list = Object.keys(this._hass.states).filter((id) => id.startsWith('person.'));
    const rules = [['all_away', 'Alle weg'], ['any_away', 'Jemand weg'], ['any_home', 'Jemand da'], ['all_home', 'Alle da'], ['always', 'Immer']];
    const when = { morning: 'all_away', evening: 'all_away', ...this._data.when };
    return `<div class="card pad">${[['morning', 'Morgens fahren, wenn'], ['evening', 'Abends fahren, wenn']].map(([p, t]) => `<em>${t}</em>${this._chips(`data-when="${p}"`, when[p], rules).replace('class="chips"', 'class="chips wrap"')}`).join('')}</div>` +
      '<h3>Wer zählt dazu?</h3><p>Ist niemand ausgewählt, fährt die Automatik immer.</p>' +
      `<div class="card pad">${list.map((id) => this._switch(`data-person="${id}"`, this._data.persons.includes(id), spEsc(spName(this._hass, id)))).join('')}</div>`;
  }

  /* Symbols of the Smart-Home-Icons: one tab per style, the choice sets symbol and style. */
  _symbols(c, tf) {
    const style = spStyle(c.icon_style), tab = this._symTab || style, icon = c.head_icon || '';
    const names = !window.shiBilder ? [] : tab === 'linie' ? [...new Set([...window.shiBilder('3d-frei'), ...window.shiBilder('icon-frei')])].sort() : window.shiBilder(tab);
    return `<div class="stabs">${SP_STYLES.map(([v, t]) => `<button data-symtab="${v}" class="${tab === v ? 'sel' : ''}">${t}</button>`).join('')}</div>
      <div class="syms"><button data-sympick="" data-st="${tab}" class="auto${!icon && tab === style ? ' sel' : ''}">Standard</button>${names.map((n) => `<button data-sympick="shi:${n}" data-st="${tab}" class="${icon === `shi:${n}` && tab === style ? 'sel' : ''}" title="${n}">${spSymHtml(`shi:${n}`, tab, 'ps', 26)}</button>`).join('')}</div>
      ${window.shiBild ? '' : '<p>Für die Bildsymbole die Smart-Home-Icons (ab 1.6.0) über den Marketplace installieren.</p>'}<em>Oder Symbol aus Home Assistant, z. B. mdi:window-shutter</em>${tf('data-symtext', icon.startsWith('shi:') ? '' : icon, 'mdi:…')}`;
  }

  _group(key, title, summary, body) {
    this._grp ??= new Set(['karte']);
    const open = this._grp.has(key);
    return `<div class="card grp"><button class="gh" data-grp="${key}" aria-expanded="${open}"><span><strong>${title}</strong><small>${spEsc(summary)}</small></span>${spTri(open)}</button>${open ? `<div class="gb">${body}</div>` : ''}</div>`;
  }

  _view() {
    const c = { ...SP_DEFAULTS, ...this._config };
    if (c.safety === 'both') c.safety = 'either';
    c.safety_auto_mode = c.safety_auto_mode || (c.safety_auto ? 'same' : 'off');
    const pick = (key, label, options) => `<em>${label}</em>${this._chips(`data-cfg="${key}"`, c[key], options)}`;
    const info = (attr, open, text) => `<button class="info" ${attr} aria-label="Erklärung" aria-expanded="${!!open}">i</button>`;
    const tf = (attr, value, ph = ' ') => `<div class="tf"><input type="text" ${attr} value="${spEsc(value)}" placeholder="${spEsc(ph)}"><button class="clr" data-clr aria-label="Leeren">&times;</button></div>`;
    const floors = this._floorsUsed();
    const gathered = c.floor_place === 'top' || c.floor_flow;
    const buttonsName = { all: 'Alle zusammen', floors: 'Je Stockwerk', inline: 'Kompakt', inline_slider: 'Kompakt + Slider' }[c.buttons];
    const controlsName = { both: 'Knöpfe und Slider', buttons: 'Knöpfe', slider: 'Slider', none: 'ohne Bedienung' }[c.controls];
    const favIds = floors.flatMap((f) => f.ids).filter((id) => this._data.covers[id].favorite || (c.highlight || []).includes(id));
    const favCount = favIds.length;

    const karte = `<em>Titel</em>${tf('data-title', c.title)}` +
      pick('columns', 'Fenster je Zeile', SP_NUMS.map((n) => [n, String(n)])) +
      `<em>Fenster je Zeile auf breiten Karten ${info('data-winfo', this._winfo)}</em>` +
      (this._winfo ? `<p class="help">Gilt, sobald die Karte mindestens ${SP_WIDE} px breit ist, zum Beispiel am Tablet oder PC. Entscheidend ist die Breite der Karte, nicht das Gerät. Etagen und Favoriten können dafür eine eigene Zahl bekommen.<br>Bei 7 oder 8 je Zeile zeigen sehr schmale Kacheln nur die Knöpfe, den Slider gibt es dann im Popup.</p>` : '') +
      this._chips('data-widecols', spNum(c.wide_cols, ''), [['', 'Wie oben'], ...SP_NUMS.map((n) => [n, String(n)])]).replace('class="chips"', 'class="chips cn"') +
      `<em>Kopfzeile antippen ${info('data-stinfo', this._stinfo)}</em>` +
      (this._stinfo ? '<p class="help"><b>Alles darunter:</b> ein Tipp auf die Kopfzeile lässt nur Kopfzeile und Alle-Tasten stehen, der nächste Tipp holt die vorige Ansicht zurück.<br><b>Favoriten:</b> ein Tipp klappt nur den Favoritenbereich auf und zu.<br><b>Nichts:</b> die Kopfzeile reagiert nicht.<br>Der Pfeil bei Einzelne Fenster klappt immer nur die Etagen mit ihren Fenstern. Jedes Gerät merkt sich seine Ansicht.</p>' : '') +
      this._chips('data-cfg="head_tap"', spHead(c), [['none', 'Nichts'], ['favs', 'Favoriten'], ['all', 'Alles darunter']]) +
      this._switch('data-icons', c.show_icons, 'Symbol in der Kopfzeile') +
      (c.show_icons ? `<button class="colorfold" data-symfold aria-expanded="${!!this._symOpen}"><span>Symbol wählen</span><i class="mini">${spSymHtml(c.head_icon || 'shi:rollladen', spStyle(c.icon_style), 'pv-sym', 24)}</i>${spTri(this._symOpen)}</button>${this._symOpen ? this._symbols(c, tf) : ''}` : '');

    const tasten = pick('buttons', 'Tasten oben', [['all', 'Alle zusammen'], ['floors', 'Je Stockwerk'], ['inline', 'Kompakt'], ['inline_slider', 'Kompakt + Slider']]) +
      (c.floor_flow ? '' : pick('floor_place', 'Etagenschalter', [['panel', 'In der Etage'], ['top', 'Oben gesammelt']])) +
      (gathered ? pick('floor_show', 'Oben sichtbar, wenn die Karte', [['closed', 'zu ist'], ['open', 'offen ist'], ['both', 'immer']]) : '') +
      (c.buttons === 'floors' || gathered ? '<em>Angezeigte Stockwerke</em>' + floors.map((f) => this._switch(`data-floor="${spEsc(f.name)}"`, !spHidden(c, floors.map((x) => x.name)).includes(f.name), spEsc(f.name))).join('') : '') +
      pick('safety', `Schutz vor versehentlichem Antippen ${info('data-info', this._info)}`, [['off', 'Aus'], ['hold', 'Gedrückt halten'], ['double', 'Zweimal tippen'], ['either', 'Halten oder zweimal']]).replace('class="chips"', 'class="chips wrap"') +
      (this._info ? '<p class="help">Gilt für alle Tasten, die einen Rollladen fahren. Stopp reagiert immer sofort. Der Automatik-Schalter hat seine eigene Auswahl, unabhängig vom Schutz der Tasten; Wie oben nimmt dieselbe Stufe wie die Tasten.<br><b>Aus:</b> ein Tippen fährt.<br><b>Gedrückt halten:</b> Taste etwa eine halbe Sekunde halten, bis sie gefüllt ist.<br><b>Zweimal tippen:</b> erstes Tippen färbt die Taste gelb, ein zweites innerhalb von 2,5 Sekunden fährt.<br><b>Halten oder zweimal:</b> beides fährt, ein einzelnes kurzes Tippen nicht.</p>' : '') +
      pick('safety_auto_mode', 'Schutz für den Automatik-Schalter', [['same', 'Wie oben'], ['off', 'Aus'], ['hold', 'Gedrückt halten'], ['double', 'Zweimal tippen'], ['either', 'Halten oder zweimal']]).replace('class="chips"', 'class="chips wrap"');

    const kacheln = pick('controls', 'Direkt in der Kachel', [['both', 'Beides'], ['buttons', 'Knöpfe'], ['slider', 'Slider'], ['none', 'Keine']]) +
      `<em>Popup beim Antippen ${info('data-pinfo', this._pinfo)}</em>` +
      (this._pinfo ? '<p class="help">Tippst du ein Fenster an, erscheinen im Popup die Automation-Einstellungen nur für dieses Fenster: Morgens, Abends, Uhrzeit, Teilweise-Wert und Verhalten bei Alle- und Etagentasten sowie Etagen-Slidern (Normal, Nicht hoch, Nicht runter, Nie, Wie Auto – Wie Auto fährt genau wie für die Automation eingestellt). Änderungen gelten sofort. Wer das darf, bestimmt der Schalter Automatik-Schalter unter Zugriff: aus = nur Administratoren, an = alle Benutzer.</p>' : '') +
      this._switch('data-popupex', c.popup_extras, 'Automation-Extras im Popup einstellbar');

    const hervor = `<button class="colorfold" data-colorfold aria-expanded="${!!this._colorOpen}"><span>Farbe der Hervorhebung</span><s style="background:${spColor(c.highlight_color)}"></s>${spTri(this._colorOpen)}</button>` +
      (this._colorOpen ? `<div class="swatches">${[...SP_COLORS, ...SP_COLORS_MORE].map((x) => `<button data-color="${x}" style="background:${x}" class="${spColor(c.highlight_color).toUpperCase() === x ? 'on' : ''}" aria-label="${x}"></button>`).join('')}</div>
      <em>Frei wählen</em><div class="range"><input class="hue" type="range" min="0" max="100" value="12" data-hue aria-label="Farbton"></div>
      <div class="hex"><s style="background:${spColor(c.highlight_color)}"></s><input type="text" data-hex value="${spColor(c.highlight_color)}" maxlength="7" aria-label="Farbcode"></div>` : '') +
      `<em>Stärke der Hervorhebung</em><div class="range"><input type="range" min="0" max="100" value="${c.highlight_strength}" class="pos int" style="--p:${c.highlight_strength}%" data-hlstr aria-label="Stärke">${this._pv('h', 'strength', c.highlight_strength, 'Stärke der Hervorhebung')}</div>${this._pvPanel('h', 'strength')}`;

    const perFloor = floors.map((f, i) => {
      const n = spEsc(f.name), col = c.floor_color?.[f.name] || '', copen = this._fcopen?.has(f.name);
      const shown = col || (c.floor_tone === 'same' ? '#8497B0' : SP_TONES[i % SP_TONES.length]);
      const colorName = col ? (SP_FLOOR_COLORS.find(([, hex]) => hex === col)?.[0] || 'eigene') : 'Standard';
      const sum = [`${c.floor_cols?.[f.name] || 'Standard'} Fenster je Zeile`, colorName, c.floor_flow && c.floor_right?.[f.name] ? 'rechtsbündig' : '', c.floor_flow && c.floor_lead?.[f.name] ? 'Teilzeile oben' : ''].filter(Boolean).join(', ');
      const body = `<em>Reihenfolge</em><div class="acts"><button data-forder="${n}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>Nach oben</button><button data-forder="${n}" data-dir="1" ${i === floors.length - 1 ? 'disabled' : ''}>Nach unten</button></div>` +
        `<em>Fenster je Zeile</em>${this._chips(`data-fcols="${n}"`, c.floor_cols?.[f.name] || '', [['', 'Standard'], ...SP_NUMS.map((x) => [x, String(x)])]).replace('class="chips"', 'class="chips cn"')}` +
        (spNum(c.wide_cols, 0) ? `<em>Fenster je Zeile auf breiten Karten</em>${this._chips(`data-fcolsw="${n}"`, c.floor_cols_wide?.[f.name] || '', [['', 'Standard'], ...SP_NUMS.map((x) => [x, String(x)])]).replace('class="chips"', 'class="chips cn"')}` : '') +
        `<button class="colorfold" data-fcfold="${n}" aria-expanded="${!!copen}"><span>Farbe des Rahmens</span><s style="background:${shown}"></s>${spTri(copen)}</button>` +
        (copen ? `<div class="fsw">${[['Standard', ''], ...SP_FLOOR_COLORS].map(([name, hex]) => `<button data-fcolor="${n}" data-v="${hex}" class="${col === hex ? 'on' : ''}" ${hex ? `style="background:${hex}"` : ''} aria-label="${name}">${name}</button>`).join('')}</div>` : '') +
        (c.floor_flow ? `<em>Unvollständige Zeile</em>${this._chips(`data-flead="${n}"`, c.floor_lead?.[f.name] ? 'start' : 'end', [['end', 'Unten'], ['start', 'Oben, rechts']])}` : '') +
        (c.floor_flow ? `<em>Letzte Zeile</em>${this._chips(`data-fright="${n}"`, c.floor_right?.[f.name] ? 'right' : 'left', [['left', 'Linksbündig'], ['right', 'Rechtsbündig']])}` : '') +
        (c.floor_flow && i > 0 ? `<em>Beginn</em>${this._chips(`data-brk="${n}"`, c.floor_break?.[f.name] === 'new' ? 'new' : 'cont', [['cont', 'Fortlaufend'], ['new', 'Neue Zeile']])}` : '');
      return `<div class="card pad"><div class="fhead2"><strong>${n}</strong><small>${spEsc(sum)}</small></div>${body}</div>`;
    }).join('');
    const etagen = `<em>Anordnung ${info('data-finfo', this._finfo)}</em>` +
      (this._finfo ? '<p class="help">Fortlaufend: eine Etage beginnt nicht in einer neuen Zeile, sondern setzt die Reihe der vorigen fort. Jede Etage behält einen eigenen Rahmen mit ihrem Namen, auch wenn er mitten in der Zeile endet oder in der nächsten weitergeht. Die Etagentasten stehen dann oben gesammelt.<br><b>Verbinden:</b> geht eine Etage über mehrere Zeilen, bilden die Teile einen durchgehenden Rahmen, soweit sie übereinander liegen.<br><b>Letzte Zeile rechtsbündig:</b> je Etage unter Je Etage anpassen; die letzte Zeile der Etage schließt rechts mit dem Rest der Etage ab.<br><b>Wechselnd:</b> benachbarte Etagen haben abwechselnd andere Pastelltöne.<br><b>Einheitlich:</b> alle Rahmen im gleichen Ton.<br><b>Je Etage anpassen:</b> Reihenfolge, Fenster je Zeile (1 bis 8, unabhängig vom Standard), Rahmenfarbe und bei fortlaufend, ob die Etage in der Reihe oder in einer neuen Zeile beginnt.</p>' : '') +
      this._switch('data-flow', c.floor_flow, 'Etagen fortlaufend in der Reihe') +
      (c.floor_flow ? this._switch('data-fjoin', c.floor_join !== false, 'Rahmen einer Etage über mehrere Zeilen verbinden') : '') +
      (c.floor_flow ? pick('floor_tone', 'Farbe der Rahmen', [['alt', 'Wechselnd'], ['same', 'Einheitlich']]) : '') +
      this._switch('data-clickfloor', c.click_floor, 'Klick auf eine Etagenzeile klappt die Etage auf und zu') +
      `<button class="colorfold" data-advfold aria-expanded="${!!this._adv}"><span>Je Etage anpassen</span>${spTri(this._adv)}</button>` + (this._adv ? perFloor : '');

    const favoriten = `<em>Favoriten ${info('data-favinfo', this._favinfo)}</em>` +
      (this._favinfo ? '<p class="help">Favoriten sind Fenster, die du schnell erreichen willst. Sie sind immer farbig hervorgehoben (Stärke 0 % schaltet die Farbe ab). Du legst sie hier fest oder, wenn die Sterne eingeschaltet sind, mit dem Stern am Fenster. Beides ist dasselbe und gilt für alle Geräte, jeder Benutzer darf Sterne antippen.<br><b>Im Favoritenbereich</b> (Platz ganz oben): je Favorit, ob er im Block unter der Kopfzeile steht; sonst ist er nur in seiner Etage hervorgehoben. Der Pfeil bei Einzelne Fenster ändert den Block nicht.<br><b>Zugeklappt sichtbar</b> (Platz in der Etage): je Favorit, ob er bei zugeklappter Karte bzw. Etage stehen bleibt.<br><b>Ganz oben:</b> eigener Block unter der Kopfzeile, mit eigener Zahl Felder je Zeile.<br><b>In der Etage oben:</b> Favoriten stehen vor den anderen Fenstern ihrer Etage.<br><b>Felder je Zeile:</b> bei 1 oder 2 werden die Fenster flache Zeilen wie die Etagentasten, ab 3 Kacheln. Das gilt überall in der Karte.</p>' : '') +
      this._switch('data-favstar', c.fav_star, 'Sterne an den Fenstern anzeigen') +
      pick('fav_place', 'Platz', [['floor', 'In der Etage oben'], ['top', 'Ganz oben']]) +
      (c.fav_place === 'floor' ? this._switch('data-favkeep', c.fav_floor_keep, 'Auch bei zugeklappter Etage zeigen')
        : `<em>Felder je Zeile</em>${this._chips('data-favcols', spNum(c.fav_cols, ''), [['', 'Wie Karte'], ...SP_NUMS.map((x) => [x, String(x)])]).replace('class="chips"', 'class="chips cn"')}` +
          (spNum(c.wide_cols, 0) ? `<em>Felder je Zeile auf breiten Karten</em>${this._chips('data-favcolsw', spNum(c.fav_cols_wide, ''), [['', 'Wie Karte'], ...SP_NUMS.map((x) => [x, String(x)])]).replace('class="chips"', 'class="chips cn"')}` : '')) +
      `<em>${c.fav_place === 'floor' ? 'Favoriten und zugeklappt sichtbar' : 'Favoriten und Favoritenbereich'}</em>` + floors.map((f) => f.ids.map((id) => {
        const fav = favIds.includes(id), nm = spEsc(spShort(spName(this._hass, id)));
        return this._switch(`data-fav="${id}"`, fav, nm) + (fav ? `<div class="sub">${this._switch(`data-keep="${id}"`, spKeep(c, this._data.covers, id), spKeepLabel(c))}</div>` : '');
      }).join('')).join('');

    const zugriff = this._switch('data-autoall', !!this._data.auto_everyone, 'Automatik-Schalter und Popup-Extras für alle Benutzer bedienbar (sonst nur Administratoren)');

    return this._group('karte', 'Karte', `${c.columns} Fenster je Zeile${spNum(c.wide_cols, 0) ? ` (breit ${c.wide_cols})` : ''}, Kopfzeile: ${{ none: 'nichts', favs: 'Favoriten', all: 'alles darunter' }[spHead(c)]}`, karte) +
      this._group('tasten', 'Kopfzeile und Schutz', `${buttonsName}, Schutz ${c.safety === 'off' ? 'aus' : 'an'}`, tasten) +
      this._group('kacheln', 'Kacheln und Popup', `${controlsName}, Popup-Extras ${c.popup_extras ? 'an' : 'aus'}`, kacheln) +
      this._group('etagen', 'Etagen', c.floor_flow ? 'fortlaufend in der Reihe' : 'je Etage getrennt', etagen) +
      this._group('favoriten', 'Favoriten', `${favCount ? `${favCount} Favoriten` : 'keine Favoriten'}, Hervorhebung ${c.highlight_strength} %`, favoriten + hervor) +
      this._group('zugriff', 'Zugriff', this._data.auto_everyone ? 'alle Benutzer' : 'nur Administratoren', zugriff);
  }

  _render() {
    if (!this._config) return;
    const d = this._data;
    const tabs = [['covers', 'Fenster'], ['times', 'Zeiten'], ['persons', 'Anwesenheit'], ['view', 'Anzeige']];
    const body = d ? { covers: () => this._covers(), times: () => this._times(), persons: () => this._persons(), view: () => this._view() }[this._tab]() : '';
    spPatch(this.shadowRoot, `<style>${SP_EDIT_CSS}:host{--hl:${spColor(this._config.highlight_color)}}</style><div class="tabs">${tabs.map(([k, t]) => `<button data-tab="${k}" class="${this._tab === k ? 'sel' : ''}">${t}</button>`).join('')}</div>
    <div>${this._error ? `<p class="err">${spEsc(this._error)}</p>` : ''}</div><div>${body}</div>
    <p>Alle Änderungen gelten erst nach "Speichern".</p><div class="foot"><a href="https://github.com/LinnFidelius/shutter-plan/issues/new/choose" target="_blank" rel="noopener">Fehler melden oder Wunsch äußern</a><span>Shutter Card ${SP_VERSION}</span></div>`);
    this._bind();
  }

  /* New order of one floor; other floors keep theirs. */
  _reorder(ids) {
    this._set('order', this._floorsUsed().flatMap((f) => (f.ids.includes(ids[0]) ? ids : f.ids)));
  }

  _drag(grip, ev) {
    ev.preventDefault();
    const row = grip.closest('[data-row]'), list = row.parentElement;
    grip.setPointerCapture(ev.pointerId);
    row.classList.add('drag');
    const move = (e) => {
      const before = [...list.children].find((el) => el !== row && e.clientY < el.getBoundingClientRect().top + el.offsetHeight / 2);
      if (before !== row.nextElementSibling) {
        // Move the neighbours, not the dragged row, so the pointer capture survives.
        const rest = [...list.children].filter((el) => el !== row);
        const at = before ? rest.indexOf(before) : rest.length;
        rest.slice(0, at).forEach((el) => list.insertBefore(el, row));
        rest.slice(at).reverse().forEach((el) => list.insertBefore(el, row.nextElementSibling));
      }
    };
    const end = () => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', end);
      grip.removeEventListener('pointercancel', end);
      this._reorder([...list.children].map((el) => el.dataset.row));
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
  }

  _bind() {
    const q = (sel, ev, fn) => spOn(this.shadowRoot, sel, ev, (el, e) => { e.stopPropagation(); fn(el, e); });
    q('[data-tab]', 'click', (el) => { this._tab = el.dataset.tab; this._render(); });
    if (!this._data) return;
    const covers = () => structuredClone(this._data.covers);
    const cover = (id, change) => { const c = covers(); Object.assign(c[id], change); this._save({ covers: c }); };
    const add = (id) => { const c = covers(); c[id] = { open: true, evening: 'close', position: 20 }; this._sel = id; this._save({ covers: c }); };
    this.shadowRoot.querySelectorAll('.swipe').forEach(spSwipe);
    q('[data-sel]', 'click', (el) => { this._sel = this._sel === el.dataset.sel ? null : el.dataset.sel; this._render(); });
    q('[data-grip]', 'pointerdown', (el, e) => this._drag(el, e));
    q('[data-step]', 'click', (el) => {
      const ids = [...this._floorsUsed().find((f) => f.ids.includes(el.dataset.id)).ids];
      const i = ids.indexOf(el.dataset.id), j = i + Number(el.dataset.step);
      if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      this._reorder(ids);
    });
    q('[data-copy]', 'click', (el) => {
      const c = covers(), rule = c[el.dataset.copy];
      this._floorsUsed().find((f) => f.ids.includes(el.dataset.copy)).ids.forEach((id) => {
        /* The contact belongs to one window and is never copied. */
        const { contact, lock } = c[id];
        c[id] = { ...rule };
        delete c[id].contact;
        delete c[id].lock;
        if (contact) Object.assign(c[id], { contact, ...(lock === undefined ? {} : { lock }) });
      });
      this._save({ covers: c });
    });
    q('[data-add]', 'click', (el) => add(el.dataset.add));
    const slot = this.shadowRoot.querySelector('[data-picker]');
    if (slot?.firstChild) slot.firstChild.selector = { entity: { filter: { domain: 'cover' }, exclude_entities: Object.keys(this._data.covers) } };
    else if (slot) {
      const picker = document.createElement('ha-selector');
      picker.hass = this._hass;
      picker.selector = { entity: { filter: { domain: 'cover' }, exclude_entities: Object.keys(this._data.covers) } };
      picker.required = false;
      picker.addEventListener('value-changed', (e) => { e.stopPropagation(); if (e.detail.value) add(e.detail.value); picker.value = ''; });
      slot.append(picker);
    }
    const setContact = (id, value) => { const c = covers(); if (value) {
        c[id].contact = value;
        /* A door contact usually stands for something in the way; a window contact only shows its state. */
        c[id].lock = this._hass.states[value]?.attributes.device_class === 'door';
      } else { delete c[id].contact; delete c[id].lock; }
      this._save({ covers: c });
    };
    q('[data-lock]', 'change', (el) => cover(el.dataset.lock, { lock: el.checked }));
    this.shadowRoot.querySelectorAll('[data-contact]').forEach((box) => {
      const id = box.dataset.contact;
      if (box.firstChild) { box.firstChild.value = this._data.covers[id].contact || ''; return; }
      const picker = document.createElement('ha-selector');
      picker.hass = this._hass;
      picker.selector = { entity: { filter: { domain: 'binary_sensor', device_class: ['door', 'window', 'opening', 'garage_door'] } } };
      picker.value = this._data.covers[id].contact || '';
      picker.required = false;
      picker.addEventListener('value-changed', (e) => { e.stopPropagation(); if ((e.detail.value || '') !== (this._data.covers[id].contact || '')) setContact(id, e.detail.value); });
      box.append(picker);
    });
    q('[data-contacttext]', 'change', (el) => setContact(el.dataset.contacttext, el.value.trim()));
    q('[data-cinfo]', 'click', () => { this._cinfo = !this._cinfo; this._render(); });
    q('[data-notify]', 'change', (el) => { const on = this._data.notify || []; this._save({ notify: el.checked ? [...on, el.dataset.notify] : on.filter((n) => n !== el.dataset.notify) }); });
    q('[data-adding]', 'click', () => { this._adding = !this._adding; this._query = ''; this._render(); });
    q('[data-search]', 'input', (el) => { this._query = el.value; this._filter(); });
    this._filter();
    q('[data-remove]', 'click', (el) => { const c = covers(); delete c[el.dataset.remove]; this._save({ covers: c }); });
    q('[data-mode]', 'click', (el) => cover(el.dataset.mode, { evening: el.dataset.v }));
    q('[data-pick]', 'click', (el) => {
      this._pick = this._pick === el.dataset.pick ? null : el.dataset.pick;
      this._wheel = el.dataset.value;
      this._render();
    });
    q('[data-done]', 'click', (el) => { this._pick = null; this._setClock(el.dataset.done, this._wheel); this._render(); });
    this._wheels();
    q('[data-morning]', 'click', (el) => cover(el.dataset.morning, { morning: el.dataset.v, open: el.dataset.v !== 'manual' }));
    const live = (el) => { el.style.setProperty('--p', `${el.value}%`); const out = el.closest('.range')?.querySelector('.pv'); if (out) { out.textContent = `${el.value} %`; out.dataset.value = el.value; } };
    q('[data-mpos]', 'input', live);
    q('[data-mpos]', 'change', (el) => cover(el.dataset.mpos, { morning_position: Number(el.value) }));
    q('[data-type]', 'click', (el) => this._set('types', { ...(this._config.types || {}), [el.dataset.type]: el.dataset.v }));
    q('[data-pos]', 'input', live);
    q('[data-pos]', 'change', (el) => cover(el.dataset.pos, { position: Number(el.value) }));
    q('[data-skip]', 'click', (el) => cover(el.dataset.skip, { skip: el.dataset.v, skip_all: el.dataset.v === 'all' }));
    q('[data-level]', 'click', (el) => {
      const id = el.dataset.level, over = { ...(this._config.floor_of || {}) };
      if (el.dataset.v === spFloor(this._hass, id).name) delete over[id]; else over[id] = el.dataset.v;
      this._set('floor_of', over);
    });
    q('[data-when]', 'click', (el) => this._save({ when: { morning: 'all_away', evening: 'all_away', ...this._data.when, [el.dataset.when]: el.dataset.v } }));
    q('[data-person]', 'change', (el) => this._save({ persons: el.checked ? [...this._data.persons, el.dataset.person] : this._data.persons.filter((p) => p !== el.dataset.person) }));
    const week = (part, days, value) => { const w = { ...this._data[part] }; days.split(',').forEach((k) => { w[k] = value(w[k]); }); this._save({ [part]: w }); };
    q('[data-on]', 'change', (el) => week(el.dataset.on, el.dataset.days, () => (el.checked ? [...SP_PART[el.dataset.on]] : null)));
    q('[data-split]', 'click', (el) => { const k = '_split_' + el.dataset.split; this[k] = !this[k]; this._render(); });
    q('[data-title]', 'change', (el) => this._set('title', el.value));
    q('[data-clr]', 'click', (el) => { const inp = el.previousElementSibling; if (inp.value) { inp.value = ''; inp.dispatchEvent(new Event('change', { bubbles: true })); } });
    q('[data-short]', 'change', (el) => { const m = { ...(this._config.short || {}) }, v = el.value.trim(); if (v) m[el.dataset.short] = v; else delete m[el.dataset.short]; this._set('short', m); });
    q('[data-shinfo]', 'click', () => { this._shinfo = !this._shinfo; this._render(); });
    q('[data-icons]', 'change', (el) => this._set('show_icons', el.checked));
    q('[data-symfold]', 'click', () => { this._symOpen = !this._symOpen; this._render(); });
    q('[data-symtab]', 'click', (el) => { this._symTab = el.dataset.symtab; this._render(); });
    q('[data-sympick]', 'click', (el) => { this._config = { ...this._config, icon_style: el.dataset.st }; this._set('head_icon', el.dataset.sympick); });
    q('[data-symtext]', 'change', (el) => this._set('head_icon', el.value.trim()));
    q('[data-cfg]', 'click', (el) => this._set(el.dataset.cfg, el.dataset.cfg === 'columns' ? Number(el.dataset.v) : el.dataset.v));
    q('[data-clickfloor]', 'change', (el) => this._set('click_floor', el.checked));
    q('[data-brk]', 'click', (el) => {
      const map = { ...(this._config.floor_break || {}) };
      if (el.dataset.v === 'new') map[el.dataset.brk] = 'new'; else delete map[el.dataset.brk];
      this._set('floor_break', map);
    });
    q('[data-grp]', 'click', (el) => { const g = (this._grp ??= new Set(['karte'])); if (g.has(el.dataset.grp)) g.delete(el.dataset.grp); else g.add(el.dataset.grp); this._render(); });
    q('[data-advfold]', 'click', () => { this._adv = !this._adv; this._render(); });
    const flip = (key, name) => { const set = (this[key] ??= new Set()); if (set.has(name)) set.delete(name); else set.add(name); this._render(); };
    q('[data-fcfold]', 'click', (el) => flip('_fcopen', el.dataset.fcfold));
    q('[data-forder]', 'click', (el) => {
      const names = this._floorsUsed().map((f) => f.name), i = names.indexOf(el.dataset.forder), j = i + Number(el.dataset.dir);
      if (j < 0 || j >= names.length) return;
      [names[i], names[j]] = [names[j], names[i]];
      this._set('floor_order', names);
    });
    q('[data-fcols]', 'click', (el) => { const m = { ...(this._config.floor_cols || {}) }; if (el.dataset.v) m[el.dataset.fcols] = Number(el.dataset.v); else delete m[el.dataset.fcols]; this._set('floor_cols', m); });
    q('[data-fcolor]', 'click', (el) => { const m = { ...(this._config.floor_color || {}) }; if (el.dataset.v) m[el.dataset.fcolor] = el.dataset.v; else delete m[el.dataset.fcolor]; this._set('floor_color', m); });
    q('[data-flow]', 'change', (el) => this._set('floor_flow', el.checked));
    q('[data-fjoin]', 'change', (el) => this._set('floor_join', el.checked));
    q('[data-flead]', 'click', (el) => { const m = { ...(this._config.floor_lead || {}) }; if (el.dataset.v === 'start') m[el.dataset.flead] = 'start'; else delete m[el.dataset.flead]; this._set('floor_lead', m); });
    q('[data-fright]', 'click', (el) => { const m = { ...(this._config.floor_right || {}) }; if (el.dataset.v === 'right') m[el.dataset.fright] = true; else delete m[el.dataset.fright]; this._set('floor_right', m); });
    q('[data-popupex]', 'change', (el) => this._set('popup_extras', el.checked));
    q('[data-finfo]', 'click', () => { this._finfo = !this._finfo; this._render(); });
    q('[data-pinfo]', 'click', () => { this._pinfo = !this._pinfo; this._render(); });
    q('[data-favkeep]', 'change', (el) => this._set('fav_floor_keep', el.checked));
    q('[data-autoall]', 'change', (el) => this._save({ auto_everyone: el.checked }));
    q('[data-favstar]', 'change', (el) => this._set('fav_star', el.checked));
    q('[data-favinfo]', 'click', () => { this._favinfo = !this._favinfo; this._render(); });
    q('[data-hlstr]', 'input', live);
    q('[data-epct]', 'click', (el) => { this._pct = this._pct?.key === el.dataset.epct ? null : { key: el.dataset.epct, value: Number(el.dataset.value), label: el.dataset.label }; this._render(); });
    q('[data-pcancel]', 'click', () => { this._pct = null; this._render(); });
    q('[data-pdone]', 'click', () => {
      const [target, id] = this._pct.key.split('|'), v = Number(this._pct.value);
      this._pct = null;
      if (target === 'h') this._set('highlight_strength', v);
      else if (target === 'm') cover(id, { morning_position: v });
      else cover(id, { position: v });
    });
    if (this._pct && !this._pct.live) { this._pct.live = true; spPctBind(this.shadowRoot, this._pct); }
    q('[data-hlstr]', 'change', (el) => this._set('highlight_strength', Number(el.value)));
    q('[data-fav]', 'change', (el) => {
      const id = el.dataset.fav;
      if (!el.checked && (this._config.highlight || []).includes(id)) this._set('highlight', this._config.highlight.filter((x) => x !== id));
      cover(id, { favorite: el.checked });
    });
    /* Visible while folded, per favorite; the first change turns the older card-wide switches into this list. */
    q('[data-keep]', 'change', (el) => {
      const c = { ...SP_DEFAULTS, ...this._config }, ids = Object.keys(this._data.covers).filter((id) => this._data.covers[id].favorite || c.highlight.includes(id));
      const hidden = ids.filter((id) => !spKeep(c, this._data.covers, id)).filter((id) => id !== el.dataset.keep);
      this._set('fav_hidden', el.checked ? hidden : [...hidden, el.dataset.keep]);
    });
    q('[data-widecols]', 'click', (el) => this._set('wide_cols', Number(el.dataset.v) || 0));
    q('[data-winfo]', 'click', () => { this._winfo = !this._winfo; this._render(); });
    q('[data-favcolsw]', 'click', (el) => this._set('fav_cols_wide', Number(el.dataset.v) || 0));
    q('[data-fcolsw]', 'click', (el) => { const m = { ...(this._config.floor_cols_wide || {}) }; if (el.dataset.v) m[el.dataset.fcolsw] = Number(el.dataset.v); else delete m[el.dataset.fcolsw]; this._set('floor_cols_wide', m); });
    q('[data-favcols]', 'click', (el) => this._set('fav_cols', Number(el.dataset.v) || 0));
    q('[data-stinfo]', 'click', () => { this._stinfo = !this._stinfo; this._render(); });
    q('[data-info]', 'click', () => { this._info = !this._info; this._render(); });
    q('[data-colorfold]', 'click', () => { this._colorOpen = !this._colorOpen; this._render(); });
    q('[data-color]', 'click', (el) => this._set('highlight_color', el.dataset.color));
    q('[data-hue]', 'input', (el) => { const c = spHue(el.value * 3.6), box = el.closest('.card'); box.querySelector('.hex s').style.background = c; box.querySelector('[data-hex]').value = c; });
    q('[data-hue]', 'change', (el) => this._set('highlight_color', spHue(el.value * 3.6)));
    q('[data-hex]', 'change', (el) => { const v = el.value.trim().replace(/^#?/, '#').toUpperCase(); if (spColor(v) === v) this._set('highlight_color', v); else el.value = spColor(this._config.highlight_color); });
    q('[data-floor]', 'change', () => {
      const off = [...this.shadowRoot.querySelectorAll('[data-floor]')].filter((x) => !x.checked).map((x) => x.dataset.floor);
      this._config = { ...this._config, floors: [] };
      this._set('floors_off', off);
    });
  }
}

const SP_EDIT_CSS = `
.foot{display:flex;justify-content:space-between;gap:8px;margin-top:14px;font-size:12px;color:var(--secondary-text-color)}.foot a{color:inherit}
.tri{flex:none}.tf{position:relative}.tf input{padding-right:36px!important}.clr{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:28px;height:28px;padding:0;border-radius:50%;background:none;font-size:20px;line-height:1;color:var(--secondary-text-color)}.tf input:placeholder-shown+.clr{display:none}
.stabs{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}.stabs button{flex:1 0 auto;padding:6px 8px;font-size:12px;border-radius:10px}
.syms{display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:4px;max-height:236px;overflow-y:auto;overscroll-behavior:contain;margin-top:6px;color:#5B9BD5}.syms button{padding:4px;height:44px;display:flex;align-items:center;justify-content:center;min-width:0}.syms img{width:34px;height:34px;object-fit:contain}.syms .auto{font-size:11px}.syms button.sel{box-shadow:0 0 0 2px var(--primary-text-color)}
.syms .ps{width:34px;height:34px;display:flex;align-items:center;justify-content:center}.mini{width:26px;height:26px;display:flex;align-items:center;justify-content:center;color:#5B9BD5;flex:none}.mini img{width:26px;height:26px;object-fit:contain}
:host{display:block;font-size:14px;color:var(--primary-text-color);--soft:rgba(128,128,128,.14)}
button{font:inherit;color:inherit;border:0;background:var(--soft);border-radius:12px;padding:8px 10px;cursor:pointer}
button.sel{background:#5B9BD5;color:#000;font-weight:600}
button:disabled{opacity:.4;cursor:default}
.grp{margin-bottom:8px}.gh{width:100%;display:flex;align-items:center;gap:10px;background:none;text-align:left;padding:12px;border-radius:0}.gh span{flex:1;min-width:0;display:flex;flex-direction:column}.gh strong{font-size:14px}.gb{padding:0 12px 12px}.gb>em:first-child{margin-top:0}.gb .card.pad{background:rgba(128,128,128,.1);margin-top:8px}
.fsw{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.fsw button{height:36px;padding:0;font-size:12px;color:#000}.fsw button:not([style]){color:inherit}.fsw button.on{box-shadow:0 0 0 3px var(--primary-text-color)}
.tabs{display:grid;grid-template-columns:repeat(4,auto);gap:3px;padding:3px;background:var(--soft);border-radius:16px;margin-bottom:10px}
.tabs button{background:none;padding:8px 2px;font-size:13px}.tabs button.sel{background:#5B9BD5}
h3{font-size:13px;margin:14px 2px 6px}p{font-size:12px;color:var(--secondary-text-color);margin:8px 2px}
.list{display:flex;flex-direction:column;gap:6px}
.card{background:var(--soft);border-radius:16px;overflow:hidden}.card.hl{box-shadow:inset 0 0 0 1.5px var(--hl)}
.info{width:22px;height:22px;min-width:0;padding:0;border-radius:50%;margin-left:6px;font:italic 700 13px serif;display:inline-flex;align-items:center;justify-content:center;vertical-align:middle}.help{background:var(--soft);border-radius:12px;padding:10px;line-height:1.6}
.colorfold{width:100%;display:flex;align-items:center;gap:10px;margin-top:10px;text-align:left}.colorfold span{flex:1}.colorfold s{width:22px;height:22px;border-radius:7px;flex:none}
.swatches{display:grid;grid-template-columns:repeat(10,1fr);gap:4px;margin-top:8px}.swatches button{height:26px;min-width:0;padding:0;border-radius:7px}.swatches button.on{box-shadow:0 0 0 3px var(--primary-text-color)}
.range input.hue{-webkit-appearance:none;appearance:none;height:18px;border-radius:9px;background:linear-gradient(90deg,#f88,#ff8,#8f8,#8ff,#88f,#f8f,#f88)}.hue::-webkit-slider-thumb{-webkit-appearance:none;width:10px;height:26px;border-radius:5px;background:#fff;box-shadow:0 1px 5px #000a}
.hex{display:flex;gap:8px;align-items:center;margin-top:8px}.hex s{width:36px;height:36px;border-radius:10px;flex:none}
.add{width:100%;margin-top:12px}.pick{display:flex;flex-direction:column;gap:4px;margin-top:6px;max-height:300px;overflow-y:auto}.pick button{text-align:left;display:flex;flex-direction:column}.pick button[hidden]{display:none}
.chips.wrap button.sel{background:#5B9BD5}.card.drag{background:#5B9BD555;box-shadow:0 6px 16px #0006}
.card.pad{padding:10px 12px;margin-bottom:8px}
.line{display:flex;align-items:stretch}.grip{background:none;font-size:22px;padding:0 6px;touch-action:none;cursor:grab;color:var(--secondary-text-color)}
.main{flex:1;min-width:0;display:flex;align-items:center;gap:8px;background:none;text-align:left;padding:6px 10px 6px 0}
.main .win{width:30px;height:39px;flex:none}.main span{flex:1;min-width:0;display:flex;flex-direction:column}small{font-size:11px;color:var(--secondary-text-color)}
.body{padding:0 12px 12px}em{display:block;font-style:normal;font-size:12px;color:var(--secondary-text-color);margin:10px 0 4px}em.sec{margin-top:16px;padding-top:12px;border-top:1px solid var(--divider-color,#8883);font-weight:600}.chips.c5{gap:3px}.chips.c5 button{font-size:12px;padding:8px 1px;line-height:1.15}
.chips{display:flex;gap:4px}.chips button{flex:1;padding:8px 2px;font-size:13px}.chips.cn{display:grid;grid-template-columns:repeat(8,1fr)}.chips.cn button{min-width:0}.chips.cn button[data-v=""]{grid-column:1/-1}.chips.wrap{flex-wrap:wrap}.chips.wrap button{flex:none;padding:8px 12px}
.range{display:flex;align-items:center;gap:10px;margin-top:8px}.range input{flex:1;accent-color:#5B9BD5}
.range input.int{background:linear-gradient(90deg,#5B9BD5 var(--p),#8888884d var(--p))!important}
.range input.pos{-webkit-appearance:none;appearance:none;height:14px;border-radius:7px;background:linear-gradient(90deg,#5B9BD5 calc(100% - var(--p)),#8888884d calc(100% - var(--p)))}.pos::-webkit-slider-thumb{-webkit-appearance:none;width:10px;height:22px;border-radius:5px;background:#fff;box-shadow:0 0 4px #0008}.pos::-moz-range-thumb{width:10px;height:22px;border:0;border-radius:5px;background:#fff;box-shadow:0 0 4px #0008}output{width:48px;text-align:right}
.sw{display:flex;align-items:center;gap:10px;padding:10px 0 2px;cursor:pointer}.sw span{flex:1}.sw input{position:absolute;opacity:0;width:0;height:0}
.sw b{width:38px;height:22px;border-radius:22px;background:#80808066;position:relative;flex:none}.sw b::after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:16px;background:#fff;transition:left .15s}
.sub{margin:-2px 0 4px 22px;padding-left:10px;border-left:2px solid var(--soft)}.sub .sw{padding-top:4px;font-size:13px}.sw input:checked+b{background:#5B9BD5}.sw input:checked+b::after{left:19px}.sw input:focus-visible+b{outline:2px solid #5B9BD5;outline-offset:2px}
.acts{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:12px}.acts button{font-size:12px}.del{color:var(--error-color,#c33)}
.clock{margin-top:6px}.face{width:100%;display:flex;justify-content:space-between;align-items:center}.face strong{font-size:20px;font-variant-numeric:tabular-nums;color:#5B9BD5}
.wheels{position:relative;display:flex;justify-content:center;align-items:center;gap:6px;margin-top:6px}.wheels>b{font-size:20px}
.wheels::before{content:"";position:absolute;left:12%;right:12%;top:72px;height:36px;border-radius:12px;background:#5B9BD5;opacity:.28;pointer-events:none}
.wheel{position:relative;width:80px;height:180px;overflow-y:auto;overscroll-behavior:contain;scroll-snap-type:y mandatory;padding:0;scrollbar-width:none;-webkit-mask-image:linear-gradient(transparent,#000 32%,#000 68%,transparent);mask-image:linear-gradient(transparent,#000 32%,#000 68%,transparent)}.wheel::-webkit-scrollbar{display:none}
.wheel::before,.wheel::after{content:"";display:block;height:72px}.wheel button{display:block;width:100%;height:36px;padding:0;background:none;scroll-snap-align:center;font-size:17px;font-variant-numeric:tabular-nums;opacity:.55}.wheel button.sel{background:none;color:inherit;opacity:1;font-size:21px;font-weight:700}
.done{width:100%;background:#5B9BD5;color:#000;font-weight:600;margin-top:4px}.hint{display:block;margin:4px 4px 0}.hint[hidden]{display:none}
.range .swipe:has(.hue) .bub{display:none!important}.range .swipe{position:relative;flex:1;display:flex;touch-action:pan-y;cursor:pointer;padding:6px 0}
.bub{display:none;position:absolute;bottom:calc(100% + 2px);transform:translateX(-50%);z-index:5;padding:3px 9px;border-radius:10px;background:#5B9BD5;color:#000;font-size:15px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums;box-shadow:0 4px 12px #0006;pointer-events:none}
.on>.bub{display:block}.off>.bub{background:#FF9999}.range .swipe input{flex:1}
.types{display:grid;grid-template-columns:repeat(5,1fr);gap:4px}.types button{padding:6px 0;display:flex;flex-direction:column;align-items:center;font-size:9px;min-width:0}.types .win{width:34px;height:47px}.types button.sel{background:#5B9BD5}
input[type=text],select{box-sizing:border-box;width:100%;font:inherit;color:var(--primary-text-color);background:var(--soft);border:1px solid var(--divider-color);border-radius:10px;padding:8px}
option{background:var(--card-background-color,#222);color:var(--primary-text-color,#eee)}
.link{background:none;color:#5B9BD5;padding:4px 2px 10px}.err{color:var(--error-color)}
.pv{flex:none;min-width:58px;padding:6px 8px;font-size:13px;font-variant-numeric:tabular-nums}
.fhead2{display:flex;flex-direction:column;margin-bottom:6px}.fhead2 strong{font-size:14px}.fhead2 small{opacity:.7}.fhead{margin-top:0}.fhead span{display:flex;flex-direction:column}.fhead strong{font-size:14px}.fhead+em{margin-top:8px}
.anchor{position:relative;height:0;z-index:6}.card:has(.anchor){overflow:visible}
.wpe{position:absolute;right:0;top:6px;box-sizing:border-box;width:min(240px,100%);border-radius:18px;padding:12px;background:var(--card-background-color,#1c1c1c);box-shadow:0 10px 30px #0009,0 0 0 1px var(--divider-color,#8884);text-align:center}
.wpe .ph{display:flex;justify-content:space-between;align-items:center}.wpe .ph .x{background:none;font-size:22px;padding:0 6px;line-height:1}
.pnum{display:flex;align-items:center;justify-content:center;gap:4px;margin-top:6px}.pnum span{font-size:18px;color:var(--secondary-text-color)}
.wpe .pnum input{width:84px;text-align:center;font-size:24px;font-weight:700;font-family:inherit;font-variant-numeric:tabular-nums;color:#5B9BD5;padding:4px 6px}
.wpe .wheels::before{left:18%;right:18%}
.wpe .xd{width:100%;height:40px;margin-top:8px;background:#5B9BD5;color:#000;font-weight:600}
`;

customElements.define('shutter-plan-card', ShutterPlanCard);
customElements.define('shutter-plan-card-editor', ShutterPlanCardEditor);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'shutter-plan-card', name: 'Shutter Card', description: 'Rollläden mit Zeitplan und Regeln je Fenster' });
