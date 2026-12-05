/* Shutter Plan card. German UI. */
const SP_DAYS = [['mon','Mo'],['tue','Di'],['wed','Mi'],['thu','Do'],['fri','Fr'],['sat','Sa'],['sun','So']];
const SP_GROUPS = [['week','Mo bis Fr',['mon','tue','wed','thu','fri']],['end','Sa und So',['sat','sun']]];
const SP_MODES = [['close','zu'],['midnight','um Mitternacht'],['position','nur bis %'],['manual','nur manuell']];
const SP_DEFAULTS = { title: 'Rollläden', columns: 3, controls: 'both', buttons: 'all', floors: [], highlight: [], highlight_always: true };
const SP_PART = { morning: ['06:00','08:00'], evening: ['17:00','22:00'] };
const spEsc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

const spName = (hass, id) => hass.states[id]?.attributes.friendly_name || id;
const spFloor = (hass, id) => {
  const e = hass.entities?.[id];
  const area = hass.areas?.[e?.area_id || hass.devices?.[e?.device_id]?.area_id];
  const f = hass.floors?.[area?.floor_id];
  return f ? { name: f.name, level: f.level ?? 50 } : { name: 'Ohne Stockwerk', level: 99 };
};
const spByFloor = (hass, ids) => {
  const map = new Map();
  ids.forEach((id) => {
    const f = spFloor(hass, id);
    if (!map.has(f.name)) map.set(f.name, { name: f.name, level: f.level, ids: [] });
    map.get(f.name).ids.push(id);
  });
  return [...map.values()].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
};

/* Isometric window; the shutter follows the position (100 = open). */
function spWindow(pos, door) {
  const P = (x, y) => [10 + x, 8 + y + x * 0.5];
  const poly = (pts, fill, extra = '') => `<polygon points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="${fill}" ${extra}/>`;
  const face = (x0, y0, x1, y1, fill, extra) => poly([P(x0,y0), P(x1,y0), P(x1,y1), P(x0,y1)], fill, extra);
  const sh = (q) => [q[0] + 12, q[1] - 6], off = (q) => [q[0] - 5, q[1] + 2.5];
  let s = '<ellipse cx="58" cy="128" rx="44" ry="7" fill="#000" opacity=".13"/>' +
    poly([P(0,0), P(70,0), sh(P(70,0)), sh(P(0,0))], '#fff') + poly([P(70,0), P(70,86), sh(P(70,86)), sh(P(70,0))], '#C9CDD6') +
    face(0,0,70,86,'#ECEEF3') + face(7,10,63,80,'url(#spg)') + poly([P(14,80), P(34,10), P(44,10), P(24,80)], '#fff', 'opacity=".28"') +
    (door ? face(53,42,57,58,'#fff') : face(34,10,36.5,80,'#fff'));
  const c = 70 * (100 - pos) / 100;
  if (c > 0) {
    s += face(7,10,63,10 + c,'#E3E6F5');
    for (let y = 15; y < 10 + c - 2; y += 6) s += face(7,y,63,y + 1.3,'#AFB4C6');
    s += face(7,Math.max(10, 7 + c),63,10 + c,'#8497B0');
  }
  const a = P(3,0), b = P(67,0), cc = P(67,11), d = P(3,11);
  s += poly([a, b, off(b), off(a)], '#D5D8E0') + poly([off(b), b, cc, off(cc)], '#7F879B') + poly([off(a), off(b), off(cc), off(d)], '#AEB4C2');
  return `<svg class="win" viewBox="2 -2 106 138"><defs><linearGradient id="spg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CCFFFF"/><stop offset="1" stop-color="#5B9BD5"/></linearGradient></defs>${s}</svg>`;
}

const spIcon = (t, size = 18) => {
  const body = {
    up: '<path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    down: '<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor"/>',
    moon: '<path d="M10 3a9 9 0 1 0 11 12A8 8 0 0 1 10 3z" fill="currentColor"/>',
    hand: '<path d="M7 13V7a1.5 1.5 0 013 0V4a1.5 1.5 0 013 0v1a1.5 1.5 0 013 0v2a1.5 1.5 0 013 0v8a7 7 0 01-7 7c-3 0-5-2-8-7 1-2 2-1 3 0z" fill="currentColor"/>',
  }[t];
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24">${body}</svg>`;
};

