/* House Builder — Editor: export/import JSON and saving (model file through the integration or the card configuration).
 * Methods of HouseBuilderCard (mixed into its prototype in house-builder-card.js). */
import { tr, setLang, languages } from '../../hb-i18n.js';
import { TAG, esc, r2, clone, icoFor, polyArea, centroid, DEG } from '../../card/util.js';

export class EditorIO {
  _edExport() {
    const blob = new Blob([JSON.stringify(this._ed.model, null, 1)], { type: 'application/json' }),
      a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = tr('house-model.json');
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  _edImport() {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.onchange = async () => {
      try {
        const m = JSON.parse(await inp.files[0].text());
        if (!m.buildings) throw new Error(tr('this is not a house model'));
        this._ed.model = this._L.mdl.normalize(m);
        this._ed.sel = null;
        this._edCommit('import');
        this._edFit();
        this._edRender();
      } catch (e) {
        alert(tr('Import failed:') + ' ' + e.message);
      }
    };
    inp.click();
  }
  // only this card's configuration is changed (other House Builder cards on the dashboard keep their own model)
  async _saveCardConfig(nc) {
    const h = this._hass,
      seg = location.pathname.split('/')[1],
      url_path = seg === 'lovelace' ? null : seg;
    const cfg = await h.callWS({ type: 'lovelace/config', url_path });
    const all = [],
      visit = (cards) =>
        (cards || []).forEach((c) => {
          if (c?.type === 'custom:' + TAG) all.push(c);
          visit(c?.cards);
          if (c?.card) visit([c.card]);
        });
    for (const v of cfg.views || []) {
      visit(v.cards);
      (v.sections || []).forEach((s) => visit(s.cards));
    }
    const me = JSON.stringify(this._raw),
      mine = all.filter((c) => JSON.stringify(c) === me),
      target = mine.length ? mine : all.length === 1 ? all : null;
    if (!target)
      throw new Error(
        all.length
          ? tr('this card could not be told apart from the other House Builder cards on the dashboard')
          : tr("the card was not found in this dashboard's configuration"),
      );
    const next = { type: 'custom:' + TAG, ...nc };
    for (const c of target) {
      for (const k of Object.keys(c)) delete c[k];
      Object.assign(c, clone(next));
    }
    await h.callWS({ type: 'lovelace/config/save', url_path, config: cfg });
    this._raw = next;
  }
  async _edSave(btn) {
    const E = this._ed,
      model = E.model,
      file = this._hbOK ? E.file || '' : '';
    btn.disabled = true;
    btn.textContent = tr('Saving…');
    try {
      if (file) await this._hbWS('model/save', { model_id: file, model });
      const nc = { ...this._config };
      delete nc.type;
      if (file) {
        nc.model_file = file;
        delete nc.model;
      } else {
        delete nc.model_file;
        nc.model = model;
      }
      let note = '';
      if (!file || file !== this._config.model_file || this._config.model) {
        try {
          await this._saveCardConfig(nc);
          this._config = nc;
        } catch (err) {
          if (!file) throw err;
          note = `${tr('Saved to the file, but the card configuration could not be changed')} (${err.message || err.code}). ${tr('Add this to the card:')} model_file: ${file}`;
        }
      }
      if (file) {
        this._fileModel = clone(model);
        this._fileId = file;
      }
      this._modelSig = JSON.stringify(model);
      try {
        localStorage.removeItem('hb-draft');
      } catch {
        /* */
      }
      this._toast(note || (file ? `${tr('Saved ✓')} · /config/house_builder/${file}.yaml` : tr('Saved ✓')), note ? 15000 : 3500);
      this._edClose(true);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = tr('Error:') + ' ' + (err.message || err.code || err);
    }
  }
}
