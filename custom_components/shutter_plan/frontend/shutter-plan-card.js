/* Shutter Plan card. German UI. */
const SP_DAYS = [['mon','Mo'],['tue','Di'],['wed','Mi'],['thu','Do'],['fri','Fr'],['sat','Sa'],['sun','So']];
const SP_MODES = [['close','zu'],['midnight','Mitternacht'],['position','bis %'],['manual','nur manuell']];
const spEsc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

class ShutterPlanCard extends HTMLElement {
  setConfig(config) { this._config = config; this._open = {}; this._info = false; }
  getCardSize() { return 6; }
  static getStubConfig() { return { title: 'Rollläden' }; }
  static getConfigForm() { return { schema: [{ name: 'title', selector: { text: {} } }] }; }

  set hass(hass) {
    this._hass = hass;
    if (!this.shadowRoot) { this.attachShadow({ mode: 'open' }); this._load(); return; }
    const sig = JSON.stringify(this._covers().map((id) => [hass.states[id]?.state, hass.states[id]?.attributes.current_position]));
    // Do not rebuild while someone is typing.
    if (sig !== this._sig && !this.shadowRoot.activeElement?.matches('input,select')) this._render();
  }

  async _load() {
    try { this._data = await this._hass.callWS({ type: 'shutter_plan/get' }); this._error = ''; }
    catch (e) { this._error = e.message || 'Integration "Shutter Plan" nicht eingerichtet'; }
    this._render();
  }

  async _save(changes) {
    try { this._data = await this._hass.callWS({ type: 'shutter_plan/save', ...changes }); this._error = ''; }
    catch (e) { this._error = 'Nicht gespeichert: ' + (e.message || e.code); }
    this._render();
  }

  _covers() { return Object.keys(this._hass.states).filter((id) => id.startsWith('cover.') && !this._hass.states[id].attributes.entity_id).sort(); }
  _name(id) { return this._hass.states[id]?.attributes.friendly_name || id; }

  _floor(id) {
    const e = this._hass.entities?.[id];
    const area = this._hass.areas?.[e?.area_id || this._hass.devices?.[e?.device_id]?.area_id];
    return this._hass.floors?.[area?.floor_id]?.name || 'Ohne Stockwerk';
  }

  _row(id) {
    const state = this._hass.states[id];
    const pos = state?.attributes.current_position;
    return `<div class="row"><span class="n">${spEsc(this._name(id))}</span><span class="p">${pos ?? spEsc(state?.state)}${pos != null ? ' %' : ''}</span>
      <button data-c="open_cover" data-id="${id}" aria-label="hoch">&#9650;</button><button data-c="stop_cover" data-id="${id}" aria-label="stopp">&#9632;</button><button data-c="close_cover" data-id="${id}" aria-label="runter">&#9660;</button></div>`;
  }

