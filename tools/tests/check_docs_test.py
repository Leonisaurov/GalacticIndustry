#!/usr/bin/env python3
"""Pruebas de tools/check-docs.py en un proyecto minimo temporal."""
from __future__ import annotations

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
SCRIPT = PROJECT / "tools" / "check-docs.py"


class CheckDocsTest(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="gi-docs-")
        self.root = Path(self._tmp.name)
        (self.root / "docs" / "systems").mkdir(parents=True)
        (self.root / "docs" / "INDEX.md").write_text(
            "[Sistema](systems/sistema.md)\n", encoding="utf-8"
        )
        (self.root / "docs" / "systems" / "sistema.md").write_text(
            "# Sistema\n", encoding="utf-8"
        )
        policies = self.root / "docs" / "policies"
        policies.mkdir(parents=True)
        names = (
            "session-start.md",
            "continuity.md",
            "commits.md",
            "updates.md",
            "documentation.md",
            "testing.md",
            "game-rules.md",
            "plan-refinement.md",
        )
        for name in names:
            (policies / name).write_text(f"# {name}\n", encoding="utf-8")
        (self.root / "AGENTS.md").write_text(
            "[Indice](docs/INDEX.md)\n"
            + "\n".join(f"[Politica](docs/policies/{name})" for name in names)
            + "\n",
            encoding="utf-8",
        )

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def run_tool(self, *extra: str):
        return subprocess.run(
            [sys.executable, str(SCRIPT), "--root", str(self.root), *extra],
            capture_output=True,
            text=True,
            timeout=30,
        )

    def test_valid_docs_pass(self) -> None:
        result = self.run_tool()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("check-docs: OK", result.stdout)

    def test_broken_relative_link_fails(self) -> None:
        (self.root / "AGENTS.md").write_text(
            "[Indice](docs/INDEX.md)\n[Roto](docs/no-existe.md)\n", encoding="utf-8"
        )
        result = self.run_tool()
        self.assertEqual(result.returncode, 1)
        self.assertIn("no existe", result.stderr)

    def test_missing_policy_fails(self) -> None:
        (self.root / "docs" / "policies" / "testing.md").unlink()
        result = self.run_tool()
        self.assertEqual(result.returncode, 1)
        self.assertIn("politica obligatoria", result.stderr)

    def test_budgets_reports_cost_and_exits_ok(self) -> None:
        result = self.run_tool("--budgets")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("coste estimado de lectura", result.stdout)
        self.assertIn("AGENTS.md", result.stdout)
        self.assertIn("TOTAL:", result.stdout)

    def test_system_fiche_missing_from_index_fails(self) -> None:
        (self.root / "docs" / "systems" / "otra.md").write_text(
            "# Otra\n", encoding="utf-8"
        )
        result = self.run_tool()
        self.assertEqual(result.returncode, 1)
        self.assertIn("no referenciada", result.stderr)


if __name__ == "__main__":
    unittest.main(verbosity=2)