class ShutterPlanCard extends HTMLElement {
  static getStubConfig() { return { title: 'Rollläden' }; }
  static getConfigElement() { return document.createElement('shutter-plan-card-editor'); }

  setConfig(config) {
    this._config = { ...SP_DEFAULTS, ...config };
    this._open ??= false;
    if (this._data) this._render();
  }
  getCardSize() { return this._open ? 10 : 3; }

  connectedCallback() {
    this._onData = (ev) => { this._data = ev.detail; this._render(); };
    window.addEventListener('shutter-plan-data', this._onData);
    if (this._hass && this.shadowRoot) this._load();
  }
  disconnectedCallback() { window.removeEventListener('shutter-plan-data', this._onData); }

  set hass(hass) {
    this._hass = hass;
    if (!this.shadowRoot) { this.attachShadow({ mode: 'open' }); this._load(); return; }
    if (this._signature() !== this._sig && !this._dragging) this._render();
  }

  async _load() {
    try { this._data = await this._hass.callWS({ type: 'shutter_plan/get' }); this._error = ''; }
    catch (e) { this._error = e.message || 'Integration "Shutter Plan" nicht eingerichtet'; }
    this._render();
  }

  _signature() {
    return JSON.stringify([this._hass.themes?.darkMode, Object.keys(this._data?.covers || {}).map((id) => [this._hass.states[id]?.state, this._hass.states[id]?.attributes.current_position])]);
  }
  _pos(id) {
    const s = this._hass.states[id];
    return s?.attributes.current_position ?? (s?.state === 'closed' ? 0 : 100);
  }

  _controls(id, kind) {
    const s = this._hass.states[id];
    const off = !s || s.state === 'unavailable' ? 'disabled' : '';
    const buttons = `<div class="seg">${[['open_cover','up','hoch'], ['stop_cover','stop','stopp'], ['close_cover','down','runter']].map(([svc, icon, label]) =>
      `<button data-svc="${svc}" data-id="${id}" aria-label="${label}" ${off}>${spIcon(icon, icon === 'stop' ? 16 : 18)}</button>`).join('')}</div>`;
    const canSet = (s?.attributes.supported_features ?? 0) & 4;
    const slider = canSet ? `<input class="sl" type="range" min="0" max="100" value="${this._pos(id)}" style="--p:${this._pos(id)}%" data-slide="${id}" aria-label="Position" ${off}>` : '';
    return (kind !== 'buttons' ? slider : '') + (kind !== 'slider' ? buttons : '');
  }

  _tile(id) {
    const c = this._data.covers[id];
    const s = this._hass.states[id];
    const name = spName(this._hass, id);
    const pct = s?.attributes.current_position;
    const text = !s || s.state === 'unavailable' ? 'nicht erreichbar' : pct != null ? `${pct} %` : s.state === 'closed' ? 'zu' : 'offen';
    const mark = c.evening === 'midnight' ? `<mark class="m">${spIcon('moon', 9)}00:00</mark>`
      : c.evening === 'position' ? `<mark class="p">${c.position} %</mark>`
      : c.evening === 'manual' ? `<mark class="h" title="nur manuell">${spIcon('hand', 12)}</mark>` : '';
    return `<div class="tile ${this._config.highlight.includes(id) ? 'hl' : ''}">${mark}
      <button class="pic" data-pic="${id}" aria-label="${spEsc(name)}">${spWindow(this._pos(id), /tür|door/i.test(name))}</button>
      <div class="nm" title="${spEsc(name)}">${spEsc(name.replace(/^(Rollo|Rollladen)\s+/i, ''))}</div><div class="pc">${text}</div>${this._controls(id, this._config.controls)}</div>`;
  }

  _grid(ids) { return `<div class="grid">${ids.map((id) => this._tile(id)).join('')}</div>`; }

