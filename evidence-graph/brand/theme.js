/* Apply the saved palette in the head, before the browser paints the page. */
(() => {
  const key = 'evidentgraph.theme';
  const root = document.documentElement;
  let theme = 'dark';

  function readPreference() {
    try {
      return window.localStorage.getItem(key) === 'light' ? 'light' : 'dark';
    } catch {
      return theme;
    }
  }

  function updateSwitch(button) {
    button.setAttribute('aria-checked', String(theme === 'dark'));
    button.title = theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro';
  }

  function apply(value) {
    theme = value;
    root.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#16182a' : '#f6f6fa';
    for (const button of document.querySelectorAll('eg-theme-picker button')) updateSwitch(button);
  }

  apply(readPreference());

  class ThemePicker extends HTMLElement {
    connectedCallback() {
      if (this.firstChild) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('role', 'switch');
      button.setAttribute('aria-label', 'Tema escuro');
      button.innerHTML = `<span class="theme-track" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>
        <svg viewBox="0 0 24 24" focusable="false"><path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z"/></svg>
      </span>`;
      updateSwitch(button);
      button.addEventListener('click', () => {
        apply(theme === 'dark' ? 'light' : 'dark');
        try {
          window.localStorage.setItem(key, theme);
        } catch {
          // The active page still accepts a choice when persistent storage is unavailable.
        }
      });
      this.append(button);
    }
  }
  customElements.define('eg-theme-picker', ThemePicker);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(readPreference());
  });
  window.addEventListener('pageshow', () => apply(readPreference()));
})();