  _settings() {
    const d = this._data;
    const times = (part) => SP_DAYS.map(([k, label]) => {
      const w = d[part][k];
      return `<div class="time"><label><input type="checkbox" data-on="${part}" data-day="${k}" ${w ? 'checked' : ''}> ${label}</label>
        <input type="time" data-t="${part}" data-day="${k}" data-i="0" value="${w?.[0] || ''}" ${w ? '' : 'disabled'}>
        <input type="time" data-t="${part}" data-day="${k}" data-i="1" value="${w?.[1] || ''}" ${w ? '' : 'disabled'}></div>`;
    }).join('');
    const covers = this._covers().map((id) => {
      const c = d.covers[id];
      return `<div class="cfg"><label class="n"><input type="checkbox" data-use="${id}" ${c ? 'checked' : ''}> ${spEsc(this._name(id))}</label>
        ${c ? `<div class="opts"><label><input type="checkbox" data-open="${id}" ${c.open ? 'checked' : ''}> morgens auf</label>
        <label>abends <select data-mode="${id}">${SP_MODES.map(([v, t]) => `<option value="${v}" ${c.evening === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        ${c.evening === 'position' ? `<input type="number" min="0" max="100" data-pos="${id}" value="${c.position ?? 20}">` : ''}</div>` : ''}</div>`;
    }).join('');
    const persons = Object.keys(this._hass.states).filter((id) => id.startsWith('person.')).map((id) =>
      `<label class="chip"><input type="checkbox" data-person="${id}" ${d.persons.includes(id) ? 'checked' : ''}> ${spEsc(this._name(id))}</label>`).join('');
    const section = (key, title, body) => `<button class="sec" data-sec="${key}">${title} ${this._open[key] ? '&#9662;' : '&#9656;'}</button>${this._open[key] ? `<div class="body">${body}</div>` : ''}`;
    return section('covers', 'Fenster', covers) + section('morning', 'Zeiten morgens', times('morning')) +
      section('evening', 'Zeiten abends', times('evening')) + section('persons', 'Nur wenn abwesend', persons || 'Keine Personen');
  }

  _render() {
    const root = this.shadowRoot;
    const d = this._data;
    this._sig = JSON.stringify(this._covers().map((id) => [this._hass.states[id]?.state, this._hass.states[id]?.attributes.current_position]));
    let body = '';
    if (d) {
      const used = Object.keys(d.covers);
      const manual = used.filter((id) => d.covers[id].evening === 'manual');
      const floors = {};
      used.filter((id) => !manual.includes(id)).forEach((id) => (floors[this._floor(id)] ||= []).push(id));
      body = (manual.length ? `<div class="pin"><b>Nur manuell</b>${manual.map((id) => this._row(id)).join('')}</div>` : '') +
        (used.length ? `<div class="all"><button data-move="up">Alle hoch</button><button data-move="down">Alle runter</button></div>` : '<p>Noch keine Fenster gewählt.</p>') +
        Object.entries(floors).map(([floor, ids]) => `<h3>${spEsc(floor)}</h3>${ids.map((id) => this._row(id)).join('')}`).join('') +
        (this._hass.user?.is_admin ? this._settings() : '');
    }
    root.innerHTML = `<style>
      ha-card{padding:12px;display:block} .head{display:flex;gap:8px;align-items:center} .head b{flex:1;font-size:18px}
      h3{margin:10px 0 2px;font-size:13px;color:var(--secondary-text-color)}
      button,select,input{font:inherit} button{background:#EDEDED;color:#000;border:0;border-radius:8px;padding:6px 10px;cursor:pointer}
      .row{display:flex;gap:6px;align-items:center;padding:2px 0} .n{flex:1} .p{font-size:12px;color:var(--secondary-text-color)}
      .pin{border:2px solid #FFC20D;border-radius:10px;padding:6px 8px;margin:8px 0}
      .all{display:flex;gap:8px;margin-top:8px} .all button{flex:1;background:#5B9BD5}
      .sec{display:block;width:100%;text-align:left;margin-top:8px;background:#BCDFCE} .body{padding:6px 2px}
      .cfg{padding:4px 0;border-bottom:1px solid var(--divider-color)} .opts{display:flex;flex-wrap:wrap;gap:10px;padding:4px 0 0 24px}
      input[type=number]{width:60px} .time{display:flex;gap:8px;align-items:center;padding:2px 0} .time label{width:52px}
      .chip{margin-right:12px} .on{background:#C6E0B4} .err{color:var(--error-color)} .info{background:#FFFFCC;color:#000;border-radius:8px;padding:8px;font-size:13px}
    </style><ha-card><div class="head"><b>${spEsc(this._config.title ?? 'Rollläden')}</b>
      <button data-info aria-label="Info">(i)</button>${d ? `<button data-enabled class="${d.enabled ? 'on' : ''}" ${this._hass.user?.is_admin ? '' : 'disabled'}>Automatik ${d.enabled ? 'an' : 'aus'}</button>` : ''}</div>
      ${this._info ? `<div class="info">Morgens: öffnet bei Sonnenaufgang, frühestens zum Beginn und spätestens zum Ende des Zeitfensters. Abends: schließt bei Sonnenuntergang nach derselben Regel. Mitternacht: dieses Fenster schließt erst um 00:00. Bis %: fährt abends nur bis zu dieser Öffnung (0 = ganz zu). Alles Automatische läuft nur, wenn alle gewählten Personen abwesend sind. "Alle runter" lässt Fenster mit "Mitternacht" und "nur manuell" aus.</div>` : ''}
      ${this._error ? `<p class="err">${spEsc(this._error)}</p>` : ''}${body}</ha-card>`;
    this._bind();
  }

  _bind() {
    const q = (sel, ev, fn) => this.shadowRoot.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, () => fn(el)));
    const d = this._data;
    q('[data-info]', 'click', () => { this._info = !this._info; this._render(); });
    if (!d) return;
    const covers = () => structuredClone(d.covers);
    const cover = (id, change) => { const c = covers(); Object.assign(c[id], change); this._save({ covers: c }); };
    q('[data-enabled]', 'click', () => this._save({ enabled: !d.enabled }));
    q('[data-c]', 'click', (el) => this._hass.callService('cover', el.dataset.c, { entity_id: el.dataset.id }));
    q('[data-move]', 'click', (el) => this._hass.callWS({ type: 'shutter_plan/move', direction: el.dataset.move }));
    q('[data-sec]', 'click', (el) => { this._open[el.dataset.sec] = !this._open[el.dataset.sec]; this._render(); });
    q('[data-use]', 'change', (el) => { const c = covers(); if (el.checked) c[el.dataset.use] = { open: true, evening: 'close', position: 20 }; else delete c[el.dataset.use]; this._save({ covers: c }); });
    q('[data-open]', 'change', (el) => cover(el.dataset.open, { open: el.checked }));
    q('[data-mode]', 'change', (el) => cover(el.dataset.mode, { evening: el.value }));
    q('[data-pos]', 'change', (el) => cover(el.dataset.pos, { position: Math.max(0, Math.min(100, Math.round(Number(el.value) || 0))) }));
    q('[data-person]', 'change', (el) => this._save({ persons: el.checked ? [...d.persons, el.dataset.person] : d.persons.filter((p) => p !== el.dataset.person) }));
    q('[data-on]', 'change', (el) => { const part = el.dataset.on; const w = { ...d[part] }; w[el.dataset.day] = el.checked ? (part === 'morning' ? ['06:00', '08:00'] : ['17:00', '22:00']) : null; this._save({ [part]: w }); });
    q('[data-t]', 'change', (el) => { const part = el.dataset.t; const w = structuredClone(d[part]); w[el.dataset.day][Number(el.dataset.i)] = el.value; this._save({ [part]: w }); });
  }
}
customElements.define('shutter-plan-card', ShutterPlanCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'shutter-plan-card', name: 'Shutter Plan', description: 'Rollläden mit Zeitplan und Regeln je Fenster' });
