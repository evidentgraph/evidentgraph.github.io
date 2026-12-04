/* Apply the saved palette in the head, before the browser paints the page. */
(() => {
  const key = 'evidentgraph.theme';
  const root = document.documentElement;
  const original = root.dataset.themeDefault || 'light';
  const normalize = value => value === 'light' || value === 'dark' ? value : 'default';
  let preference = 'default';

  function readPreference() {
    try {
      return normalize(window.localStorage.getItem(key));
    } catch {
      return preference;
    }
  }

  function apply(value) {
    preference = normalize(value);
    const theme = preference === 'default' ? original : preference;
    root.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#16182a' : '#f6f6fa';
    for (const select of document.querySelectorAll('eg-theme-picker select')) {
      select.value = preference;
    }
  }

  apply(readPreference());

  class ThemePicker extends HTMLElement {
    connectedCallback() {
      if (this.firstChild) return;
      const label = document.createElement('label');
      label.append('Tema');
      const select = document.createElement('select');
      select.append(new Option('Padrão', 'default'), new Option('Claro', 'light'), new Option('Escuro', 'dark'));
      select.value = preference;
      select.addEventListener('change', () => {
        apply(select.value);
        try {
          if (preference === 'default') window.localStorage.removeItem(key);
          else window.localStorage.setItem(key, preference);
        } catch {
          // The active page still accepts a choice when persistent storage is unavailable.
        }
      });
      label.append(select);
      this.append(label);
    }
  }
  customElements.define('eg-theme-picker', ThemePicker);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(readPreference());
  });
  window.addEventListener('pageshow', () => apply(readPreference()));
})();
