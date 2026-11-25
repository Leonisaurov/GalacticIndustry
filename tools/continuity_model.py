#!/usr/bin/env python3
"""Modelo unico del estado operativo del harness de GalacticIndustry.

`tools/continuity.py`, `tools/sync-dashboard.py` y, a traves de los indicadores
derivados, el panel consumen estas funciones. Ninguna otra capa debe recalcular
la proxima accion ni normalizar por su cuenta el resultado de una sesion.

El tracker sigue siendo la unica fuente de verdad: este modulo no guarda estado.
"""
from __future__ import annotations

SESSION_EN_PROGRESO = "EN_PROGRESO"
SESSION_COMPLETADO = "COMPLETADO"
SESSION_OUTCOMES = (SESSION_EN_PROGRESO, SESSION_COMPLETADO)

SESSION_OUTCOME_LABEL = {
    SESSION_EN_PROGRESO: "En progreso",
    SESSION_COMPLETADO: "Completado",
}

_AUTHORIZED_UPDATE_STATUS = {"APROBADA", "EN_PROGRESO"}
_PROPOSAL_UPDATE_STATUS = {"PROPUESTA", "EN_REVISION", "PENDIENTE_APROBACION"}
_BLOCKING_TASK_STATUS = {"BLOQUEADO", "REQUIERE_DECISION"}


def normalizar_outcome(value: object) -> str | None:
    """Devuelve el resultado canonico de sesion o None si no se reconoce.

    Acepta los valores historicos con mayusculas y minusculas (`Completado`,
    `En progreso`) para poder migrarlos sin perder informacion.
    """
    text = str(value or "").strip().upper()
    if "COMPLET" in text:
        return SESSION_COMPLETADO
    if "PROGRES" in text:
        return SESSION_EN_PROGRESO
    return None


def etiqueta_outcome(value: object) -> str:
    """Etiqueta legible de un resultado de sesion, con respaldo al valor crudo."""
    canonico = normalizar_outcome(value)
    if canonico is None:
        return str(value or "—")
    return SESSION_OUTCOME_LABEL[canonico]


def sesiones_abiertas(tracker: dict) -> list[dict]:
    """Sesiones con outcome EN_PROGRESO y si tienen una tarea activa.

    Es determinista: no usa relojes ni antigüedad. `sinTarea` indica que ninguna
    tarea EN_PROGRESO esta asignada a esa sesion.
    """
    owners = set()
    for task in tracker.get("tasks", []):
        if task.get("status") == "EN_PROGRESO" and task.get("assignedSessionId"):
            owners.add(task["assignedSessionId"])
    for update in tracker.get("updates", []):
        for task in update.get("tasks", []):
            if task.get("status") == "EN_PROGRESO" and task.get("assignedSessionId"):
                owners.add(task["assignedSessionId"])
    abiertas = []
    for session in tracker.get("sessions", []):
        if normalizar_outcome(session.get("outcome")) != SESSION_EN_PROGRESO:
            continue
        sid = session.get("id")
        abiertas.append({
            "id": sid,
            "titulo": session.get("title") or "",
            "agente": session.get("agent") or "",
            "fecha": session.get("date") or "",
            "documento": session.get("document") or "",
            "sinTarea": sid not in owners,
        })
    return abiertas


def _task_index(tracker: dict) -> dict[str, dict]:
    by_id: dict[str, dict] = {}
    for task in tracker.get("tasks", []):
        if task.get("id"):
            by_id[task["id"]] = task
    for update in tracker.get("updates", []):
        for task in update.get("tasks", []):
            if task.get("id"):
                by_id[task["id"]] = task
    return by_id


def _dependencies_done(task: dict, by_id: dict[str, dict]) -> bool:
    return all(
        by_id.get(dep, {}).get("status") == "COMPLETADO"
        for dep in task.get("dependencies", [])
    )


def _is_runnable(task: dict, by_id: dict[str, dict]) -> bool:
    return task.get("status") in {"PENDIENTE", "LISTO"} and _dependencies_done(task, by_id)


def _decision_blocked(task: dict, tracker: dict) -> list[str]:
    """Decisiones referenciadas por la tarea que siguen PENDIENTE."""
    pending = {
        decision.get("id")
        for decision in tracker.get("decisions", [])
        if decision.get("status") == "PENDIENTE"
    }
    return [did for did in task.get("decisionIds", []) if did in pending]


def _task_action(task: dict, origen: str, tracker: dict, motivo: str = "") -> dict:
    decision_ids = _decision_blocked(task, tracker)
    detail = motivo
    if decision_ids:
        detail = (detail + " " if detail else "") + (
            "Requiere decision: " + ", ".join(decision_ids) + "."
        )
    return {
        "tipo": "tarea",
        "id": task.get("id"),
        "titulo": task.get("title") or "",
        "origen": origen,
        "estado": task.get("status") or "",
        "sessions": [task["assignedSessionId"]] if task.get("assignedSessionId") else [],
        "detalle": detail.strip(),
    }


def _update_action(update: dict, motivo: str) -> dict:
    return {
        "tipo": "aprobacion",
        "id": update.get("id"),
        "titulo": update.get("name") or "",
        "origen": update.get("id") or "",
        "estado": update.get("status") or "",
        "sessions": [],
        "detalle": motivo,
    }