  _render() {
    if (!this._hass || !this.shadowRoot) return;
    this._sig = this._signature();
    const root = this.shadowRoot, cfg = this._config, d = this._data;
    const dark = this._hass.themes?.darkMode ?? true;
    const cols = [2, 3, 4].includes(Number(cfg.columns)) ? Number(cfg.columns) : 3;
    let body = '';
    if (d) {
      const ids = Object.keys(d.covers);
      const floors = spByFloor(this._hass, ids);
      const open = ids.filter((id) => this._pos(id) > 0).length;
      const selected = floors.filter((f) => !cfg.floors.length || cfg.floors.includes(f.name));
      const top = cfg.buttons === 'floors'
        ? selected.map((f) => `<div class="floor"><span>${spEsc(f.name)}</span>
            <button class="up" data-move="up" data-floor="${spEsc(f.name)}" aria-label="${spEsc(f.name)} hoch">${spIcon('up')}</button>
            <button class="dn" data-move="down" data-floor="${spEsc(f.name)}" aria-label="${spEsc(f.name)} runter">${spIcon('down')}</button></div>`).join('')
        : `<div class="all"><button class="up" data-move="up">${spIcon('up')} Alle hoch</button><button class="dn" data-move="down">${spIcon('down')} Alle runter</button></div>`;
      const pinned = !this._open && cfg.highlight_always ? cfg.highlight.filter((id) => d.covers[id]) : [];
      body = `<div class="head"><div class="orb">${spWindow(50)}</div><div class="ti"><h1>${spEsc(cfg.title)}</h1><i>${open} von ${ids.length} offen</i></div>
          <button class="auto ${d.enabled ? 'on' : ''}" data-auto ${this._hass.user?.is_admin ? '' : 'disabled'}><s></s>Automatik${d.enabled ? '' : ' aus'}</button></div>` +
        (ids.length ? top + (pinned.length ? this._grid(pinned) : '') +
          `<button class="fold" data-fold aria-expanded="${this._open}"><span></span>Einzelne Fenster ${spIcon(this._open ? 'up' : 'down', 16)}<span></span></button>` +
          (this._open ? floors.map((f) => `<h2>${spEsc(f.name)}</h2>${this._grid(f.ids)}`).join('') : '')
          : '<p class="empty">Noch keine Fenster. Karte bearbeiten und unter "Fenster" auswählen.</p>');
      this._floors = floors;
    }
    let popup = '';
    if (this._popup && d?.covers[this._popup]) {
      const id = this._popup;
      popup = `<div class="veil" data-close><div class="pop"><div class="ph"><b>${spEsc(spName(this._hass, id))}</b><button class="x" data-x aria-label="schließen">&times;</button></div>
        <div class="big">${spWindow(this._pos(id))}</div><div class="pc">${this._pos(id)} %</div>${this._controls(id, cfg.controls === 'slider' ? 'buttons' : 'slider')}</div></div>`;
    }
    root.innerHTML = `<style>${SP_CSS}</style><ha-card class="${dark ? 'dk' : 'lt'}" style="--cols:${cols}">
      ${this._error ? `<p class="err">${spEsc(this._error)}</p>` : ''}${body}</ha-card>${popup ? `<div class="${dark ? 'dk' : 'lt'}">${popup}</div>` : ''}`;
    this._bind();
  }

  _bind() {
    const all = (sel, ev, fn) => this.shadowRoot.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, (e) => fn(el, e)));
    const fail = (e) => { this._error = e.message || e.code; this._render(); };
    all('[data-fold]', 'click', () => { this._open = !this._open; this._render(); });
    all('[data-auto]', 'click', async () => {
      try {
        const data = await this._hass.callWS({ type: 'shutter_plan/save', enabled: !this._data.enabled });
        window.dispatchEvent(new CustomEvent('shutter-plan-data', { detail: data }));
      } catch (e) { fail(e); }
    });
    all('[data-move]', 'click', (el) => {
      const floor = this._floors.find((f) => f.name === el.dataset.floor);
      this._hass.callWS({ type: 'shutter_plan/move', direction: el.dataset.move, ...(floor ? { entities: floor.ids } : {}) }).catch(fail);
    });
    all('[data-svc]', 'click', (el) => this._hass.callService('cover', el.dataset.svc, { entity_id: el.dataset.id }));
    all('[data-slide]', 'input', (el) => { this._dragging = true; el.style.setProperty('--p', `${el.value}%`); });
    all('[data-slide]', 'change', (el) => { this._dragging = false; this._hass.callService('cover', 'set_cover_position', { entity_id: el.dataset.slide, position: Number(el.value) }); });
    all('[data-pic]', 'click', (el) => {
      if (this._config.controls === 'both') {
        this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: el.dataset.pic }, bubbles: true, composed: true }));
      } else { this._popup = el.dataset.pic; this._render(); }
    });
    all('[data-x]', 'click', () => { this._popup = null; this._render(); });
    all('[data-close]', 'click', (el, e) => { if (e.target === el) { this._popup = null; this._render(); } });
  }
}

