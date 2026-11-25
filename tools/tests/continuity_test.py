#!/usr/bin/env python3
"""Pruebas de concurrencia de la continuidad de GalacticIndustry.

Se ejecutan en un sandbox temporal: copian el tracker, el panel y las
herramientas, y nunca modifican el proyecto real.

Uso:
    python3 tools/tests/continuity_test.py
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
import time
import unittest
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
COPY_FILES = [
    "tools/continuity.py",
    "tools/continuity_io.py",
    "tools/continuity_model.py",
    "tools/sync-dashboard.py",
    "docs/IMPLEMENTATION_TRACKER.json",
    "docs/INDEX.md",
    "docs/STATUS.md",
    "docs/dashboard/index.html",
    "docs/dashboard/dashboard.css",
    "docs/dashboard/dashboard.js",
    "docs/sessions/README.md",
]
COPY_GLOBS = ["docs/updates/*.md", "docs/systems/*.md", "docs/sessions/*.md"]


class ContinuityTest(unittest.TestCase):
    def setUp(self) -> None:
        base = Path("/tmp/opencode")
        base.mkdir(parents=True, exist_ok=True)
        self.root = Path(tempfile.mkdtemp(prefix="gi-cont-", dir=str(base)))
        for rel in COPY_FILES:
            self._copy(rel)
        for pattern in COPY_GLOBS:
            for path in PROJECT.glob(pattern):
                self._copy(str(path.relative_to(PROJECT)))
        (self.root / "docs" / "sessions").mkdir(parents=True, exist_ok=True)
        (self.root / "docs" / "systems").mkdir(parents=True, exist_ok=True)
        (self.root / "docs" / "audits").mkdir(parents=True, exist_ok=True)
        self.env = dict(os.environ)
        self.env["GI_PROJECT_ROOT"] = str(self.root)
        self.env["GI_LOCK_TIMEOUT"] = "10"
        # Deja los derivados coherentes antes de cada prueba.
        result = self.run_tool("sync-dashboard.py", "--quiet")
        self.assertEqual(result.returncode, 0, result.stderr)

    def tearDown(self) -> None:
        shutil.rmtree(self.root, ignore_errors=True)

    def _copy(self, rel: str) -> None:
        src = PROJECT / rel
        dst = self.root / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)

    def run_tool(self, script: str, *args: str, timeout: float = 30.0):
        return subprocess.run(
            [sys.executable, str(self.root / "tools" / script), *args],
            cwd=str(self.root),
            env=self.env,
            capture_output=True,
            text=True,
            timeout=timeout,
        )

    def run_continuity(self, *args: str, timeout: float = 30.0):
        return self.run_tool("continuity.py", *args, timeout=timeout)

    def tracker(self) -> dict:
        return json.loads((self.root / "docs" / "IMPLEMENTATION_TRACKER.json").read_text(encoding="utf-8"))

    def task(self, task_id: str) -> dict:
        return next(t for t in self.tracker()["tasks"] if t["id"] == task_id)

    def plan(self, task_id: str, marker: str, expect: str | None = None) -> dict:
        current = self.task(task_id)
        return {
            "sessionId": "S-900",
            "operations": [
                {
                    "op": "task.update",
                    "id": task_id,
                    "expectUpdatedAt": expect if expect is not None else current["updatedAt"],
                    "set": {"technicalNotes": marker},
                }
            ],
        }

    def write_plan(self, name: str, plan: dict) -> str:
        path = self.root / name
        path.write_text(json.dumps(plan, ensure_ascii=False, indent=2), encoding="utf-8")
        return str(path)

    def new_test_session(self, title: str = "auditoría de prueba") -> str:
        created = self.run_continuity(
            "new-session", "--agent", "test", "--title", title
        )
        self.assertEqual(created.returncode, 0, created.stderr)
        return created.stdout.splitlines()[0].strip()

    def create_test_audit(self, session_id: str = "") -> tuple[str, str]:
        if not session_id:
            session_id = self.new_test_session()
        (self.root / "docs" / "audits" / "AUD-001.md").write_text(
            "# Auditoría AUD-001\n\nInforme de prueba.\n", encoding="utf-8"
        )
        now = "2026-11-24T12:00:00-06:00"
        audit = {
            "id": "AUD-001",
            "name": "Auditoría de prueba",
            "objective": "Probar el ciclo de auditoría.",
            "scope": "Solo el harness de continuidad de prueba.",
            "status": "EN_PROGRESO",
            "document": "docs/audits/AUD-001.md",
            "approval": {
                "explicit": True,
                "approvedBy": "Usuario",
                "approvedAt": now,
                "evidence": "Autorizo esta auditoría de prueba.",
            },
            "cycles": [],
            "findings": [],
            "createdAt": now,
            "updatedAt": now,
        }
        plan = self.write_plan(
            "audit-add.json",
            {"sessionId": session_id, "operations": [{"op": "audit.add", "value": audit}]},
        )
        added = self.run_continuity("apply", plan, "--no-sync")
        self.assertEqual(added.returncode, 0, added.stderr + added.stdout)
        current = self.tracker()
        audit = next(a for a in current["audits"] if a["id"] == "AUD-001")
        cycle = {
            "id": "C-001",
            "sessionId": session_id,
            "date": now,
            "summary": "Revisé el flujo en el sandbox.",
        }
        plan = self.write_plan(
            "audit-cycle.json",
            {"sessionId": session_id, "operations": [{"op": "audit.cycle.add", "auditId": "AUD-001", "value": cycle}]},
        )
        added = self.run_continuity("apply", plan, "--no-sync")
        self.assertEqual(added.returncode, 0, added.stderr + added.stdout)
        return session_id, "AUD-001"

    def start_apply(self, plan_path: str, *extra: str):
        return subprocess.Popen(
            [
                sys.executable,
                str(self.root / "tools" / "continuity.py"),
                "apply",
                plan_path,
                "--no-sync",
                *extra,
            ],
            cwd=str(self.root),
            env=self.env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )

    # A. Modificaciones independientes -------------------------------------
    def test_a_independent_task_updates_are_preserved(self) -> None:
        plan_a = self.write_plan("a.json", self.plan("T-102", "marca-A"))
        plan_b = self.write_plan("b.json", self.plan("T-103", "marca-B"))
        first = self.start_apply(plan_a)
        second = self.start_apply(plan_b)
        out_a, err_a = first.communicate(timeout=30)
        out_b, err_b = second.communicate(timeout=30)
        self.assertEqual(first.returncode, 0, err_a + out_a)
        self.assertEqual(second.returncode, 0, err_b + out_b)
        self.assertEqual(self.task("T-102")["technicalNotes"], "marca-A")
        self.assertEqual(self.task("T-103")["technicalNotes"], "marca-B")

    # B. Misma tarea, mismos campos ---------------------------------------
    def test_b_same_task_conflict_is_explicit(self) -> None:
        expected = self.task("T-102")["updatedAt"]
        plan_a = self.write_plan("same-a.json", self.plan("T-102", "marca-A", expected))
        plan_b = self.write_plan("same-b.json", self.plan("T-102", "marca-B", expected))
        first = self.start_apply(plan_a)
        second = self.start_apply(plan_b)
        out_a, err_a = first.communicate(timeout=30)
        out_b, err_b = second.communicate(timeout=30)
        codes = sorted([first.returncode, second.returncode])
        self.assertEqual(codes, [0, 2], (err_a, err_b))
        value = self.task("T-102")["technicalNotes"]
        self.assertIn(value, {"marca-A", "marca-B"})
        # No se pierde en silencio: queda exactamente una de las dos marcas.
        self.assertEqual(value.count("marca-"), 1)

    # C. Interrupción durante la escritura ---------------------------------
    def test_c_interrupted_write_keeps_valid_tracker(self) -> None:
        before = (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").read_text(encoding="utf-8")
        plan = self.write_plan("crash.json", self.plan("T-102", "no-debe-escribirse"))
        script = textwrap.dedent(
            f"""
            import json, os, sys
            sys.path.insert(0, {str(self.root / 'tools')!r})
            import continuity
            import continuity_io as cio
            cio.os.replace = lambda src, dst: os._exit(9)
            plan = json.load(open({plan!r}, encoding="utf-8"))
            continuity.apply_plan(plan, sync=False, base={str(self.root)!r})
            """
        )
        proc = subprocess.run(
            [sys.executable, "-c", script],
            cwd=str(self.root),
            env=self.env,
            capture_output=True,
            text=True,
            timeout=30,
        )
        self.assertEqual(proc.returncode, 9, proc.stderr)
        after = (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").read_text(encoding="utf-8")
        self.assertEqual(before, after)
        json.loads(after)  # sigue siendo JSON válido
        # El bloqueo se liberó al morir el proceso.
        self.assertEqual(self.run_continuity("lock-status").returncode, 0)

    # D. Bloqueos ----------------------------------------------------------
    def test_d_lock_blocks_times_out_and_is_released(self) -> None:
        holder = self._start_lock_holder(seconds=3)
        try:
            line = holder.stdout.readline().strip()
            self.assertEqual(line, "locked")
            busy = self.run_continuity("lock-status")
            self.assertEqual(busy.returncode, 1, busy.stdout + busy.stderr)
            self.assertIn("ocupado", busy.stdout)
            plan = self.write_plan("locked.json", self.plan("T-102", "tras-bloqueo"))
            timeout = self.run_continuity("apply", plan, "--no-sync", "--timeout", "0.2")
            self.assertEqual(timeout.returncode, 4, timeout.stderr)
            holder.wait(timeout=10)
            free = self.run_continuity("lock-status")
            self.assertEqual(free.returncode, 0, free.stdout + free.stderr)
            self.assertIn("libre", free.stdout)
        finally:
            if holder.poll() is None:
                holder.kill()
                holder.wait()
            for stream in (holder.stdout, holder.stderr):
                if stream:
                    stream.close()

    def test_d2_killed_process_releases_lock(self) -> None:
        holder = self._start_lock_holder(seconds=30)
        try:
            self.assertEqual(holder.stdout.readline().strip(), "locked")
            holder.kill()
            holder.wait(timeout=10)
            free = self.run_continuity("lock-status")
            self.assertEqual(free.returncode, 0, free.stderr)
        finally:
            if holder.poll() is None:
                holder.kill()
                holder.wait()
            for stream in (holder.stdout, holder.stderr):
                if stream:
                    stream.close()

    # N. lock-status detecta lectores compartidos ------------------------
    def test_n_lock_status_detects_shared_reader(self) -> None:
        holder = self._start_lock_holder(seconds=2, shared=True)
        try:
            self.assertEqual(holder.stdout.readline().strip(), "locked")
            busy = self.run_continuity("lock-status")
            self.assertEqual(busy.returncode, 1, busy.stdout + busy.stderr)
            self.assertIn("ocupado", busy.stdout)
            holder.wait(timeout=10)
            free = self.run_continuity("lock-status")
            self.assertEqual(free.returncode, 0, free.stdout + free.stderr)
        finally:
            if holder.poll() is None:
                holder.kill()
                holder.wait()
            for stream in (holder.stdout, holder.stderr):
                if stream:
                    stream.close()

    def _start_lock_holder(self, seconds: int, shared: bool = False):
        script = textwrap.dedent(
            f"""
            import sys, time
            sys.path.insert(0, {str(self.root / 'tools')!r})
            import continuity_io as cio
            with cio.project_lock({str(self.root)!r}, timeout=5, shared={shared!r}):
                print("locked", flush=True)
                time.sleep({seconds})
            """
        )
        return subprocess.Popen(
            [sys.executable, "-c", script],
            cwd=str(self.root),
            env=self.env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )

    # E. Sincronización concurrente ---------------------------------------
    def test_e_concurrent_sync_is_coherent(self) -> None:
        plan = self.write_plan("sync.json", self.plan("T-102", "sync-concurrente"))
        applied = self.run_continuity("apply", plan, "--no-sync")
        self.assertEqual(applied.returncode, 0, applied.stderr)
        first = subprocess.Popen(
            [sys.executable, str(self.root / "tools" / "sync-dashboard.py"), "--quiet"],
            cwd=str(self.root),
            env=self.env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        second = subprocess.Popen(
            [sys.executable, str(self.root / "tools" / "sync-dashboard.py"), "--quiet"],
            cwd=str(self.root),
            env=self.env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        out_a, err_a = first.communicate(timeout=30)
        out_b, err_b = second.communicate(timeout=30)
        self.assertEqual(first.returncode, 0, err_a + out_a)
        self.assertEqual(second.returncode, 0, err_b + out_b)
        check = self.run_tool("sync-dashboard.py", "--check", "--quiet")
        self.assertEqual(check.returncode, 0, check.stderr)
        embedded = (self.root / "docs" / "dashboard" / "index.html").read_text(encoding="utf-8")
        self.assertIn('"technicalNotes": "sync-concurrente"', embedded)

    # F. Conservación del trabajo ajeno ------------------------------------
    def test_f_foreign_changes_are_preserved(self) -> None:
        foreign = self.root / "docs" / "FOREIGN.md"
        foreign.write_text("trabajo de otra sesión\n", encoding="utf-8")
        plan_foreign = self.write_plan("foreign.json", self.plan("T-103", "marca-ajena"))
        plan_own = self.write_plan("own.json", self.plan("T-102", "marca-propia"))
        self.assertEqual(self.run_continuity("apply", plan_foreign, "--no-sync").returncode, 0)
        self.assertEqual(self.run_continuity("apply", plan_own, "--no-sync").returncode, 0)
        self.assertEqual(self.task("T-103")["technicalNotes"], "marca-ajena")
        self.assertEqual(self.task("T-102")["technicalNotes"], "marca-propia")
        self.assertEqual(foreign.read_text(encoding="utf-8"), "trabajo de otra sesión\n")
        self.assertEqual(self.run_tool("sync-dashboard.py", "--quiet").returncode, 0)
        self.assertEqual(foreign.read_text(encoding="utf-8"), "trabajo de otra sesión\n")

    # G. Reserva de tarea --------------------------------------------------
    def test_g_claim_prevents_duplicate_work(self) -> None:
        # El plan base está cerrado; el sandbox prepara una tarea reabrible.
        tracker = self.tracker()
        task = next(t for t in tracker["tasks"] if t["id"] == "T-102")
        task["status"] = "LISTO"
        task.pop("assignedSessionId", None)
        task.pop("assignedAt", None)
        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(tracker, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        first = self.run_continuity(
            "claim", "T-102", "--session", "S-900", "--agent", "test", "--no-sync"
        )
        self.assertEqual(first.returncode, 0, first.stderr)
        task = self.task("T-102")
        self.assertEqual(task["status"], "EN_PROGRESO")
        self.assertEqual(task["assignedSessionId"], "S-900")
        second = self.run_continuity(
            "claim", "T-102", "--session", "S-901", "--agent", "test", "--no-sync"
        )
        self.assertEqual(second.returncode, 2, second.stderr)
        self.assertIn("CONFLICTO", second.stderr)

    # H. IDs de sesión únicos bajo concurrencia ----------------------------
    def test_h_new_session_ids_are_unique(self) -> None:
        procs = [
            subprocess.Popen(
                [
                    sys.executable,
                    str(self.root / "tools" / "continuity.py"),
                    "new-session",
                    "--agent",
                    "test",
                    "--title",
                    f"sesión {index}",
                ],
                cwd=str(self.root),
                env=self.env,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
            )
            for index in (1, 2)
        ]
        ids = []
        for proc in procs:
            out, err = proc.communicate(timeout=30)
            self.assertEqual(proc.returncode, 0, err)
            ids.append(out.splitlines()[0].strip())
        self.assertEqual(len(set(ids)), 2, ids)
        for session_id in ids:
            self.assertTrue((self.root / "docs" / "sessions" / f"{session_id}.md").exists())


    # I. Reemplazo seguro de documentos compartidos ------------------------
    def test_i_safe_replace_requires_expected_count(self) -> None:
        path = self.root / "docs" / "EDIT.md"
        path.write_text("A\nB\nA\n", encoding="utf-8")
        ok = self.run_continuity(
            "replace", "docs/EDIT.md", "--old", "A", "--new", "X", "--count", "2"
        )
        self.assertEqual(ok.returncode, 0, ok.stderr)
        self.assertEqual(path.read_text(encoding="utf-8"), "X\nB\nX\n")
        before = path.read_text(encoding="utf-8")
        conflict = self.run_continuity(
            "replace", "docs/EDIT.md", "--old", "X", "--new", "Y", "--count", "1"
        )
        self.assertEqual(conflict.returncode, 2, conflict.stderr)
        self.assertEqual(path.read_text(encoding="utf-8"), before)


    # J. Dependencias entre tareas de actualización ------------------------
    def test_j_claim_resolves_update_task_dependencies(self) -> None:
        tracker = self.tracker()
        upd = next(u for u in tracker["updates"] if u["id"] == "UPD-014")
        upd["status"] = "EN_PROGRESO"
        first = next(t for t in upd["tasks"] if t["id"] == "UPD-014-T01")
        second = next(t for t in upd["tasks"] if t["id"] == "UPD-014-T02")
        first["status"] = "COMPLETADO"
        first["tests"] = ["test"]
        first["evidence"] = ["test"]
        second["status"] = "LISTO"
        second["dependencies"] = ["UPD-014-T01"]
        second.pop("assignedSessionId", None)
        second.pop("assignedAt", None)
        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(tracker, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )

        # Con la dependencia completada, la tarea de actualización se reclama.
        ok = self.run_continuity(
            "claim", "UPD-014-T02", "--session", "S-900", "--agent", "test", "--no-sync"
        )
        self.assertEqual(ok.returncode, 0, ok.stderr)
        claimed_upd = next(u for u in self.tracker()["updates"] if u["id"] == "UPD-014")
        claimed = next(t for t in claimed_upd["tasks"] if t["id"] == "UPD-014-T02")
        self.assertEqual(claimed["assignedSessionId"], "S-900")

        # Si la dependencia vuelve a estar pendiente, el claim se rechaza.
        tracker = self.tracker()
        upd = next(u for u in tracker["updates"] if u["id"] == "UPD-014")
        first = next(t for t in upd["tasks"] if t["id"] == "UPD-014-T01")
        first["status"] = "PENDIENTE"
        second = next(t for t in upd["tasks"] if t["id"] == "UPD-014-T02")
        second["status"] = "LISTO"
        second.pop("assignedSessionId", None)
        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(tracker, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        blocked = self.run_continuity(
            "claim", "UPD-014-T02", "--session", "S-901", "--agent", "test", "--no-sync"
        )
        self.assertEqual(blocked.returncode, 1, blocked.stderr)
        self.assertIn("dependencias sin completar", blocked.stderr)

    # K. La sesión nueva aparece como activa -------------------------------
    def test_k_new_session_is_registered_as_active(self) -> None:
        created = self.run_continuity(
            "new-session", "--agent", "test", "--title", "sesión activa"
        )
        self.assertEqual(created.returncode, 0, created.stderr)
        session_id = created.stdout.splitlines()[0].strip()
        session = next(s for s in self.tracker()["sessions"] if s["id"] == session_id)
        self.assertEqual(session["outcome"], "EN_PROGRESO")
        self.assertEqual(session["document"], f"docs/sessions/{session_id}.md")
        self.assertEqual(self.run_tool("sync-dashboard.py", "--quiet").returncode, 0)
        status = (self.root / "docs" / "STATUS.md").read_text(encoding="utf-8")
        self.assertIn(session_id, status)
        self.assertIn("## Sesiones activas", status)
        status_section = status.split("## Sesiones activas", 1)[1].split("##", 1)[0]
        self.assertIn(session_id, status_section)

    # L. closeSession cierra la sesión abierta -----------------------------
    def test_l_close_session_marks_outcome(self) -> None:
        created = self.run_continuity(
            "new-session", "--agent", "test", "--title", "sesión a cerrar"
        )
        self.assertEqual(created.returncode, 0, created.stderr)
        session_id = created.stdout.splitlines()[0].strip()
        plan = self.write_plan(
            "close.json",
            {
                "sessionId": session_id,
                "closeSession": True,
                "operations": [{"op": "meta.update", "set": {}}],
            },
        )
        closed = self.run_continuity("apply", plan, "--no-sync")
        self.assertEqual(closed.returncode, 0, closed.stderr)
        tracker = self.tracker()
        session = next(s for s in tracker["sessions"] if s["id"] == session_id)
        self.assertEqual(session["outcome"], "COMPLETADO")
        self.assertEqual(tracker["meta"]["lastSessionId"], session_id)

    # L2. Estado operativo unico entre status y STATUS.md -----------------
    def test_l2_status_and_status_md_share_next_action(self) -> None:
        result = self.run_continuity("status", "--json")
        self.assertEqual(result.returncode, 0, result.stderr)
        data = json.loads(result.stdout)
        accion = data["nextAction"]
        self.assertIn(accion["tipo"], {"tarea", "auditoria", "aprobacion", "bloqueo", "ninguna"})
        status = (self.root / "docs" / "STATUS.md").read_text(encoding="utf-8")
        self.assertIn("| Próxima acción |", status)
        if accion.get("id"):
            self.assertIn(accion["id"], status)

    # L3. Un resultado de sesion desconocido falla la validacion ----------
    def test_l3_invalid_session_outcome_is_rejected(self) -> None:
        tracker = self.tracker()
        tracker["sessions"][-1]["outcome"] = "Completado"
        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(tracker, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        result = self.run_tool("sync-dashboard.py", "--check")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("resultado inválido", result.stderr)

    # L4. Proxima accion: tarea ejecutable, propuesta o ninguna -----------
    def test_l4_next_action_priority(self) -> None:
        sys.path.insert(0, str(PROJECT / "tools"))
        import continuity_model as cm

        vacio = {"meta": {}, "tasks": [], "updates": [], "decisions": []}
        self.assertEqual(cm.siguiente_accion(vacio)["tipo"], "ninguna")

        propuesta = {
            "meta": {},
            "tasks": [],
            "updates": [
                {"id": "UPD-100", "name": "Propuesta", "status": "PENDIENTE_APROBACION", "tasks": []}
            ],
            "decisions": [],
        }
        accion = cm.siguiente_accion(propuesta)
        self.assertEqual(accion["tipo"], "aprobacion")
        self.assertEqual(accion["id"], "UPD-100")

        autorizada = {
            "meta": {},
            "tasks": [],
            "updates": [
                {
                    "id": "UPD-101",
                    "name": "Aprobada",
                    "status": "APROBADA",
                    "tasks": [
                        {
                            "id": "UPD-101-T01",
                            "title": "Tarea",
                            "status": "PENDIENTE",
                            "category": "implementation",
                            "dependencies": [],
                            "decisionIds": [],
                        }
                    ],
                }
            ],
            "decisions": [],
        }
        accion = cm.siguiente_accion(autorizada)
        self.assertEqual(accion["tipo"], "tarea")
        self.assertEqual(accion["id"], "UPD-101-T01")


    # M. Catálogo de revisión ----------------------------------------------
    def test_m_catalog_update_links_existing_entries(self) -> None:
        plan = self.write_plan(
            "catalog.json",
            {
                "sessionId": "S-900",
                "operations": [
                    {
                        "op": "catalog.update",
                        "updateId": "UPD-002",
                        "systems": ["SYS-CONTINUIDAD"],
                        "features": ["F-CONTINUIDAD"],
                    }
                ],
            },
        )
        result = self.run_continuity("apply", plan, "--no-sync")
        self.assertEqual(result.returncode, 0, result.stderr)
        catalog = self.tracker()["reviewCatalog"]
        system = next(s for s in catalog["systems"] if s["id"] == "SYS-CONTINUIDAD")
        feature = next(f for f in catalog["features"] if f["id"] == "F-CONTINUIDAD")
        self.assertIn("UPD-002", system["updateIds"])
        self.assertIn("UPD-002", feature["updateIds"])
        # Un identificador inexistente no se inventa.
        bad = self.write_plan(
            "catalog-bad.json",
            {
                "operations": [
                    {
                        "op": "catalog.update",
                        "updateId": "UPD-002",
                        "systems": ["SYS-NO-EXISTE"],
                    }
                ]
            },
        )
        failed = self.run_continuity("apply", bad, "--no-sync")
        self.assertEqual(failed.returncode, 1, failed.stderr)


    # N. displayVersion duplicada ------------------------------------------
    def test_n_duplicate_display_version_is_rejected(self) -> None:
        tracker = self.tracker()
        tracker["updates"][1]["displayVersion"] = tracker["updates"][0]["displayVersion"]
        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(tracker, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        result = self.run_tool("sync-dashboard.py", "--quiet")
        self.assertNotEqual(result.returncode, 0, result.stdout)
        self.assertIn("displayVersion duplicada", result.stderr)

    # O. Nueva actualización con versión y grupos --------------------------
    def test_o_new_update_with_display_version_and_groups(self) -> None:
        (self.root / "docs" / "updates" / "UPD-900.md").write_text(
            "# UPD-900 — Prueba de versión\n", encoding="utf-8"
        )
        task = {
            "id": "UPD-900-T01",
            "updateId": "UPD-900",
            "title": "Tarea de prueba",
            "description": "Tarea de prueba para grupos.",
            "category": "implementation",
            "priority": "P2",
            "status": "PENDIENTE",
            "countsForProgress": True,
            "dependencies": [],
            "relatedTaskIds": [],
            "decisionIds": [],
            "files": [],
            "acceptanceCriteria": ["Criterio de prueba"],
            "tests": ["Prueba de prueba"],
            "technicalNotes": "",
            "executionLog": [],
            "evidence": [],
            "createdAt": "2026-11-08T15:00:00-06:00",
            "updatedAt": "2026-11-08T15:00:00-06:00",
        }
        value = {
            "id": "UPD-900",
            "displayVersion": "0.99",
            "objective": "Probar la plantilla dinámica.",
            "name": "Actualización de prueba",
            "status": "PROPUESTA",
            "changeType": "MEJORA",
            "priority": "P2",
            "createdAt": "2026-11-08T15:00:00-06:00",
            "updatedAt": "2026-11-08T15:00:00-06:00",
            "description": "Actualización de prueba.",
            "motivation": "Probar la validación de versiones y grupos.",
            "affectedSystems": [],
            "affectedFeatures": [],
            "relatedStages": [],
            "relatedTasks": [],
            "relatedUpdates": [],
            "dependencies": [],
            "document": "docs/updates/UPD-900.md",
            "approval": {
                "required": True,
                "status": "PENDIENTE",
                "approvedBy": None,
                "approvedAt": None,
                "basis": "Prueba.",
            },
            "acceptanceCriteria": ["Criterio de prueba"],
            "tasks": [task],
            "groups": [
                {
                    "id": "G1",
                    "name": "Grupo de prueba",
                    "objective": "Agrupar la tarea.",
                    "description": "Grupo de prueba.",
                    "status": "PENDIENTE",
                    "taskIds": ["UPD-900-T01"],
                    "dependencies": [],
                    "tests": ["Prueba de grupo"],
                }
            ],
            "observations": [],
            "implementationLog": [],
            "reviewExports": [],
        }
        plan = self.write_plan(
            "new-update.json",
            {
                "sessionId": "S-900",
                "operations": [{"op": "update.add", "value": value}],
            },
        )
        result = self.run_continuity("apply", plan, "--no-sync")
        self.assertEqual(result.returncode, 0, result.stderr)
        tracker = self.tracker()
        labels = {u["id"]: u.get("displayVersion") for u in tracker["updates"]}
        self.assertEqual(labels["UPD-001"], "0.2")
        self.assertEqual(labels["UPD-005"], "0.6")
        self.assertEqual(labels["UPD-900"], "0.99")
        self.assertEqual(self.run_tool("sync-dashboard.py", "--quiet").returncode, 0)

        # Un grupo no puede referenciar una tarea inexistente.
        tracker["updates"][-1]["groups"][0]["taskIds"] = ["UPD-900-T99"]
        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(tracker, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        bad = self.run_tool("sync-dashboard.py", "--quiet")
        self.assertNotEqual(bad.returncode, 0, bad.stdout)
        self.assertIn("referencia tarea inexistente", bad.stderr)


    # P. Indicadores derivados y --check verificable (UPD-011) -------------
    def _ruta_html(self) -> Path:
        return self.root / "docs" / "dashboard" / "index.html"

    def _derivados_html(self) -> dict:
        html = self._ruta_html().read_text(encoding="utf-8")
        match = re.search(
            r'<!-- DERIVED_DATA_START -->\s*'
            r'<script id="derived-data" type="application/json">\s*(.*?)\s*</script>\s*'
            r'<!-- DERIVED_DATA_END -->',
            html,
            re.S,
        )
        self.assertIsNotNone(match, "Falta el bloque derived-data en index.html")
        return json.loads(match.group(1).replace("<\\/", "</"))

    def _reescribir_tracker_embebido(self, tracker: dict) -> None:
        """Sincroniza solo tracker-data para aislar el fallo de derived-data."""
        html = self._ruta_html().read_text(encoding="utf-8")
        raw = json.dumps(tracker, ensure_ascii=False, indent=2).replace("</", "<\\/")
        bloque = (
            "<!-- TRACKER_DATA_START -->\n"
            '<script id="tracker-data" type="application/json">\n'
            + raw + "\n</script>\n<!-- TRACKER_DATA_END -->"
        )
        nuevo = re.sub(
            r"<!-- TRACKER_DATA_START -->.*?<!-- TRACKER_DATA_END -->",
            lambda _: bloque,
            html,
            count=1,
            flags=re.S,
        )
        self._ruta_html().write_text(nuevo, encoding="utf-8")

    def test_p_derived_matches_tracker(self) -> None:
        """Los derivados son un cálculo determinista del tracker canónico."""
        tracker = self.tracker()
        derivados = self._derivados_html()
        self.assertEqual(derivados["derivadoDe"], tracker["meta"]["lastUpdated"])
        self.assertEqual(derivados["origen"], "tools/sync-dashboard.py:vista_derivada")

        impl = [t for t in tracker["tasks"]
                if t.get("category") == "implementation" and t.get("countsForProgress") is True]
        hechas = [t for t in impl if t.get("status") == "COMPLETADO"]
        self.assertEqual(derivados["progresoBase"]["hechas"], len(hechas))
        self.assertEqual(derivados["progresoBase"]["total"], len(impl))

        conteos: dict[str, int] = {}
        for task in tracker["tasks"]:
            estado = task.get("status", "?")
            conteos[estado] = conteos.get(estado, 0) + 1
        self.assertEqual(derivados["conteosPorEstado"], conteos)
        self.assertEqual(set(derivados["mapaVersiones"]), {u["id"] for u in tracker["updates"]})

        self.assertIn("sesionesAbiertas", derivados)
        self.assertIsInstance(derivados["sesionesAbiertas"], list)

        actual = derivados["actualizacionActual"]
        estado_actual = next((u.get("status") for u in tracker["updates"] if u["id"] == actual), None)
        self.assertNotIn(estado_actual, {"PROPUESTA", "EN_REVISION", "PENDIENTE_APROBACION"},
                         "una propuesta sin aprobar no puede ser la Actualización actual")
        self.assertEqual(self.run_tool("sync-dashboard.py", "--check", "--quiet").returncode, 0)

    def test_q_check_fails_on_manipulated_derived(self) -> None:
        """Manipular derived-data a mano hace fallar --check con exit 1."""
        ruta = self._ruta_html()
        html = ruta.read_text(encoding="utf-8")
        derivados = self._derivados_html()
        derivados["progresoBase"]["hechas"] = 999
        raw = json.dumps(derivados, ensure_ascii=False, indent=2, sort_keys=True).replace("</", "<\\/")
        bloque = (
            "<!-- DERIVED_DATA_START -->\n"
            '<script id="derived-data" type="application/json">\n'
            + raw + "\n</script>\n<!-- DERIVED_DATA_END -->"
        )
        ruta.write_text(
            re.sub(r"<!-- DERIVED_DATA_START -->.*?<!-- DERIVED_DATA_END -->",
                   lambda _: bloque, html, count=1, flags=re.S),
            encoding="utf-8",
        )
        resultado = self.run_tool("sync-dashboard.py", "--check")
        self.assertNotEqual(resultado.returncode, 0)
        self.assertIn("derived-data", resultado.stderr)

    def test_r_check_fails_on_stale_derived(self) -> None:
        """Mutar tracker sin resincronizar los derivados hace fallar --check."""
        html_original = self._ruta_html().read_text(encoding="utf-8")
        base = self.tracker()

        def estado_actualizacion(t: dict) -> None:
            # Usa una actualizacion historica completada, no la que este activa.
            upd = next(u for u in t["updates"] if u["id"] == "UPD-001")
            actual = upd["status"]
            upd["status"] = "APROBADA" if actual == "COMPLETADA" else "COMPLETADA"
            # El cambio de estado no debe introducir un fallo de aprobacion ajeno.
            upd["approval"].update(
                explicit=True, evidence="Prueba de derivados.", legacy=False
            )

        def actual_explicita(t: dict) -> None:
            t["meta"]["currentUpdateId"] = "UPD-010"

        def version_display(t: dict) -> None:
            upd = next(u for u in t["updates"] if u["id"] == "UPD-001")
            upd["displayVersion"] = "0.99"

        mutaciones = [
            ("estado de actualización", estado_actualizacion),
            ("currentUpdateId", actual_explicita),
            ("displayVersion", version_display),
        ]
        for nombre, mutar in mutaciones:
            with self.subTest(mutacion=nombre):
                tracker = json.loads(json.dumps(base))
                mutar(tracker)
                (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
                    json.dumps(tracker, ensure_ascii=False, indent=2), encoding="utf-8"
                )
                self._ruta_html().write_text(html_original, encoding="utf-8")
                self._reescribir_tracker_embebido(tracker)
                resultado = self.run_tool("sync-dashboard.py", "--check")
                self.assertNotEqual(resultado.returncode, 0, nombre)
                self.assertIn("derived-data", resultado.stderr, nombre)


    # V. Aprobacion explicita y legado --------------------------------------
    def test_v_approval_requires_explicit_evidence_or_legacy(self) -> None:
        """Una aprobacion nueva exige explicit+evidence; el legado no se falsea."""
        razon = lambda texto: texto.lower()
        original = self.tracker()

        def comprobar(mutar, esperado: str) -> None:
            tracker = json.loads(json.dumps(original))
            mutar(tracker)
            (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
                json.dumps(tracker, ensure_ascii=False, indent=2), encoding="utf-8"
            )
            result = self.run_tool("sync-dashboard.py", "--check")
            self.assertNotEqual(result.returncode, 0, result.stdout)
            self.assertIn(razon(esperado), razon(result.stderr))

        def sin_explicit(t: dict) -> None:
            next(u for u in t["updates"] if u["id"] == "UPD-014")["approval"]["explicit"] = False

        def sin_evidence(t: dict) -> None:
            next(u for u in t["updates"] if u["id"] == "UPD-014")["approval"]["evidence"] = ""

        def legado_aprobado(t: dict) -> None:
            upd = next(u for u in t["updates"] if u["id"] == "UPD-012")
            upd["status"] = "APROBADA"

        comprobar(sin_explicit, "sin approval.explicit=true")
        comprobar(sin_evidence, "sin approval.evidence")
        comprobar(legado_aprobado, "legadas ya COMPLETADAS")

        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(original, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        # El legado valido sigue pasando y conserva su estado.
        self.assertEqual(
            self.run_tool("sync-dashboard.py", "--check", "--quiet").returncode,
            0,
        )

    # W. Gate de claim, refinamientos y data.json --------------------------
    def test_w_claim_requires_explicit_approval(self) -> None:
        original = self.tracker()
        tracker = json.loads(json.dumps(original))
        upd = next(u for u in tracker["updates"] if u["id"] == "UPD-014")
        upd["status"] = "EN_PROGRESO"
        upd["approval"]["explicit"] = False
        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(tracker, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        blocked = self.run_continuity(
            "claim", "UPD-014-T08", "--session", "S-900", "--agent", "test", "--no-sync"
        )
        self.assertNotEqual(blocked.returncode, 0, blocked.stdout)
        self.assertIn("aprobacion final explicita", blocked.stderr)

        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(original, ensure_ascii=False, indent=2), encoding="utf-8"
        )

    def test_x_refinements_and_data_json_validation(self) -> None:
        original = self.tracker()
        tracker = json.loads(json.dumps(original))
        upd = next(u for u in tracker["updates"] if u["id"] == "UPD-014")
        upd["refinements"][0]["quote"] = ""
        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(tracker, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        missing_quote = self.run_tool("sync-dashboard.py", "--check")
        self.assertNotEqual(missing_quote.returncode, 0, missing_quote.stdout)
        self.assertIn("sin quote", missing_quote.stderr)

        tracker = json.loads(json.dumps(original))
        upd = next(u for u in tracker["updates"] if u["id"] == "UPD-014")
        upd["refinements"][0]["status"] = "PENDIENTE"
        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(tracker, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        pending = self.run_tool("sync-dashboard.py", "--check")
        self.assertNotEqual(pending.returncode, 0, pending.stdout)
        self.assertIn("refinamiento PENDIENTE", pending.stderr)

        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(original, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        self.assertEqual(self.run_tool("sync-dashboard.py", "--quiet").returncode, 0)
        data_path = self.root / "docs" / "dashboard" / "data.json"
        self.assertTrue(data_path.exists())
        data = json.loads(data_path.read_text(encoding="utf-8"))
        self.assertEqual(data["tracker"]["meta"]["lastUpdated"], data["derivada"]["derivadoDe"])
        data["derivada"]["progresoBase"] = {"hechas": 0, "total": 1, "porcentaje": 0}
        data_path.write_text(json.dumps(data), encoding="utf-8")
        stale = self.run_tool("sync-dashboard.py", "--check")
        self.assertNotEqual(stale.returncode, 0, stale.stdout)
        self.assertIn("data.json", stale.stderr)

    def test_y_doctor_reports_missing_context(self) -> None:
        original = self.tracker()
        tracker = json.loads(json.dumps(original))
        upd = next(u for u in tracker["updates"] if u["id"] == "UPD-014")
        task = next(t for t in upd["tasks"] if t["id"] == "UPD-014-T01")
        task["contextFiles"] = []
        task["contextDocs"] = []
        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(tracker, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        result = self.run_continuity("doctor")
        self.assertIn("sin contexto declarado", result.stdout + result.stderr)
        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(original, ensure_ascii=False, indent=2), encoding="utf-8"
        )

    # U. STATUS.md separa plan base y actualizaciones ----------------------
    def test_u_status_separates_base_and_update_counts(self) -> None:
        self.assertEqual(self.run_tool("sync-dashboard.py", "--quiet").returncode, 0)
        status = (self.root / "docs" / "STATUS.md").read_text(encoding="utf-8")
        self.assertIn("| Tareas base completadas |", status)
        self.assertIn("| Tareas de actualización completadas |", status)
        self.assertIn("| Tareas de actualización pendientes |", status)
        approvals = [line for line in status.splitlines() if "Actualizaciones pendientes de aprobación" in line]
        self.assertTrue(approvals)
        # El test exigía UPD-007 pendiente; hoy ese estado no es universal.
        # El propósito: la fila existe y muestra un recuento numérico válido.
        self.assertRegex(approvals[0], r"\|\s*Actualizaciones pendientes de aprobación\s*\|\s*\d+")

    # S. Doctor resume el harness y reutiliza el modelo de estado ----------
    def test_s_doctor_reports_health(self) -> None:
        result = self.run_continuity("doctor", "--json")
        self.assertEqual(result.returncode, 0, result.stderr)
        data = json.loads(result.stdout)
        self.assertIn(data["estado"], {"OK", "AVISOS"})
        self.assertIn("tracker", data)
        self.assertIn("sesionesAbiertas", data)
        self.assertIn("siguienteAccion", data)
        # El modelo se reutiliza: doctor lista exactamente las sesiones con
        # outcome EN_PROGRESO e informa `sinTarea` en cada una. No se fija un
        # ID concreto para que el test no dependa del estado vivo del tracker.
        # La normalización es la canónica del modelo (acepta «En progreso»,
        # «en_progreso»…), no una comparación literal: la invariante es que
        # doctor y el modelo coinciden para cualquier grafía válida.
        sys.path.insert(0, str(PROJECT / "tools"))
        import continuity_model as cm
        tracker = self.tracker()
        abiertas = {
            s["id"]
            for s in tracker["sessions"]
            if cm.normalizar_outcome(s.get("outcome")) == cm.SESSION_EN_PROGRESO
        }
        self.assertEqual({s["id"] for s in data["sesionesAbiertas"]}, abiertas)
        self.assertEqual(
            {s["id"] for s in data["sesionesAbiertas"]},
            {s["id"] for s in cm.sesiones_abiertas(tracker)},
        )
        for sesion in data["sesionesAbiertas"]:
            self.assertIsInstance(sesion["sinTarea"], bool)
        text = self.run_continuity("doctor")
        self.assertEqual(text.returncode, 0, text.stderr)
        self.assertIn("Harness:", text.stdout)
        self.assertIn("Proxima accion:", text.stdout)
        # S-154: doctor informa del arbol git. El sandbox no tiene .git,
        # asi que la senal debe degradarse a N/D sin romper el diagnostico.
        self.assertIn("gitArbol", data)
        self.assertEqual(data["gitArbol"]["estado"], "ND")
        self.assertIn("Arbol git:", text.stdout)

    # S2. Doctor ve el arbol git: LIMPIO tras commit, SUCIO con cambios ------
    def test_s2_doctor_reports_git_tree_state(self) -> None:
        git = ["git", "-C", str(self.root)]
        subprocess.run(git + ["init", "-q"], check=True, capture_output=True)
        subprocess.run(
            git + ["-c", "user.email=gi@test", "-c", "user.name=GI", "add", "-A"],
            check=True, capture_output=True,
        )
        subprocess.run(
            git + ["-c", "user.email=gi@test", "-c", "user.name=GI",
                   "commit", "-q", "-m", "sandbox"],
            check=True, capture_output=True,
        )
        clean = self.run_continuity("doctor", "--json")
        self.assertEqual(clean.returncode, 0, clean.stderr)
        data = json.loads(clean.stdout)
        self.assertEqual(data["gitArbol"]["estado"], "LIMPIO")
        self.assertEqual(data["gitArbol"]["archivos"], 0)
        # El aviso solo aparece con el arbol sucio.
        self.assertNotIn("Arbol git", "\n".join(data["avisos"]))
        dirty_marker = self.root / "docs" / "sessions" / "S-900.md"
        dirty_marker.write_text("# S-900 (sandbox)\n", encoding="utf-8")
        dirty = self.run_continuity("doctor", "--json")
        self.assertEqual(dirty.returncode, 0, dirty.stderr)
        data = json.loads(dirty.stdout)
        self.assertEqual(data["estado"], "AVISOS")
        self.assertEqual(data["gitArbol"]["estado"], "SUCIO")
        self.assertTrue(
            any(p.endswith("S-900.md") for p in data["gitArbol"]["muestra"]),
            data["gitArbol"]["muestra"],
        )
        self.assertTrue(
            any("Arbol git" in aviso for aviso in data["avisos"]),
            data["avisos"],
        )
        text = self.run_continuity("doctor")
        self.assertIn("Arbol git: SUCIO (", text.stdout)

    # T. Doctor falla si los derivados no coinciden ------------------------
    def test_t_doctor_fails_on_stale_derived(self) -> None:
        tracker = self.tracker()
        tracker["meta"]["lastUpdated"] = "2000-01-01T00:00:00Z"
        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(tracker, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        result = self.run_continuity("doctor", "--json")
        self.assertEqual(result.returncode, 1)
        data = json.loads(result.stdout)
        self.assertEqual(data["estado"], "ERRORES")
        self.assertEqual(data["derivados"], "ERROR")

    # AUD. Auditoría: ciclos, hallazgos, resolución y cierre ----------------
    def test_audit_lifecycle_and_close_gate(self) -> None:
        tracker = self.tracker()
        for task in tracker.get("tasks", []) + [
            task for update in tracker.get("updates", []) for task in update.get("tasks", [])
        ]:
            if task.get("status") == "EN_PROGRESO":
                task["status"] = "PENDIENTE"
                task.pop("assignedSessionId", None)
                task.pop("assignedAt", None)
        (self.root / "docs" / "IMPLEMENTATION_TRACKER.json").write_text(
            json.dumps(tracker, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        session_id, audit_id = self.create_test_audit()
        status_result = self.run_continuity("status", "--json")
        self.assertEqual(status_result.returncode, 0, status_result.stderr)
        status_data = json.loads(status_result.stdout)
        self.assertEqual(status_data["nextAction"]["tipo"], "auditoria")
        self.assertEqual(status_data["audits"]["activas"][0]["id"], audit_id)
        self.assertEqual(self.run_tool("sync-dashboard.py", "--quiet").returncode, 0)
        doctor_result = self.run_continuity("doctor", "--json")
        self.assertEqual(doctor_result.returncode, 0, doctor_result.stderr)
        doctor_data = json.loads(doctor_result.stdout)
        self.assertEqual(doctor_data["auditorias"]["activas"][0]["id"], audit_id)
        derived = (self.root / "docs" / "dashboard" / "index.html").read_text(encoding="utf-8")
        self.assertIn('"auditorias"', derived)
        status_md = (self.root / "docs" / "STATUS.md").read_text(encoding="utf-8")
        self.assertIn("## Auditorías activas", status_md)
        self.assertIn(audit_id, status_md)
        now = "2026-11-24T12:30:00-06:00"
        finding = {
            "id": "F-001",
            "title": "Hallazgo de prueba",
            "description": "Un problema pequeño dentro del alcance.",
            "status": "DETECTADO",
            "detectedInSessionId": session_id,
            "evidence": ["tools/test.py:10 reproduce el caso"],
            "createdAt": now,
            "updatedAt": now,
        }
        plan = self.write_plan(
            "audit-finding.json",
            {"sessionId": session_id, "operations": [{"op": "audit.finding.add", "auditId": audit_id, "value": finding}]},
        )
        self.assertEqual(self.run_continuity("apply", plan, "--no-sync").returncode, 0)

        tracker = self.tracker()
        audit = next(a for a in tracker["audits"] if a["id"] == audit_id)
        item = audit["findings"][0]
        close_plan = self.write_plan(
            "audit-close-open.json",
            {"operations": [{"op": "audit.update", "id": audit_id, "expectUpdatedAt": audit["updatedAt"], "set": {"status": "COMPLETADA"}}]},
        )
        blocked = self.run_continuity("apply", close_plan, "--no-sync")
        self.assertEqual(blocked.returncode, 1)
        self.assertIn("hallazgos sin resolver", blocked.stderr)
        close_check = self.run_continuity("audit-check-close", audit_id)
        self.assertEqual(close_check.returncode, 1)
        self.assertIn("cierre no listo", close_check.stdout)
        self.assertIn("F-001", close_check.stdout)

        analyzing = self.write_plan(
            "audit-analyze.json",
            {"operations": [{"op": "audit.finding.update", "auditId": audit_id, "id": item["id"], "expectUpdatedAt": item["updatedAt"], "set": {"status": "EN_ANALISIS"}}]},
        )
        result = self.run_continuity("apply", analyzing, "--no-sync")
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        tracker = self.tracker()
        audit = next(a for a in tracker["audits"] if a["id"] == audit_id)
        item = audit["findings"][0]
        resolved = self.write_plan(
            "audit-resolve.json",
            {
                "sessionId": session_id,
                "operations": [{
                    "op": "audit.finding.update",
                    "auditId": audit_id,
                    "id": item["id"],
                    "expectUpdatedAt": item["updatedAt"],
                    "set": {"status": "RESUELTO", "resolvedInSessionId": session_id},
                    "append": {"evidence": ["Corrección aplicada y reproducida en el mismo ciclo"]},
                }],
            },
        )
        result = self.run_continuity("apply", resolved, "--no-sync")
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        tracker = self.tracker()
        audit = next(a for a in tracker["audits"] if a["id"] == audit_id)
        close = self.write_plan(
            "audit-close.json",
            {"operations": [{"op": "audit.update", "id": audit_id, "expectUpdatedAt": audit["updatedAt"], "set": {"status": "COMPLETADA"}}]},
        )
        result = self.run_continuity("apply", close, "--no-sync")
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        audit = next(a for a in self.tracker()["audits"] if a["id"] == audit_id)
        self.assertEqual(audit["status"], "COMPLETADA")
        self.assertEqual(audit["cycles"][0]["sessionId"], session_id)
        self.assertEqual(audit["findings"][0]["status"], "RESUELTO")
        close_check = self.run_continuity("audit-check-close", audit_id)
        self.assertEqual(close_check.returncode, 0, close_check.stderr + close_check.stdout)
        self.assertIn("ya está cerrada", close_check.stdout)

    def test_audit_rejects_invalid_finding_transition(self) -> None:
        session_id, audit_id = self.create_test_audit()
        now = "2026-11-24T12:30:00-06:00"
        finding = {
            "id": "F-001", "title": "Hallazgo", "description": "Caso",
            "status": "DETECTADO", "detectedInSessionId": session_id,
            "evidence": ["evidencia"], "createdAt": now, "updatedAt": now,
        }
        add = self.write_plan(
            "audit-finding.json",
            {"operations": [{"op": "audit.finding.add", "auditId": audit_id, "value": finding}]},
        )
        self.assertEqual(self.run_continuity("apply", add, "--no-sync").returncode, 0)
        before = self.tracker()
        item = before["audits"][0]["findings"][0]
        bad = self.write_plan(
            "audit-bad-transition.json",
            {"operations": [{
                "op": "audit.finding.update", "auditId": audit_id,
                "id": item["id"], "expectUpdatedAt": item["updatedAt"],
                "set": {"status": "RESUELTO", "resolvedInSessionId": session_id},
            }]},
        )
        result = self.run_continuity("apply", bad, "--no-sync")
        self.assertEqual(result.returncode, 1)
        self.assertIn("Transición de hallazgo inválida", result.stderr)
        self.assertEqual(self.tracker(), before)

    def test_audit_updates_detect_stale_expectation(self) -> None:
        _, audit_id = self.create_test_audit()
        audit = next(a for a in self.tracker()["audits"] if a["id"] == audit_id)
        plan = self.write_plan(
            "audit-stale.json",
            {"operations": [{
                "op": "audit.update", "id": audit_id,
                "expectUpdatedAt": "2000-01-01T00:00:00Z",
                "set": {"name": "No debe aplicarse"},
            }]},
        )
        result = self.run_continuity("apply", plan, "--no-sync")
        self.assertEqual(result.returncode, 2)
        self.assertIn("cambió desde la lectura", result.stderr)
        current = next(a for a in self.tracker()["audits"] if a["id"] == audit_id)
        self.assertEqual(current["name"], audit["name"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