def resumen_auditorias(tracker: dict) -> dict:
    """Resume auditorías abiertas y hallazgos sin duplicar estado canónico."""
    active = []
    pending_total = 0
    for audit in tracker.get("audits", []):
        findings = audit.get("findings", [])
        pending = sum(
            1 for finding in findings
            if finding.get("status") in {"DETECTADO", "EN_ANALISIS"}
        )
        pending_total += pending
        if audit.get("status") == "EN_PROGRESO":
            active.append({
                "id": audit.get("id"),
                "name": audit.get("name") or "",
                "objective": audit.get("objective") or "",
                "scope": audit.get("scope") or "",
                "status": audit.get("status"),
                "document": audit.get("document") or "",
                "cycles": len(audit.get("cycles", [])),
                "pendingFindings": pending,
                "totalFindings": len(findings),
            })
    return {
        "activas": active,
        "hallazgosPendientes": pending_total,
        "total": len(tracker.get("audits", [])),
    }


def siguiente_accion(tracker: dict) -> dict:
    """Estado operativo unico: que deberia ocurrir a continuacion.

    Prioridad:
    1. tarea EN_PROGRESO (recuperarla antes de empezar otra);
    2. auditoría autorizada en progreso, para continuar su siguiente ciclo;
    3. meta.nextTaskId si sigue ejecutable;
    4. tarea del plan base con dependencias completas;
    5. tarea ejecutable de una actualizacion aprobada o en progreso;
    6. actualizacion pendiente de aprobacion (la mas reciente registrada);
    7. tarea bloqueada o con decision pendiente;
    8. ninguna.
    """
    by_id = _task_index(tracker)
    base_tasks = tracker.get("tasks", [])
    updates = tracker.get("updates", [])

    for task in base_tasks:
        if task.get("status") == "EN_PROGRESO":
            return _task_action(task, "BASE", tracker, "Recuperala antes de empezar otra.")
    for update in updates:
        for task in update.get("tasks", []):
            if task.get("status") == "EN_PROGRESO":
                return _task_action(
                    task, update.get("id") or "", tracker,
                    "Recuperala antes de empezar otra.",
                )

    auditorias = resumen_auditorias(tracker)["activas"]
    if auditorias:
        audit = auditorias[-1]
        return {
            "tipo": "auditoria",
            "id": audit["id"],
            "titulo": audit["name"],
            "origen": audit["id"],
            "estado": audit["status"],
            "sessions": [],
            "detalle": (
                f"Continúa el siguiente ciclo en el alcance autorizado; "
                f"{audit['pendingFindings']} hallazgo(s) pendiente(s)."
            ),
        }

    next_id = tracker.get("meta", {}).get("nextTaskId")
    next_task = by_id.get(next_id) if next_id else None
    if next_task and _is_runnable(next_task, by_id):
        origen = next_task.get("updateId") or "BASE"
        return _task_action(next_task, origen, tracker, "Tarea registrada en meta.nextTaskId.")

    for task in base_tasks:
        if _is_runnable(task, by_id):
            return _task_action(task, "BASE", tracker, "Siguiente tarea del plan base.")

    for update in updates:
        if update.get("status") not in _AUTHORIZED_UPDATE_STATUS:
            continue
        for task in update.get("tasks", []):
            if task.get("category") == "implementation" and _is_runnable(task, by_id):
                return _task_action(
                    task, update.get("id") or "", tracker,
                    "Siguiente tarea ejecutable de la actualizacion.",
                )

    proposals = [u for u in updates if u.get("status") in _PROPOSAL_UPDATE_STATUS]
    if proposals:
        proposal = proposals[-1]
        return _update_action(
            proposal,
            "Requiere aprobacion explicita del usuario antes de implementar.",
        )

    for task in base_tasks:
        if task.get("status") in _BLOCKING_TASK_STATUS:
            return _task_action(task, "BASE", tracker, "Tarea bloqueada o pendiente de decision.")
    for update in updates:
        for task in update.get("tasks", []):
            if task.get("status") in _BLOCKING_TASK_STATUS:
                return _task_action(
                    task, update.get("id") or "", tracker,
                    "Tarea bloqueada o pendiente de decision.",
                )

    for update in updates:
        if update.get("status") == "EN_PROGRESO":
            impl = [
                task for task in update.get("tasks", [])
                if task.get("category") == "implementation"
                and task.get("countsForProgress") is True
            ]
            if impl and all(task.get("status") in {"COMPLETADO", "POSPUESTO"} for task in impl):
                return _update_action(
                    update,
                    "Actualización en progreso sin tareas de implementación pendientes; revisar cierre.",
                )

    return {
        "tipo": "ninguna",
        "id": None,
        "titulo": "",
        "origen": "",
        "estado": "",
        "sessions": [],
        "detalle": "No hay trabajo pendiente ni propuestas registradas.",
    }


def formatear_accion(accion: dict) -> str:
    """Texto de una linea para `continuity.py status` y `STATUS.md`."""
    kind = accion.get("tipo")
    if kind == "ninguna":
        return "Ninguna."
    ident = accion.get("id") or "—"
    title = accion.get("titulo") or ""
    base = f"{ident} — {title}" if title else str(ident)
    if kind == "aprobacion":
        return f"{base} ({accion.get('estado')}; {accion.get('detalle')})"
    if kind == "auditoria":
        return f"{base} (auditoría {accion.get('estado')}; {accion.get('detalle')})"
    if kind == "tarea":
        bits = [str(accion.get("estado") or "")]
        if accion.get("origen") and accion.get("origen") != "BASE":
            bits.append(str(accion["origen"]))
        if accion.get("detalle"):
            bits.append(str(accion["detalle"]))
        suffix = "; ".join(bit for bit in bits if bit)
        return f"{base} ({suffix})" if suffix else base
    return base
