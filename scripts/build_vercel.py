"""Copy only the public demo assets approved by the governance server."""

from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "evidence-graph" / "governance"))
from serve import DEMO_ENTRIES, PUBLISHED_ASSETS, demo_entry_html


def build():
    output = ROOT / "dist-public"
    if output.resolve() != output or (output.exists() and not output.is_dir()):
        raise ValueError("O destino dist-public precisa ser um diretório real na raiz do projeto.")

    with TemporaryDirectory(prefix=".evidentgraph-vercel-", dir=ROOT) as temp:
        static = Path(temp) / "dist-public"
        for route in sorted(PUBLISHED_ASSETS):
            relative = Path(route.lstrip("/"))
            source = ROOT / relative
            if source.resolve() != source or not source.is_file():
                raise ValueError(f"Arquivo público ausente ou inválido: {route}")
            target = static / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
        for route, (directory, view) in DEMO_ENTRIES.items():
            source = static / directory.lstrip("/") / "index.html"
            target = static / route.lstrip("/") / "index.html"
            target.parent.mkdir()
            target.write_bytes(demo_entry_html(source.read_bytes(), directory, view))

        if output.exists():
            shutil.rmtree(output)
        static.rename(output)

    return output


if __name__ == "__main__":
    path = build()
    print(f"{len(PUBLISHED_ASSETS) + len(DEMO_ENTRIES)} arquivos públicos em {path.name}/")