const SP_CSS = `
.dk{--fg:#fff;--mut:#a9b4c6;--tile:linear-gradient(165deg,#ffffff14,#ffffff07);--edge:#ffffff14;--seg:#ffffff12;--ic:#fff;--bg:#15171d}
.lt{--fg:#17202e;--mut:#6b778a;--tile:#fff;--edge:#e6eaf2;--seg:#eef1f7;--ic:#2b5f8f;--bg:#f6f7fb}
ha-card{display:block;padding:14px;border:0;border-radius:26px;color:var(--fg);overflow:hidden}
ha-card.dk{background:radial-gradient(90% 40% at 0% 0%,#5B9BD54d,transparent 70%),radial-gradient(70% 35% at 100% 100%,#CCCCFF1f,transparent 70%),#15171d;box-shadow:inset 0 0 0 1px #ffffff12}
ha-card.lt{background:linear-gradient(170deg,#e4f1fd,#f6f7fb 45%)}
button{border:0;background:none;color:inherit;font:inherit;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px}
button:disabled{opacity:.4;cursor:default}
.head{display:flex;align-items:center;gap:10px}.orb{width:48px;height:48px;border-radius:16px;background:linear-gradient(145deg,#9AC1E455,#5B9BD522);display:flex;align-items:center;justify-content:center}
.orb .win{width:34px}.ti{flex:1;min-width:0}h1{margin:0;font-size:19px;line-height:1.2;font-weight:700;letter-spacing:-.3px}i{font-style:normal;font-size:12px;color:var(--mut)}
.auto{border-radius:20px;padding:7px 12px;font-size:12px;font-weight:600;background:var(--seg);color:var(--mut)}.auto s{width:7px;height:7px;border-radius:7px;background:currentColor}
.dk .auto.on{background:#C6E0B42e;color:#C6E0B4}.lt .auto.on{background:#C6E0B4;color:#17301a}.auto:disabled{opacity:1}
.all,.floor{display:flex;gap:8px;margin-top:12px;align-items:center}.all button{flex:1;height:44px;border-radius:15px;font-size:14px;font-weight:600}
.up{background:linear-gradient(135deg,#9AC1E4,#5B9BD5);color:#000;box-shadow:0 6px 16px #5B9BD533}.dn{background:var(--seg);color:var(--ic)}
.floor span{flex:1;font-size:14px;font-weight:600}.floor button{width:68px;height:40px;border-radius:14px}
.fold{width:100%;margin-top:12px;color:var(--mut);font-size:12px;font-weight:600;gap:6px}.fold span{flex:1;height:1px;background:linear-gradient(90deg,transparent,#8888884d,transparent)}
h2{font-size:14px;margin:12px 4px 7px;font-weight:700}
.grid{display:flex;flex-wrap:wrap;justify-content:center;gap:7px;margin-top:8px}h2+.grid{margin-top:0}
.tile{position:relative;box-sizing:border-box;width:calc((100% - (var(--cols) - 1) * 7px) / var(--cols));min-width:0;border-radius:18px;padding:6px 5px 5px;text-align:center;background:var(--tile);box-shadow:inset 0 0 0 1px var(--edge),0 4px 12px #0000001f}
.tile.hl{background:linear-gradient(165deg,#5B9BD55c,#5B9BD51a);box-shadow:inset 0 0 0 2px #5B9BD5,0 4px 16px #5B9BD540}
.pic{width:100%;height:66px}.pic .win{width:50px;height:65px}
mark{position:absolute;right:5px;top:5px;display:flex;gap:2px;align-items:center;border-radius:8px;padding:1px 5px;font-size:9.5px;font-weight:700;color:#222;box-shadow:0 2px 6px #0003;pointer-events:none}
mark.m{background:#CCCCFF}mark.p{background:#FFE8A2}mark.h{background:#FFC20D;padding:2px 3px}
.nm{font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pc{font-size:11px;color:var(--mut);white-space:nowrap}
.seg{display:flex;margin-top:5px;background:var(--seg);border-radius:12px;color:var(--ic)}.seg button{flex:1;height:34px;min-width:0}
.sl{-webkit-appearance:none;appearance:none;display:block;width:100%;height:16px;margin:6px 0 0;border-radius:8px;cursor:pointer;background:linear-gradient(90deg,#5B9BD5 var(--p),var(--seg) var(--p))}
.sl::-webkit-slider-thumb{-webkit-appearance:none;width:8px;height:16px;border-radius:4px;background:#fff;box-shadow:0 0 4px #0008}
.sl::-moz-range-thumb{width:8px;height:16px;border:0;border-radius:4px;background:#fff;box-shadow:0 0 4px #0008}
.veil{position:fixed;inset:0;z-index:10;background:#0009;display:flex;align-items:center;justify-content:center;color:var(--fg)}
.pop{width:min(300px,86vw);border-radius:26px;padding:16px;background:var(--bg);text-align:center}.ph{display:flex;justify-content:space-between;align-items:center}.x{font-size:26px;width:32px}
.big .win{width:140px;height:182px}.pop .sl{height:28px;border-radius:14px;margin-top:14px}.pop .sl::-webkit-slider-thumb{height:28px;width:12px}.pop .seg{margin-top:14px}.pop .seg button{height:48px}
.empty,.err{font-size:13px;color:var(--mut)}.err{color:var(--error-color,#c00)}
`;

