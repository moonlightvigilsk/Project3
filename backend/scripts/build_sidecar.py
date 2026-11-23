"""Builds backend.exe for the desktop app (US-25) with PyInstaller, then copies it to
desktop/src-tauri/binaries/ under the name Tauri expects for `externalBin`
(`backend-<target triple>.exe`).

Run from backend/: `uv run --system-certs python scripts/build_sidecar.py`
"""

import shutil
import sys
from pathlib import Path

import PyInstaller.__main__

BACKEND = Path(__file__).resolve().parent.parent
TARGET = BACKEND.parent / "desktop" / "src-tauri" / "binaries" / "backend-x86_64-pc-windows-msvc.exe"

# spaCy finds its parts (languages, pipeline factories, the model) through package data and
# entry points that PyInstaller's import scan does not see: collect them whole.
COLLECT_ALL = ["spacy", "fr_core_news_md", "thinc", "spacy_legacy", "spacy_loggers", "srsly", "catalogue", "confection", "weasel"]
COPY_METADATA = ["spacy", "fr_core_news_md", "thinc", "spacy_legacy", "spacy_loggers"]


def main() -> None:
    args = [
        str(BACKEND / "sidecar.py"),
        "--name=backend",
        "--onefile",
        "--noconfirm",
        "--clean",
        f"--distpath={BACKEND / 'dist'}",
        f"--workpath={BACKEND / 'build'}",
        f"--specpath={BACKEND / 'build'}",
        # Grammar catalog: app/services/grammar_catalog/yaml_loader.py reads <root>/grammar/fr.
        f"--add-data={BACKEND / 'grammar'}{';' if sys.platform == 'win32' else ':'}grammar",
        f"--paths={BACKEND}",
    ]
    args += [f"--collect-all={name}" for name in COLLECT_ALL]
    args += [f"--copy-metadata={name}" for name in COPY_METADATA]
    PyInstaller.__main__.run(args)

    built = BACKEND / "dist" / "backend.exe"
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(built, TARGET)
    print(f"{built} -> {TARGET} ({built.stat().st_size / 1e6:.0f} MB)")


if __name__ == "__main__":
    main()
