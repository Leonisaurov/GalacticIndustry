#!/usr/bin/env python3
"""Valida la documentacion local del proyecto.

Comprueba que:

- los enlaces Markdown relativos de `AGENTS.md` y `docs/**/*.md` existen;
- ningun enlace relativo sale del proyecto;
- todas las fichas de `docs/systems/*.md` aparecen referenciadas en
  `docs/INDEX.md`;
- las ocho politicas obligatorias existen y estan enlazadas desde `AGENTS.md`.

No usa red ni valida anclas `#seccion`.

Uso:
    python3 tools/check-docs.py
    python3 tools/check-docs.py --root /ruta/al/proyecto
    python3 tools/check-docs.py --budgets
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

LINK_RE = re.compile(r"!?\[[^\]]*\]\(([^)]+)\)")
SYSTEM_REF_RE = re.compile(r"systems/([A-Za-z0-9_.-]+\.md)")

REQUIRED_POLICIES = (
    "session-start.md",
    "continuity.md",
    "commits.md",
    "updates.md",
    "documentation.md",
    "testing.md",
    "game-rules.md",
    "plan-refinement.md",
)


def project_root(value: str | None) -> Path:
    if value:
        return Path(value).expanduser().resolve()
    return Path(__file__).resolve().parent.parent


def markdown_files(root: Path) -> list[Path]:
    files = [root / "AGENTS.md"] if (root / "AGENTS.md").exists() else []
    docs = root / "docs"
    if docs.exists():
        files.extend(sorted(docs.rglob("*.md")))
    return files


def resolve_target(root: Path, source: Path, raw: str) -> tuple[Path | None, str | None]:
    target = raw.strip()
    if target.startswith("<") and target.endswith(">"):
        target = target[1:-1].strip()
    if not target or target.startswith(("http://", "https://", "mailto:", "#")):
        return None, None
    target = target.split("#", 1)[0].strip()
    if not target:
        return None, None
    candidate = (source.parent / target).resolve()
    try:
        candidate.relative_to(root)
    except ValueError:
        return candidate, "apunta fuera del proyecto"
    if not candidate.exists():
        return candidate, "no existe"
    return candidate, None


def budgets(root: Path) -> None:
    """Informa del coste estimado de lectura de cada documento (tokens)."""
    rows: list[tuple[int, int, Path]] = []
    total_words = 0
    for source in markdown_files(root):
        words = len(source.read_text(encoding="utf-8").split())
        total_words += words
        rows.append((round(words * 1.35), words, source.relative_to(root)))
    rows.sort(key=lambda row: row[0], reverse=True)
    print("check-docs --budgets: coste estimado de lectura (1 token ~= 0.74 palabras)")
    for tokens, words, rel in rows:
        print(f"{tokens:7d} tok  {words:6d} w  {rel}")
    print(f"TOTAL: {round(total_words * 1.35)} tokens ({total_words} palabras) "
          f"en {len(rows)} documentos")


def check(root: Path, quiet: bool = False) -> list[str]:
    errors: list[str] = []
    checked = 0
    for source in markdown_files(root):
        text = source.read_text(encoding="utf-8")
        for match in LINK_RE.finditer(text):
            raw = match.group(1)
            _, problem = resolve_target(root, source, raw)
            if problem is None:
                checked += 1
                continue
            rel = source.relative_to(root)
            errors.append(f"{rel}: enlace {raw!r} {problem}")

    policies_dir = root / "docs" / "policies"
    agents = root / "AGENTS.md"
    agents_text = agents.read_text(encoding="utf-8") if agents.exists() else ""
    for name in REQUIRED_POLICIES:
        policy = policies_dir / name
        if not policy.exists():
            errors.append(f"docs/policies/{name}: falta la politica obligatoria")
        elif f"docs/policies/{name}" not in agents_text:
            errors.append(f"docs/policies/{name}: no esta enlazada desde AGENTS.md")

    index = root / "docs" / "INDEX.md"
    systems_dir = root / "docs" / "systems"
    if index.exists() and systems_dir.exists():
        referenced = set(SYSTEM_REF_RE.findall(index.read_text(encoding="utf-8")))
        for fiche in sorted(systems_dir.glob("*.md")):
            if fiche.name not in referenced:
                errors.append(
                    f"docs/systems/{fiche.name}: ficha no referenciada en docs/INDEX.md"
                )

    if not quiet:
        if errors:
            print(f"check-docs: {len(errors)} problema(s), {checked} enlace(s) validos.")
            for error in errors:
                print(f"  - {error}", file=sys.stderr)
        else:
            print(f"check-docs: OK ({checked} enlaces locales, fichas de INDEX.md referenciadas).")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Valida enlaces y fichas de la documentacion.")
    parser.add_argument("--root", default=None, help="Raiz del proyecto.")
    parser.add_argument("--quiet", action="store_true", help="Solo errores.")
    parser.add_argument(
        "--budgets",
        action="store_true",
        help="Estima el coste en tokens de cada documento y termina (exit 0).",
    )
    args = parser.parse_args()
    root = project_root(args.root)
    if args.budgets:
        budgets(root)
        return 0
    return 1 if check(root, args.quiet) else 0


if __name__ == "__main__":
    sys.exit(main())
