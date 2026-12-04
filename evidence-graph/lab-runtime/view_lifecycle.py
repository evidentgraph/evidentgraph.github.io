"""Bootstrap generated viewers after their deferred listeners; never patch published M3.

All generated entry scripts are parser-inserted, ordered defer scripts. A last
script starts the core only after every extension has registered eg:ready.
"""
from pathlib import Path
import re


BOOTSTRAP = ''''use strict';
(() => {
  const select = document.getElementById('workspaceSource');
  if (window.EG_BOOT_STARTED) return;
  window.EG_BOOT_STARTED = true;
  window.EG_WORKSPACE_READY = false;
  document.addEventListener('eg:ready', () => {
    // This handler was registered last, after graph, investigation and source UI.
    window.EG_WORKSPACE_READY = true;
    if (select) { select.disabled = false; select.removeAttribute('aria-busy'); }
    document.dispatchEvent(new CustomEvent('eg:workspace-ready'));
  }, {once:true});
  if (typeof window.EGStart !== 'function') throw new Error('Inicialização incompleta');
  window.EGStart();
})();
'''


def prepare(texts: dict[str, str]) -> None:
    """Mutate only an in-memory build; refuse an unexpected source layout."""
    if texts['app.js'].count('\nboot();') != 1:
        raise ValueError('Unexpected core bootstrap; review lifecycle patch')
    if texts['index.html'].count('id="workspaceSource"') != 1:
        raise ValueError('Expected a single source selector')
    # Earlier preview templates supplied the workspace name as plain text.
    texts['index.html'] = texts['index.html'].replace(
        '<div>Grupo Aurora <span class="slash">',
        '<div><span id="contextName">Grupo Aurora</span> <span class="slash">')
    texts['app.js'] = texts['app.js'].replace('\nboot();', '\nwindow.EGStart = boot;')
    texts['index.html'] = re.sub(
        r'<!-- public-preview:start -->.*?<!-- public-preview:end -->\n?',
        '', texts['index.html'], flags=re.DOTALL)
    texts['index.html'] = texts['index.html'].replace(
        'id="workspaceSource"', 'id="workspaceSource" disabled aria-busy="true"')
    texts['index.html'] = texts['index.html'].replace(
        '</head>', '<script src="view_bootstrap.js" defer></script></head>')
    texts['view_bootstrap.js'] = BOOTSTRAP


def prepare_brand(texts: dict[str, str], preview: Path) -> dict[Path, bytes]:
    """Copy the shared public assets used by the viewer into its output."""
    if '../brand/' not in texts['index.html']:
        return {}
    root = preview.parent / 'brand'
    if not (root / 'brand.css').is_file() or not (root / 'favicon.svg').is_file():
        raise ValueError('Missing shared brand assets')
    texts['index.html'] = texts['index.html'].replace('../brand/', 'brand/')
    return {Path('brand') / path.relative_to(root): path.read_bytes()
            for path in root.rglob('*') if path.is_file()}


def write_assets(out: Path, texts: dict[str, str], brand: dict[Path, bytes]) -> None:
    for name, text in texts.items():
        if name != 'manifest.json':
            (out / name).write_bytes(text.encode('utf-8'))
    for name, raw in brand.items():
        target = out / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(raw)


def standalone_html(texts: dict[str, str]) -> str:
    """Inline viewer scripts in their existing execution order, with local CSS."""
    html = texts['index.html']
    for href in re.findall(r'<link rel="stylesheet" href="([^"]+)">', html):
        asset = href.partition('?')[0]
        if asset in texts:
            html = html.replace(f'<link rel="stylesheet" href="{href}">', '<style>' + texts[asset] + '</style>')
    script_tag = r'<script src="([^"]+)" defer></script>'
    scripts = [texts[src.partition('?')[0]].replace('</script', '<\\/script')
               for src in re.findall(script_tag, html)]
    html = re.sub(script_tag, '', html)
    return html.replace('</body>', '<script>' + '\n'.join(scripts) + '</script></body>')
