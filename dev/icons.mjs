// <ha-icon> pakaitalas vietinei peržiūrai: visas MDI rinkinys (Home Assistant turi savo <ha-icon>)
import * as mdi from '@mdi/js';
const path = (n) =>
  mdi[
    'mdi' +
      String(n || '')
        .replace(/^mdi:/, '')
        .split('-')
        .map((w) => w[0]?.toUpperCase() + w.slice(1))
        .join('')
  ];
if (!customElements.get('ha-icon'))
  customElements.define(
    'ha-icon',
    class extends HTMLElement {
      static get observedAttributes() {
        return ['icon'];
      }
      connectedCallback() {
        this.r();
      }
      attributeChangedCallback() {
        this.r();
      }
      r() {
        const n = this.getAttribute('icon'),
          d = path(n);
        if (n && !d) {
          console.warn('MDI icon not found:', n);
          (window.__missingIcons ||= new Set()).add(n);
        }
        this.style.display = 'inline-flex';
        this.innerHTML = `<svg viewBox="0 0 24 24" style="width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);fill:currentColor"><path d="${d || ''}"/></svg>`;
      }
    },
  );