/* Card editor: display options live in the card, schedule and rules in the integration. */
class ShutterPlanCardEditor extends HTMLElement {
  setConfig(config) { this._config = { ...config }; if (this._data) this._render(); }
  set hass(hass) {
    this._hass = hass;
    if (!this.shadowRoot) { this.attachShadow({ mode: 'open' }); this._tab = 'covers'; this._load(); }
  }

  async _load() {
    try { this._data = await this._hass.callWS({ type: 'shutter_plan/get' }); this._error = ''; }
    catch (e) { this._error = e.message || 'Integration "Shutter Plan" nicht eingerichtet'; }
    this._render();
  }
  async _save(changes) {
    try {
      this._data = await this._hass.callWS({ type: 'shutter_plan/save', ...changes });
      this._error = '';
      window.dispatchEvent(new CustomEvent('shutter-plan-data', { detail: this._data }));
    } catch (e) { this._error = 'Nicht gespeichert: ' + (e.message || e.code); }
    this._render();
  }
  _set(key, value) {
    this._config = { ...this._config, [key]: value };
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: this._config }, bubbles: true, composed: true }));
    this._render();
  }

  _allCovers() { return Object.keys(this._hass.states).filter((id) => id.startsWith('cover.') && !this._hass.states[id].attributes.entity_id).sort(); }

  _covers() {
    const used = this._data.covers;
    const all = this._allCovers();
    const detected = all.filter((id) => ['shutter', 'blind'].includes(this._hass.states[id].attributes.device_class));
    const listed = [...new Set([...detected, ...Object.keys(used)])];
    const others = all.filter((id) => !listed.includes(id));
    const hl = this._config.highlight || [];
    return spByFloor(this._hass, listed).map((f) => `<h3>${spEsc(f.name)}</h3>` + f.ids.map((id) => {
      const c = used[id];
      return `<div class="item"><label class="n"><input type="checkbox" data-use="${id}" ${c ? 'checked' : ''}> ${spEsc(spName(this._hass, id))}</label>
        ${c ? `<div class="opts"><label><input type="checkbox" data-open="${id}" ${c.open ? 'checked' : ''}> morgens auf</label>
          <label>abends <select data-mode="${id}">${SP_MODES.map(([v, t]) => `<option value="${v}" ${c.evening === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          ${c.evening === 'position' ? `<label><input type="number" min="0" max="100" data-pos="${id}" value="${c.position ?? 20}"> %</label>` : ''}
          <label><input type="checkbox" data-hl="${id}" ${hl.includes(id) ? 'checked' : ''}> hervorheben</label></div>` : ''}</div>`;
    }).join('')).join('') +
    (others.length ? `<h3>Nicht erkannt</h3><select data-add><option value="">+ Fenster manuell hinzufügen</option>${others.map((id) => `<option value="${id}">${spEsc(spName(this._hass, id))}</option>`).join('')}</select>` : '');
  }

  _times() {
    const d = this._data;
    const same = (days) => ['morning', 'evening'].every((p) => days.every((k) => JSON.stringify(d[p][k]) === JSON.stringify(d[p][days[0]])));
    const row = (days, label) => `<div class="item"><b>${label}</b>${[['morning', 'morgens'], ['evening', 'abends']].map(([p, t]) => {
      const w = d[p][days[0]], k = days.join(',');
      return `<div class="time"><label><input type="checkbox" data-on="${p}" data-days="${k}" ${w ? 'checked' : ''}> ${t}</label>
        ${[0, 1].map((i) => `<input type="time" data-time="${p}" data-days="${k}" data-i="${i}" value="${w?.[i] || ''}" ${w ? '' : 'disabled'}>`).join('')}</div>`;
    }).join('')}</div>`;
    return SP_GROUPS.map(([key, label, days]) => {
      const split = this['_split_' + key] || !same(days);
      return (split ? days.map((k) => row([k], SP_DAYS.find((x) => x[0] === k)[1])).join('') : row(days, label)) +
        (same(days) ? `<button class="link" data-split="${key}">${split ? 'Zusammenfassen' : `${label}: Tage einzeln`}</button>` : '');
    }).join('');
  }

  _persons() {
    const list = Object.keys(this._hass.states).filter((id) => id.startsWith('person.'));
    return '<p>Die Automatik fährt nur, wenn alle angehakten Personen abwesend sind. Ohne Haken fährt sie immer.</p>' +
      list.map((id) => `<div class="item"><label><input type="checkbox" data-person="${id}" ${this._data.persons.includes(id) ? 'checked' : ''}> ${spEsc(spName(this._hass, id))}</label></div>`).join('');
  }

  _view() {
    const c = { ...SP_DEFAULTS, ...this._config };
    const select = (key, label, options) => `<div class="item row"><span>${label}</span><select data-cfg="${key}">${options.map(([v, t]) => `<option value="${v}" ${String(c[key]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
    const floors = spByFloor(this._hass, Object.keys(this._data.covers));
    return `<div class="item row"><span>Titel</span><input type="text" data-title value="${spEsc(c.title)}"></div>` +
      select('columns', 'Fenster je Zeile', [[2, '2'], [3, '3'], [4, '4']]) +
      select('controls', 'Direkt in der Kachel', [['both', 'Knöpfe und Regler'], ['buttons', 'Knöpfe (Regler im Popup)'], ['slider', 'Regler (Knöpfe im Popup)']]) +
      select('buttons', 'Tasten oben', [['all', 'Alle zusammen'], ['floors', 'Je Stockwerk']]) +
      (c.buttons === 'floors' ? `<div class="opts">${floors.map((f) => `<label><input type="checkbox" data-floor="${spEsc(f.name)}" ${!c.floors.length || c.floors.includes(f.name) ? 'checked' : ''}> ${spEsc(f.name)}</label>`).join('')}</div>` : '') +
      `<div class="item"><label><input type="checkbox" data-always ${c.highlight_always ? 'checked' : ''}> Hervorgehobene Fenster auch zugeklappt zeigen</label></div>`;
  }

  _render() {
    const d = this._data;
    const tabs = [['covers', 'Fenster'], ['times', 'Zeiten'], ['persons', 'Anwesenheit'], ['view', 'Anzeige']];
    const body = d ? { covers: () => this._covers(), times: () => this._times(), persons: () => this._persons(), view: () => this._view() }[this._tab]() : '';
    this.shadowRoot.innerHTML = `<style>
      :host{display:block;font-size:14px}.tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
      button{font:inherit;border:0;border-radius:16px;padding:6px 12px;background:#D9D9D9;color:#000;cursor:pointer}button.sel{background:#5B9BD5}
      button.link{background:none;color:#5B9BD5;padding:6px 0}h3{font-size:12px;margin:12px 0 2px;color:var(--secondary-text-color)}
      .item{padding:8px 0;border-bottom:1px solid var(--divider-color)}.row{display:flex;justify-content:space-between;align-items:center;gap:8px}
      .opts{display:flex;flex-wrap:wrap;gap:10px;padding:6px 0 0 22px;align-items:center}.time{display:flex;gap:8px;align-items:center;margin-top:6px}.time label{width:92px}
      select,input{font:inherit}input[type=number]{width:56px}p,.note{font-size:12px;color:var(--secondary-text-color)}.err{color:var(--error-color)}
    </style><div class="tabs">${tabs.map(([k, t]) => `<button data-tab="${k}" class="${this._tab === k ? 'sel' : ''}">${t}</button>`).join('')}</div>
    ${this._error ? `<p class="err">${spEsc(this._error)}</p>` : ''}${body}
    ${this._tab !== 'view' ? '<div class="note">Änderungen hier werden sofort gespeichert.</div>' : ''}`;
    this._bind();
  }

  _bind() {
    const q = (sel, ev, fn) => this.shadowRoot.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, (e) => { e.stopPropagation(); fn(el); }));
    q('[data-tab]', 'click', (el) => { this._tab = el.dataset.tab; this._render(); });
    const d = this._data;
    if (!d) return;
    const covers = () => structuredClone(d.covers);
    const cover = (id, change) => { const c = covers(); Object.assign(c[id], change); this._save({ covers: c }); };
    const use = (id, on) => { const c = covers(); if (on) c[id] = { open: true, evening: 'close', position: 20 }; else delete c[id]; this._save({ covers: c }); };
    q('[data-use]', 'change', (el) => use(el.dataset.use, el.checked));
    q('[data-add]', 'change', (el) => el.value && use(el.value, true));
    q('[data-open]', 'change', (el) => cover(el.dataset.open, { open: el.checked }));
    q('[data-mode]', 'change', (el) => cover(el.dataset.mode, { evening: el.value }));
    q('[data-pos]', 'change', (el) => cover(el.dataset.pos, { position: Math.max(0, Math.min(100, Math.round(Number(el.value) || 0))) }));
    q('[data-hl]', 'change', (el) => { const hl = (this._config.highlight || []).filter((x) => x !== el.dataset.hl); this._set('highlight', el.checked ? [...hl, el.dataset.hl] : hl); });
    q('[data-person]', 'change', (el) => this._save({ persons: el.checked ? [...d.persons, el.dataset.person] : d.persons.filter((p) => p !== el.dataset.person) }));
    const week = (part, days, value) => { const w = { ...d[part] }; days.split(',').forEach((k) => { w[k] = value(w[k]); }); this._save({ [part]: w }); };
    q('[data-on]', 'change', (el) => week(el.dataset.on, el.dataset.days, () => (el.checked ? [...SP_PART[el.dataset.on]] : null)));
    q('[data-time]', 'change', (el) => week(el.dataset.time, el.dataset.days, (old) => { const v = [...(old || SP_PART[el.dataset.time])]; v[Number(el.dataset.i)] = el.value; return v; }));
    q('[data-split]', 'click', (el) => { const k = '_split_' + el.dataset.split; this[k] = !this[k]; this._render(); });
    q('[data-title]', 'change', (el) => this._set('title', el.value));
    q('[data-cfg]', 'change', (el) => this._set(el.dataset.cfg, el.dataset.cfg === 'columns' ? Number(el.value) : el.value));
    q('[data-always]', 'change', (el) => this._set('highlight_always', el.checked));
    q('[data-floor]', 'change', () => this._set('floors', [...this.shadowRoot.querySelectorAll('[data-floor]')].filter((x) => x.checked).map((x) => x.dataset.floor)));
  }
}

customElements.define('shutter-plan-card', ShutterPlanCard);
customElements.define('shutter-plan-card-editor', ShutterPlanCardEditor);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'shutter-plan-card', name: 'Shutter Plan', description: 'Rollläden mit Zeitplan und Regeln je Fenster' });
