/* House Builder — the card's settings in the dashboard card editor (getConfigElement). */
import { tr, setLang, languages } from '../hb-i18n.js';
import { esc } from './util.js';

// settings shown in the dashboard's card editor
export class HouseBuilderCardEditor extends HTMLElement {
  setConfig(c) {
    this._c = { ...c };
    this._render();
  }
  set hass(h) {
    const first = !this._h;
    this._h = h;
    if (first) {
      setLang(h.locale?.language || h.language);
      h.callWS({ type: 'house_builder/models/list' }).then(
        (l) => {
          this._files = l.map((x) => x.model_id);
          this._render();
        },
        () => {
          this._files = null;
          this._render();
        },
      );
    }
  }
  _render() {
    if (!this._c) return;
    const c = this._c,
      files = this._files,
      opt = (v, n, cur) => `<option value="${esc(v)}" ${String(cur ?? '') === v ? 'selected' : ''}>${esc(n)}</option>`;
    const fl = [...new Set([...(files || []), ...(c.model_file ? [c.model_file] : [])])].sort();
    this.innerHTML = `<style>.hbe{display:grid;grid-template-columns:1fr 1fr;gap:12px 16px;padding:4px 0}.hbe label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--secondary-text-color)}
      .hbe select,.hbe input[type=text]{font:inherit;font-size:14px;padding:8px;border-radius:6px;border:1px solid var(--divider-color,#8884);background:var(--card-background-color,#fff);color:var(--primary-text-color)}
      .hbe .w{grid-column:1/-1}.hbe .note{grid-column:1/-1;font-size:12px;color:var(--secondary-text-color)}.hbe .chk{flex-direction:row;align-items:center;gap:8px;color:var(--primary-text-color)}</style><div class="hbe">
      <label class="w">${tr('House model')}<select data-k="model_file">${fl.map((f) => opt(f, `${f}.yaml`, c.model_file)).join('')}${opt('', c.model ? tr('In the card configuration') : tr('Starting house (not saved yet)'), c.model_file ? 'x' : '')}</select></label>
      <div class="note">${files ? tr('Files in /config/house_builder/. Draw or change the house with the Edit house button on the card.') : tr('The House Builder integration is not installed: the model is kept inside the card configuration.')}</div>
      <label>${tr('Height')}<input type="text" data-k="height" value="${esc(c.height || '')}" placeholder="80vh"></label>
      <label>${tr('Start view')}<input type="text" data-k="start_level" value="${esc(c.start_level || '')}" placeholder="yard"></label>
      <label>${tr('Quality')}<select data-k="quality">${opt('', tr('High'), c.quality)}${opt('low', tr('Low (no shadows)'), c.quality)}</select></label>
      <label>${tr('Weather effects')}<select data-k="effects">${[
        ['', tr('As in the model')],
        ['auto', tr('Follow HA weather')],
        ['off', tr('Do not show')],
        ['rain', tr('Always rain')],
        ['snow', tr('Always snow')],
        ['storm', tr('Always thunderstorm')],
        ['fog', tr('Always fog')],
      ]
        .map(([v, n]) => opt(v, n, c.effects))
        .join('')}</select></label>
      <label>${tr('Night brightness')}<select data-k="night_brightness">${[
        ['0', tr('Dark')],
        ['25', tr('Dim')],
        ['', tr('As in the model')],
        ['50', tr('Medium')],
        ['75', tr('Light')],
        ['100', tr('Very light')],
      ]
        .map(([v, n]) => opt(v, n, c.night_brightness))
        .join('')}</select></label>
      <label>${tr('Language')}<select data-k="language">${opt('', tr('As in Home Assistant'), c.language)}${languages()
        .map((l) => opt(l, l.toUpperCase(), c.language))
        .join('')}</select></label>
      <label class="chk"><input type="checkbox" data-k="light_icons" ${c.light_icons === false ? '' : 'checked'}>${tr('Light buttons')}</label>
      <label>${tr('Sun, moon, stars and clouds')}<select data-k="sky">${opt('', tr('As in the model'), c.sky)}${opt('true', tr('Show'), c.sky)}${opt('false', tr('Do not show'), c.sky)}</select></label>
      <label class="chk"><input type="checkbox" data-k="show_values" ${c.show_values ? 'checked' : ''}>${tr('Show device values on the labels')}</label></div>`;
    this.querySelector('.hbe').onchange = (e) => {
      const k = e.target.dataset.k;
      if (!k) return;
      const n = { ...this._c },
        v = e.target.type === 'checkbox' ? e.target.checked : e.target.value.trim();
      if (k === 'light_icons') {
        if (v) delete n[k];
        else n[k] = false;
      } else if (k === 'show_values') {
        if (v) n[k] = true;
        else delete n[k];
      } else if (k === 'sky' && v !== '') n[k] = v === 'true';
      else if (k === 'night_brightness' && v !== '') n[k] = +v;
      else if (v === '') delete n[k];
      else n[k] = v;
      if (k === 'model_file' && v) delete n.model; // a file replaces the model kept in the card
      this._c = n;
      this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: n }, bubbles: true, composed: true }));
    };
  }
}
