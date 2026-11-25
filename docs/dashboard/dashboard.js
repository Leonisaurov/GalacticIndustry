(function () {
  "use strict";

  var STATUS = {
    PENDIENTE: { label: "Pendiente", cls: "s-PENDIENTE" },
    LISTO: { label: "Listo", cls: "s-LISTO" },
    EN_PROGRESO: { label: "En progreso", cls: "s-EN_PROGRESO" },
    COMPLETADO: { label: "Completado", cls: "s-COMPLETADO" },
    BLOQUEADO: { label: "Bloqueado", cls: "s-BLOQUEADO" },
    POSPUESTO: { label: "Pospuesto", cls: "s-POSPUESTO" },
    REQUIERE_DECISION: { label: "Requiere decisión", cls: "s-REQUIERE_DECISION" }
  };

  var STATUS_ORDER = ["COMPLETADO", "EN_PROGRESO", "LISTO", "PENDIENTE", "BLOQUEADO", "REQUIERE_DECISION", "POSPUESTO"];
  var STATUS_SLUG = {
    PENDIENTE: "pendiente",
    LISTO: "listo",
    EN_PROGRESO: "progreso",
    COMPLETADO: "completado",
    BLOQUEADO: "bloqueado",
    POSPUESTO: "pospuesto",
    REQUIERE_DECISION: "decision"
  };

  var PRIORITY_LABEL = { P0: "P0 · crítico", P1: "P1 · alto", P2: "P2 · medio", P3: "P3 · bajo" };
  var PRIORITY_ORDER = { P0: 0, P1: 1, P2: 2, P3: 3 };

  var DECISION_LABEL = {
    PENDIENTE: "Pendiente",
    APROBADA: "Aprobada",
    RECHAZADA: "Rechazada",
    APLAZADA: "Aplazada",
    TECNICA_RESUELTA: "Técnica resuelta"
  };
  var DECISION_CLASS = {
    PENDIENTE: "s-REQUIERE_DECISION",
    APROBADA: "s-COMPLETADO",
    RECHAZADA: "s-BLOQUEADO",
    APLAZADA: "s-POSPUESTO",
    TECNICA_RESUELTA: "s-LISTO"
  };
  var DECISION_ORDER = { PENDIENTE: 0, APLAZADA: 1, RECHAZADA: 2, TECNICA_RESUELTA: 3, APROBADA: 4 };

  var UPDATE_STATUS = {
    PROPUESTA: { label: "Propuesta", cls: "u-PROPUESTA" },
    EN_REVISION: { label: "En revisión", cls: "u-EN_REVISION" },
    PENDIENTE_APROBACION: { label: "Pendiente de aprobación", cls: "u-PENDIENTE_APROBACION" },
    APROBADA: { label: "Aprobada", cls: "u-APROBADA" },
    EN_PROGRESO: { label: "En progreso", cls: "u-EN_PROGRESO" },
    BLOQUEADA: { label: "Bloqueada", cls: "u-BLOQUEADA" },
    COMPLETADA: { label: "Completada", cls: "u-COMPLETADA" },
    RECHAZADA: { label: "Rechazada", cls: "u-RECHAZADA" },
    ARCHIVADA: { label: "Archivada", cls: "u-ARCHIVADA" }
  };

  var UPDATE_ORDER = {
    EN_PROGRESO: 0,
    PENDIENTE_APROBACION: 1,
    EN_REVISION: 2,
    PROPUESTA: 3,
    APROBADA: 4,
    BLOQUEADA: 5,
    COMPLETADA: 6,
    RECHAZADA: 7,
    ARCHIVADA: 8
  };

  var UPDATE_TYPE_LABEL = {
    CORRECCION: "Corrección",
    MEJORA: "Mejora",
    DISENO: "Cambio de diseño",
    CARACTERISTICA: "Nueva característica",
    REEQUILIBRIO: "Reequilibrio",
    REFACTORIZACION: "Refactorización",
    TECNICA: "Técnica",
    INFRAESTRUCTURA: "Infraestructura"
  };

  var MISSING = "No documentado en el tracker.";

  var DATA = null;
  try {
    DATA = parseEmbedded();
  } catch (e) {
    document.getElementById("project-description").textContent = "No se pudo leer el bloque JSON integrado: " + e.message;
    return;
  }

  // Indicadores calculados por tools/sync-dashboard.py:vista_derivada().
  // Si el HTML es antiguo o el bloque no es legible, DERIVED queda en null y
  // el panel conserva el cálculo local de respaldo (compatibilidad file://).
  var DERIVED = leerDerivados();

  var meta;
  var stages;
  var tasks;
  var decisions;
  var sessions;
  var issues;
  var audits;
  var updates;
  var updateStatusDefs;
  var updateById;
  var reviewCatalog;
  var systemById;
  var featureById;
  var taskById;
  var stageById;
  var decisionById;
  var statusDefs;

  var state = {
    search: "",
    status: "ALL",
    stage: "ALL",
    priority: "ALL",
    sort: "stage",
    groupByStage: true,
    historyAll: false,
    versionHistoryAll: false,
    versionId: null,
    versionMode: "compact",
    hideResolved: false,
    open: {},
    review: { stages: {}, tasks: {}, updateTasks: {}, features: {}, systems: {}, updates: {} },
    reviewQuery: ""
  };

  var VERSION_MODE_KEY = "gi-version-mode";

  var scrollAreas = [];
  var lastTaskSignature = null;

  function parseEmbedded() {
    return JSON.parse(document.getElementById("tracker-data").textContent);
  }

  function leerDerivados() {
    try {
      var el = document.getElementById("derived-data");
      if (!el || !el.textContent || !el.textContent.trim()) return null;
      var datos = JSON.parse(el.textContent);
      // Un bloque vacío {}, manipulado o de otra versión no es confiable.
      if (!datos || datos.origen !== "tools/sync-dashboard.py:vista_derivada" || !datos.derivadoDe) return null;
      return datos;
    } catch (e) {
      return null;
    }
  }

  function applyTrackerData(next) {
    DATA = next || {};
    meta = DATA.meta || {};
    stages = DATA.stages || [];
    tasks = DATA.tasks || [];
    decisions = DATA.decisions || [];
    sessions = DATA.sessions || [];
    issues = DATA.issues || [];
    audits = DATA.audits || [];
    updates = DATA.updates || [];
    updateStatusDefs = DATA.updateStatusDefinitions || {};
    reviewCatalog = DATA.reviewCatalog || {};
    statusDefs = DATA.statusDefinitions || {};
    taskById = {};
    stageById = {};
    decisionById = {};
    updateById = {};
    systemById = {};
    featureById = {};
    tasks.forEach(function (t) { taskById[t.id] = t; });
    stages.forEach(function (s) { stageById[s.id] = s; });
    decisions.forEach(function (d) { decisionById[d.id] = d; });
    updates.forEach(function (u) {
      updateById[u.id] = u;
      (u.tasks || []).forEach(function (t) { taskById[t.id] = t; });
    });
    (reviewCatalog.systems || []).forEach(function (s) { systemById[s.id] = s; });
    (reviewCatalog.features || []).forEach(function (f) { featureById[f.id] = f; });
    // El tracker sigue siendo la unica fuente de las etiquetas de estado.
    Object.keys(STATUS).forEach(function (k) {
      if (statusDefs[k] && statusDefs[k].label) STATUS[k].label = statusDefs[k].label;
    });
    Object.keys(UPDATE_STATUS).forEach(function (k) {
      if (updateStatusDefs[k] && updateStatusDefs[k].label) UPDATE_STATUS[k].label = updateStatusDefs[k].label;
    });
  }

  applyTrackerData(DATA);

  /* ---------------------------------------------------------------------
     Modelo de versiones de presentación
     --------------------------------------------------------------------- */

  function versionParts(value) {
    var parts = String(value || "").split(".");
    var major = parseInt(parts[0], 10);
    var minor = parseInt(parts[1], 10);
    return [isNaN(major) ? -1 : major, isNaN(minor) ? -1 : minor];
  }

  function versionCompare(a, b) {
    var pa = versionParts(a.displayVersion);
    var pb = versionParts(b.displayVersion);
    if (pa[0] !== pb[0]) return pa[0] - pb[0];
    if (pa[1] !== pb[1]) return pa[1] - pb[1];
    return natCompare(a.id, b.id);
  }

  function loadVersionMode() {
    try {
      return localStorage.getItem(VERSION_MODE_KEY) === "descriptive" ? "descriptive" : "compact";
    } catch (e) {
      return "compact";
    }
  }

  function saveVersionMode(mode) {
    try {
      localStorage.setItem(VERSION_MODE_KEY, mode === "descriptive" ? "descriptive" : "compact");
    } catch (e) { /* localStorage puede estar restringido en file:// */ }
  }

  function baseVersionStatus() {
    var impl = tasks.filter(function (t) {
      return t.category === "implementation" && t.countsForProgress === true;
    });
    if (impl.some(function (t) { return t.status === "EN_PROGRESO"; })) return "EN_PROGRESO";
    if (impl.some(function (t) { return t.status === "BLOQUEADO"; })) return "BLOQUEADO";
    if (impl.length && impl.every(function (t) { return t.status === "COMPLETADO"; })) return "COMPLETADO";
    if (impl.some(function (t) { return t.status === "LISTO"; })) return "LISTO";
    if (impl.some(function (t) { return t.status === "REQUIERE_DECISION"; })) return "REQUIERE_DECISION";
    if (impl.some(function (t) { return t.status === "PENDIENTE"; })) return "PENDIENTE";
    return stages.length && stages.every(function (s) { return s.status === "COMPLETADO"; })
      ? "COMPLETADO" : "PENDIENTE";
  }

  function initialVersion() {
    var iv = meta.initialVersion || {};
    return {
      id: iv.id || "BASE",
      kind: "base",
      internalId: "BASE",
      displayVersion: iv.displayVersion || "0.1",
      name: iv.name || "Implementación inicial",
      description: iv.description || "Plan maestro original y primera versión jugable del proyecto.",
      objective: iv.objective || "",
      date: iv.date || null,
      status: baseVersionStatus(),
      update: null
    };
  }

  function fallbackDisplayVersion(u) {
    // El mapa lo calcula vista_derivada(); el cálculo local queda de respaldo
    // para HTML antiguo y para actualizaciones añadidas en pruebas.
    if (DERIVED && DERIVED.mapaVersiones && DERIVED.mapaVersiones[u.id]) {
      return DERIVED.mapaVersiones[u.id];
    }
    var sorted = updates.slice().sort(function (a, b) {
      return String(a.createdAt || "").localeCompare(String(b.createdAt || "")) || natCompare(a.id, b.id);
    });
    var index = 0;
    for (var i = 0; i < sorted.length; i += 1) {
      if (sorted[i].id === u.id) { index = i; break; }
    }
    return (0.2 + index * 0.1).toFixed(1);
  }

  function updateVersion(u) {
    var versionDerivada = DERIVED && DERIVED.mapaVersiones ? DERIVED.mapaVersiones[u.id] : null;
    return {
      id: u.id,
      kind: "update",
      internalId: u.id,
      displayVersion: versionDerivada || u.displayVersion || fallbackDisplayVersion(u),
      name: u.name || u.id,
      description: u.description || MISSING,
      objective: u.objective || u.motivation || u.description || MISSING,
      date: u.createdAt || null,
      status: u.status,
      update: u
    };
  }

  function versionList() {
    var list = [initialVersion()];
    updates.forEach(function (u) { list.push(updateVersion(u)); });
    return list.sort(versionCompare);
  }

  function versionById(id) {
    if (!id) return null;
    if (id === "BASE" || id === "PLAN-BASE" || id === "update-plan-base") return initialVersion();
    var list = versionList();
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === id || list[i].internalId === id) return list[i];
    }
    return null;
  }

  function defaultVersionId() {
    if (DERIVED && DERIVED.versionPorDefecto && versionById(DERIVED.versionPorDefecto)) {
      return DERIVED.versionPorDefecto;
    }
    if (meta.currentUpdateId && updateById[meta.currentUpdateId]) {
      return meta.currentUpdateId;
    }
    var development = updates.filter(function (u) {
      return u.status === "EN_PROGRESO" || u.status === "APROBADA" || u.status === "BLOQUEADA";
    });
    if (development.length) {
      development.sort(function (a, b) {
        return versionCompare(updateVersion(a), updateVersion(b));
      });
      return development[development.length - 1].id;
    }
    var list = versionList();
    return list.length ? list[list.length - 1].id : "BASE";
  }

  function ensureVersionSelection() {
    var current = state.versionId ? versionById(state.versionId) : null;
    if (!current) state.versionId = defaultVersionId();
    return versionById(state.versionId) || initialVersion();
  }

  function selectedVersion() {
    return ensureVersionSelection();
  }

  function versionTaskList(v) {
    if (!v) return [];
    if (v.kind === "base") return tasks;
    return (v.update && v.update.tasks) || [];
  }

  function versionProgress(v) {
    var list = versionTaskList(v);
    var impl = list.filter(function (t) {
      return t.category === "implementation" && t.countsForProgress === true;
    });
    var done = impl.filter(function (t) { return t.status === "COMPLETADO"; });
    var counts = {};
    list.forEach(function (t) { counts[t.status] = (counts[t.status] || 0) + 1; });
    var closed = v.kind === "update" && (v.status === "RECHAZADA" || v.status === "ARCHIVADA");
    return {
      list: list,
      impl: impl,
      done: done.length,
      total: impl.length,
      pct: impl.length ? Math.round(done.length * 100 / impl.length) : null,
      counts: counts,
      closed: closed,
      hasImpl: impl.length > 0
    };
  }

  function versionStatusInfo(v) {
    return v.kind === "base" ? statusInfo(v.status) : updateStatusInfo(v.status);
  }

  function versionStatusBadge(v) {
    return v.kind === "base" ? statusBadge(v.status) : updateStatusBadge(v.status);
  }

  function versionStatusSlug(v) {
    var map = {
      PENDIENTE: "pendiente",
      LISTO: "listo",
      EN_PROGRESO: "progreso",
      COMPLETADO: "completado",
      BLOQUEADO: "bloqueado",
      POSPUESTO: "pospuesto",
      REQUIERE_DECISION: "decision",
      PROPUESTA: "pendiente",
      EN_REVISION: "listo",
      PENDIENTE_APROBACION: "decision",
      APROBADA: "completado",
      BLOQUEADA: "bloqueado",
      COMPLETADA: "completado",
      RECHAZADA: "bloqueado",
      ARCHIVADA: "pospuesto"
    };
    return map[v.status] || "pendiente";
  }

  function allProjectTasks() {
    return tasks.concat(updateTasks());
  }

  function taskVersionId(task) {
    return task.updateId || "BASE";
  }

  function groupProgressFromTasks(list, fallbackStatus) {
    var impl = list.filter(function (t) {
      return t.category === "implementation" && t.countsForProgress === true;
    });
    var done = impl.filter(function (t) { return t.status === "COMPLETADO"; });
    var status = fallbackStatus || "PENDIENTE";
    if (impl.length) {
      if (done.length === impl.length) status = "COMPLETADO";
      else if (impl.some(function (t) { return t.status === "EN_PROGRESO"; })) status = "EN_PROGRESO";
      else if (impl.some(function (t) { return t.status === "REQUIERE_DECISION"; })) status = "REQUIERE_DECISION";
      else if (impl.some(function (t) { return t.status === "BLOQUEADO"; })) status = "BLOQUEADO";
      else if (impl.some(function (t) { return t.status === "LISTO"; })) status = "LISTO";
      else status = "PENDIENTE";
    }
    return {
      done: done.length,
      total: impl.length,
      pct: impl.length ? Math.round(done.length * 100 / impl.length) : (status === "COMPLETADO" ? 100 : 0),
      status: status
    };
  }

  function groupProgressText(group) {
    var gp = (group && group.progress) || {};
    if (group && group.type === "preparation") {
      return (gp.prepDone || 0) + "/" + (gp.prepTotal || 0) + " tareas de preparación · " + (gp.pct || 0) + "%";
    }
    var total = gp.implTotal !== undefined ? gp.implTotal : gp.total;
    if (!total) return statusInfo(gp.status).label;
    return (gp.done || 0) + "/" + total + " tareas de implementación · " + (gp.pct || 0) + "%";
  }

  function versionGroupList(v) {
    if (v.kind === "base") {
      return stages.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); }).map(function (stage) {
        var stageTasks = tasks.filter(function (t) { return t.stageId === stage.id; });
        var sp = stageProgress(stage);
        var tests = [];
        stageTasks.forEach(function (t) { tests = tests.concat(t.tests || []); });
        return {
          id: stage.id,
          name: stage.name,
          type: stage.type,
          objective: stage.objective,
          description: stage.gate || "",
          gate: stage.gate || "",
          status: sp.status,
          progress: sp,
          taskIds: stageTasks.map(function (t) { return t.id; }),
          dependencies: stage.dependencies || [],
          tests: uniq(tests)
        };
      });
    }
    var groups = (v.update && v.update.groups) || [];
    return groups.map(function (group) {
      var groupTasks = (group.taskIds || []).map(function (id) { return taskById[id]; }).filter(Boolean);
      var gp = groupProgressFromTasks(groupTasks, group.status);
      return {
        id: group.id || "G",
        name: group.name || group.id || "Grupo",
        type: "implementation",
        objective: group.objective || "",
        description: group.description || "",
        gate: group.gate || "",
        status: gp.status,
        progress: gp,
        taskIds: group.taskIds || [],
        dependencies: group.dependencies || [],
        tests: group.tests || []
      };
    });
  }

  function versionGroupForTask(v, taskId) {
    var groups = versionGroupList(v);
    if (v.kind === "base") {
      var task = taskById[taskId];
      if (!task || !task.stageId) return null;
      for (var b = 0; b < groups.length; b += 1) {
        if (groups[b].id === task.stageId) return groups[b];
      }
      return null;
    }
    for (var i = 0; i < groups.length; i += 1) {
      if (groups[i].taskIds.indexOf(taskId) !== -1) return groups[i];
    }
    return null;
  }

  function taskContextLabel(task, v) {
    if (task.stageId && stageById[task.stageId]) {
      return task.stageId + " · " + stageById[task.stageId].name;
    }
    var group = v ? versionGroupForTask(v, task.id) : null;
    if (group) return group.id + " · " + group.name;
    return v ? "Actualización " + v.internalId : "Sin grupo";
  }

  function versionSessionIds(v) {
    var ids = {};
    versionTaskList(v).forEach(function (t) {
      ids[t.id] = true;
      (t.executionLog || []).forEach(function (l) {
        if (l.sessionId) ids[l.sessionId] = true;
      });
    });
    if (v.kind === "update") {
      ((v.update && v.update.implementationLog) || []).forEach(function (l) {
        if (l.sessionId) ids[l.sessionId] = true;
      });
    }
    return ids;
  }

  function versionSessions(v) {
    var ids = versionSessionIds(v);
    return sessions.filter(function (s) {
      if (ids[s.id]) return true;
      return (s.tasks || []).some(function (id) { return ids[id] === true; });
    });
  }

  function sessionVersionLabels(s) {
    var seen = {};
    var out = [];
    (s.tasks || []).forEach(function (id) {
      var t = taskById[id];
      if (!t) return;
      var vid = taskVersionId(t);
      if (seen[vid]) return;
      var v = versionById(vid);
      if (!v) return;
      seen[vid] = true;
      out.push(v);
    });
    return out.sort(versionCompare);
  }

  function nextDisplayVersion() {
    var major = 0;
    var minor = 0;
    var found = false;
    versionList().forEach(function (v) {
      var p = versionParts(v.displayVersion);
      if (p[0] < 0 || p[1] < 0) return;
      if (!found || p[0] > major || (p[0] === major && p[1] > minor)) {
        major = p[0];
        minor = p[1];
        found = true;
      }
    });
    return found ? major + "." + (minor + 1) : "0.1";
  }

  function pendingDecisionIds(task) {
    return (task.decisionIds || []).filter(function (id) {
      var d = decisionById[id];
      return d && d.status === "PENDIENTE";
    });
  }

  function esc(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function statusInfo(status) {
    return STATUS[status] || { label: status || "—", cls: "" };
  }

  function badgeGlyph(cls) {
    var c = String(cls || "");
    var path;
    if (c.indexOf("COMPLET") !== -1) path = '<path d="m2.4 5.1 1.8 1.8 3.4-3.8"/>';
    else if (c.indexOf("BLOQUE") !== -1) path = '<path d="m3 3 4 4M7 3 3 7"/>';
    else if (c.indexOf("PROGRES") !== -1) path = '<circle cx="5" cy="5" r="3.4"/><path d="M5 3v2.3l1.5 1"/>';
    else if (c.indexOf("POSPUESTO") !== -1) path = '<path d="M3.4 2.6v4.8M6.6 2.6v4.8"/>';
    else if (c.indexOf("DECISION") !== -1) path = '<path d="M5 1.6 8.4 5 5 8.4 1.6 5z"/>';
    else path = '<circle cx="5" cy="5" r="2.6"/>';
    return '<svg class="badge-glyph" viewBox="0 0 10 10" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + "</svg>";
  }

  function statusBadge(status) {
    var s = statusInfo(status);
    var def = statusDefs[status];
    var title = def && def.description ? ' title="' + esc(def.description) + '"' : "";
    return '<span class="badge ' + s.cls + '"' + title + ">" + badgeGlyph(s.cls) + esc(s.label) + "</span>";
  }

  function priorityChip(priority) {
    if (!priority) return '<span class="chip">—</span>';
    return '<span class="chip p-' + esc(priority) + '">' + esc(PRIORITY_LABEL[priority] || priority) + "</span>";
  }

  function updateStatusInfo(status) {
    return UPDATE_STATUS[status] || { label: status || "—", cls: "" };
  }

  function updateStatusBadge(status) {
    var s = updateStatusInfo(status);
    var def = updateStatusDefs[status];
    var title = def && def.description ? ' title="' + esc(def.description) + '"' : "";
    return '<span class="badge ' + s.cls + '"' + title + ">" + badgeGlyph(s.cls) + esc(s.label) + "</span>";
  }

  function updateTypeLabel(type) {
    return UPDATE_TYPE_LABEL[type] || type || "—";
  }

  function isApprovedUpdate(u) {
    return u && (u.status === "APROBADA" || u.status === "EN_PROGRESO" || u.status === "COMPLETADA");
  }

  function updateProgress(u) {
    var d = DERIVED && DERIVED.progresoPorActualizacion && u
      ? DERIVED.progresoPorActualizacion[u.id] : null;
    if (d) return { done: d.hechas, total: d.total, pct: d.porcentaje };
    var list = (u && u.tasks) || [];
    var impl = list.filter(function (t) {
      return t.category === "implementation" && t.countsForProgress === true;
    });
    var done = impl.filter(function (t) { return t.status === "COMPLETADO"; });
    return {
      done: done.length,
      total: impl.length,
      pct: impl.length ? Math.round(done.length * 100 / impl.length) : 0
    };
  }

  function updateTasks() {
    var out = [];
    updates.forEach(function (u) {
      (u.tasks || []).forEach(function (t) { out.push(t); });
    });
    return out;
  }

  function isCurrentUpdate(u) {
    var cu = currentUpdate();
    return !!(cu && u && cu.id === u.id);
  }

  function currentUpdate() {
    // DERIVED.actualizacionActual solo contiene trabajo autorizado: corrige el
    // defecto que incluía PROPUESTA / PENDIENTE_APROBACION como «Actual».
    if (DERIVED && DERIVED.actualizacionActual && updateById[DERIVED.actualizacionActual]) {
      return updateById[DERIVED.actualizacionActual];
    }
    if (meta.currentUpdateId && updateById[meta.currentUpdateId]) return updateById[meta.currentUpdateId];
    var propuesta = function (u) {
      return u.status === "PROPUESTA" || u.status === "EN_REVISION" || u.status === "PENDIENTE_APROBACION";
    };
    var autorizadas = updates.filter(function (u) { return !propuesta(u); });
    var activas = autorizadas.filter(function (u) {
      return u.status === "EN_PROGRESO" || u.status === "APROBADA" || u.status === "BLOQUEADA";
    });
    var candidatas = activas.length ? activas : autorizadas;
    if (!candidatas.length) return null;
    candidatas.sort(function (a, b) { return versionCompare(updateVersion(a), updateVersion(b)); });
    return candidatas[candidatas.length - 1];
  }

  function openSessions() {
    if (DERIVED && Array.isArray(DERIVED.sesionesAbiertas)) return DERIVED.sesionesAbiertas;
    var owners = {};
    allProjectTasks().forEach(function (t) {
      if (t.status === "EN_PROGRESO" && t.assignedSessionId) owners[t.assignedSessionId] = true;
    });
    return sessions.filter(function (s) {
      return outcomeInfo(s.outcome).cls === "s-EN_PROGRESO";
    }).map(function (s) {
      return {
        id: s.id,
        titulo: s.title || "",
        agente: s.agent || "",
        fecha: s.date || "",
        documento: s.document || "",
        sinTarea: !owners[s.id],
        sinDocumento: false
      };
    });
  }

  function nextUpdateId() {
    var max = 0;
    updates.forEach(function (u) {
      var m = /^UPD-(\d+)$/.exec(u.id || "");
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return "UPD-" + String(max + 1).padStart(3, "0");
  }

  function updateStatusCounts() {
    var c = {};
    updates.forEach(function (u) { c[u.status] = (c[u.status] || 0) + 1; });
    return c;
  }

  function approvedUpdateCount() {
    if (DERIVED && typeof DERIVED.actualizacionesAprobadas === "number") {
      return DERIVED.actualizacionesAprobadas;
    }
    return updates.filter(isApprovedUpdate).length;
  }

  function pendingApprovalCount() {
    if (DERIVED && typeof DERIVED.aprobacionesPendientes === "number") {
      return DERIVED.aprobacionesPendientes;
    }
    return updates.filter(function (u) {
      return u.status === "PROPUESTA" || u.status === "EN_REVISION" || u.status === "PENDIENTE_APROBACION";
    }).length;
  }

  function decisionBadge(status) {
    var label = DECISION_LABEL[status] || status || "—";
    var cls = DECISION_CLASS[status] || "s-LISTO";
    return '<span class="badge ' + cls + '">' + badgeGlyph(cls) + esc(label) + "</span>";
  }

  function outcomeInfo(value) {
    var s = String(value || "").toUpperCase();
    if (s.indexOf("COMPLET") !== -1) return { label: "Completado", cls: "s-COMPLETADO" };
    if (s.indexOf("BLOQUE") !== -1) return { label: "Bloqueado", cls: "s-BLOQUEADO" };
    if (s.indexOf("PROGRES") !== -1) return { label: "En progreso", cls: "s-EN_PROGRESO" };
    return { label: value || "—", cls: "s-LISTO" };
  }

  function outcomeBadge(value) {
    var info = outcomeInfo(value);
    return '<span class="badge ' + info.cls + '">' + badgeGlyph(info.cls) + esc(info.label) + "</span>";
  }

  function issueStatusBadge(status) {
    var s = String(status || "").toUpperCase();
    var cls = s === "ABIERTO" ? "s-BLOQUEADO" : s === "CONOCIDO" ? "s-LISTO" : "s-COMPLETADO";
    return '<span class="badge ' + cls + '">' + badgeGlyph(cls) + esc(status || "—") + "</span>";
  }

  function issueSeverityChip(severity) {
    var s = String(severity || "").toUpperCase();
    var cls = s === "ALTA" ? "p-P0" : s === "BAJA" ? "p-P2" : "p-P1";
    return '<span class="chip ' + cls + '">Severidad ' + esc(severity || "—") + "</span>";
  }

  function fmtDate(value) {
    if (!value) return "—";
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleString("es-ES", {
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit"
    });
  }

  function fmtDateShort(value) {
    if (!value) return "";
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString("es-ES", { year: "numeric", month: "2-digit", day: "2-digit" });
  }

  function natCompare(a, b) {
    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
  }

  function taskProgress() {
    var d = DERIVED && DERIVED.progresoBase;
    if (d) return { done: d.hechas, total: d.total, pct: d.porcentaje };
    var impl = tasks.filter(function (t) {
      return t.category === "implementation" && t.countsForProgress === true;
    });
    var done = impl.filter(function (t) { return t.status === "COMPLETADO"; });
    return {
      done: done.length,
      total: impl.length,
      pct: impl.length ? Math.round(done.length * 100 / impl.length) : 0
    };
  }

  function prepProgress() {
    var d = DERIVED && DERIVED.preparacion;
    if (d) return { done: d.hechas, total: d.total, pct: d.porcentaje };
    var prep = tasks.filter(function (t) { return t.category === "preparation"; });
    var done = prep.filter(function (t) { return t.status === "COMPLETADO"; });
    return {
      done: done.length,
      total: prep.length,
      pct: prep.length ? Math.round(done.length * 100 / prep.length) : 0
    };
  }

  function stageProgress(stage) {
    var ts = tasks.filter(function (t) { return t.stageId === stage.id; });
    var impl = ts.filter(function (t) {
      return t.category === "implementation" && t.countsForProgress === true;
    });
    var prep = ts.filter(function (t) { return t.category === "preparation"; });
    var done = impl.filter(function (t) { return t.status === "COMPLETADO"; });
    var prepDone = prep.filter(function (t) { return t.status === "COMPLETADO"; });
    var status = stage.status;
    if (impl.length > 0) {
      if (done.length === impl.length) status = "COMPLETADO";
      else if (impl.some(function (t) { return t.status === "EN_PROGRESO"; })) status = "EN_PROGRESO";
      else if (impl.some(function (t) { return t.status === "REQUIERE_DECISION"; })) status = "REQUIERE_DECISION";
      else if (impl.some(function (t) { return t.status === "BLOQUEADO"; })) status = "BLOQUEADO";
      else if (impl.some(function (t) { return t.status === "LISTO"; })) status = "LISTO";
      else status = "PENDIENTE";
    }
    return {
      total: ts.length,
      implTotal: impl.length,
      done: done.length,
      prepTotal: prep.length,
      prepDone: prepDone.length,
      pct: impl.length ? Math.round(done.length * 100 / impl.length) : (status === "COMPLETADO" ? 100 : 0),
      status: status
    };
  }

  function countsByStatus() {
    if (DERIVED && DERIVED.conteosPorEstado) return DERIVED.conteosPorEstado;
    var c = {};
    tasks.forEach(function (t) { c[t.status] = (c[t.status] || 0) + 1; });
    return c;
  }

  function renderSummary() {
    var p = taskProgress();
    var prep = prepProgress();
    var c = countsByStatus();
    var stageDone = stages.filter(function (s) { return stageProgress(s).status === "COMPLETADO"; }).length;
    var pending = (c.PENDIENTE || 0) + (c.LISTO || 0);
    var openDecisions = decisions.filter(function (d) { return d.status === "PENDIENTE"; }).length;
    var versions = versionList().length;

    var cards = [
      { label: "Progreso del plan inicial", value: p.pct + "%", sub: p.done + " de " + p.total + " tareas reales", cls: "accent", pct: p.pct },
      { label: "Preparación", value: prep.pct + "%", sub: prep.done + " de " + prep.total + " tareas", cls: "good", pct: prep.pct },
      { label: "Etapas completadas", value: stageDone + " / " + stages.length, sub: "del plan inicial", cls: stageDone === stages.length ? "good" : "", pct: stages.length ? Math.round(stageDone * 100 / stages.length) : 0 },
      { label: "Versiones registradas", value: String(versions), sub: "0.1 + " + updates.length + " actualizaciones", cls: "accent", pct: 0, noBar: true },
      { label: "Actualizaciones", value: approvedUpdateCount() + " / " + updates.length, sub: updates.length ? "aprobadas o completadas" : "ninguna registrada", cls: updates.length ? "accent" : "", pct: updates.length ? Math.round(approvedUpdateCount() * 100 / updates.length) : 0 },
      { label: "Pendientes de aprobación", value: String(pendingApprovalCount()), sub: "propuestas sin autorizar", cls: pendingApprovalCount() ? "decision" : "good", pct: updates.length ? Math.round(pendingApprovalCount() * 100 / updates.length) : 0 },
      { label: "Tareas completadas", value: String(c.COMPLETADO || 0), sub: "de " + tasks.length + " del plan inicial", cls: "good", pct: tasks.length ? Math.round((c.COMPLETADO || 0) * 100 / tasks.length) : 0 },
      { label: "En progreso", value: String(c.EN_PROGRESO || 0), sub: c.EN_PROGRESO ? "recuperar antes de otra tarea" : "ninguna tarea activa", cls: c.EN_PROGRESO ? "warn" : "", pct: tasks.length ? Math.round((c.EN_PROGRESO || 0) * 100 / tasks.length) : 0 },
      { label: "Pendientes", value: String(pending), sub: "pendientes + listas del plan inicial", cls: "warn", pct: tasks.length ? Math.round(pending * 100 / tasks.length) : 0 },
      { label: "Bloqueadas", value: String(c.BLOQUEADO || 0), sub: "requieren intervención", cls: (c.BLOQUEADO || 0) > 0 ? "bad" : "good", pct: tasks.length ? Math.round((c.BLOQUEADO || 0) * 100 / tasks.length) : 0 },
      { label: "Decisiones abiertas", value: String(openDecisions), sub: "de " + decisions.length + " registradas", cls: openDecisions > 0 ? "decision" : "good", pct: decisions.length ? Math.round(openDecisions * 100 / decisions.length) : 0 }
    ];

    document.getElementById("summary-cards").innerHTML = cards.map(function (card) {
      return '<div class="card stat ' + card.cls + '">' +
        '<div class="label">' + esc(card.label) + "</div>" +
        '<div class="value">' + esc(card.value) + "</div>" +
        '<div class="sub">' + esc(card.sub) + "</div>" +
        (card.noBar ? "" : '<div class="progress"><span style="width:' + Math.max(0, Math.min(100, card.pct)) + '%"></span></div>') +
        "</div>";
    }).join("");
  }

  function distributionMarkup(list, title, hint, interactive) {
    var c = {};
    (list || []).forEach(function (t) { c[t.status] = (c[t.status] || 0) + 1; });
    var total = (list || []).length;
    if (!total) return '<div class="empty">No hay tareas registradas.</div>';

    var segments = STATUS_ORDER.filter(function (k) { return (c[k] || 0) > 0; }).map(function (k) {
      var n = c[k] || 0;
      var pct = n * 100 / total;
      var slug = STATUS_SLUG[k] || "pendiente";
      var tag = interactive ? "button" : "span";
      var attrs = interactive
        ? ' type="button" class="dist-seg" data-status-filter="' + esc(k) + '"'
        : ' class="dist-seg" aria-hidden="true"';
      return "<" + tag + attrs +
        ' title="' + esc(STATUS[k].label + ": " + n + " tareas") + '"' +
        ' style="width:' + pct + "%;background:var(--st-" + slug + '-line)">' + "</" + tag + ">";
    }).join("");

    var legend = STATUS_ORDER.map(function (k) {
      var n = c[k] || 0;
      var pct = Math.round(n * 100 / total);
      var slug = STATUS_SLUG[k] || "pendiente";
      var tag = interactive ? "button" : "span";
      var attrs = interactive
        ? ' type="button" class="legend-btn" data-status-filter="' + esc(k) + '"'
        : ' class="legend-btn"';
      return "<" + tag + attrs + ">" +
        '<span class="legend-dot" style="background:var(--st-' + slug + '-line)"></span>' +
        esc(STATUS[k].label) + ' <span class="legend-pct">' + pct + "%</span><strong>" + n + "</strong></" + tag + ">";
    }).join("");

    var aria = STATUS_ORDER.filter(function (k) { return (c[k] || 0) > 0; }).map(function (k) {
      return STATUS[k].label + ": " + c[k];
    }).join(", ");

    return '<div class="dist-head"><h3>' + esc(title) + "</h3>" +
      '<span class="hint">' + esc(hint || (total + " tareas")) + "</span></div>" +
      '<div class="dist-bar" role="img" aria-label="' + esc("Distribución de tareas por estado. " + aria) + '">' + segments + "</div>" +
      '<div class="dist-legend">' + legend + "</div>";
  }

  function renderDistribution() {
    var el = document.getElementById("status-distribution");
    if (!el) return;
    el.classList.add("static");
    el.innerHTML = distributionMarkup(tasks, "Distribución global por estado", tasks.length + " tareas del plan inicial", false);
  }

  function renderCurrent() {
    var currentStage = stageById[meta.currentStageId] || null;
    var currentTask = meta.currentTaskId ? taskById[meta.currentTaskId] : null;
    var detected = false;
    if (!currentTask) {
      var inProgress = allProjectTasks().filter(function (t) { return t.status === "EN_PROGRESO"; });
      if (inProgress.length) { currentTask = inProgress[0]; detected = true; }
    }
    var nextTask = meta.nextTaskId ? taskById[meta.nextTaskId] : null;
    var nextAction = DERIVED && DERIVED.siguienteAccion ? DERIVED.siguienteAccion : null;
    if (!nextTask && nextAction && nextAction.tipo === "tarea" && taskById[nextAction.id]) {
      nextTask = taskById[nextAction.id];
    }
    var currentEl = document.getElementById("current-main");
    var nextEl = document.getElementById("next-main");

    var currentTaskVersion = currentTask && currentTask.updateId ? versionById(currentTask.updateId) : null;
    var stageHtml;
    var progressHtml = "";
    if (currentTaskVersion) {
      var vp = versionProgress(currentTaskVersion);
      stageHtml = '<div class="stage-line"><span class="stage-id">v' + esc(currentTaskVersion.displayVersion) + " · " + esc(currentTaskVersion.internalId) + "</span>" +
        versionStatusBadge(currentTaskVersion) + "</div>";
      if (vp.pct !== null) {
        progressHtml = '<div class="progress" title="' + vp.pct + '% de la versión"><span style="width:' + vp.pct + '%"></span></div>' +
          '<div class="stage-foot"><span>' + vp.done + "/" + vp.total + " tareas de implementación</span><span>" + vp.pct + "%</span></div>";
      }
    } else {
      stageHtml = currentStage
        ? '<div class="stage-line"><span class="stage-id">' + esc(currentStage.id) + " · " + esc(currentStage.name) + "</span>" +
          statusBadge(currentStage.status) + "</div>"
        : '<div class="stage-id">Sin etapa actual</div>';
      if (currentStage) {
        var sp = stageProgress(currentStage);
        progressHtml = '<div class="progress" title="' + sp.pct + '% de la etapa"><span style="width:' + sp.pct + '%"></span></div>' +
          '<div class="stage-foot"><span>' + (currentStage.type === "preparation"
            ? sp.prepDone + "/" + sp.prepTotal + " tareas de preparación"
            : sp.done + "/" + sp.implTotal + " tareas de implementación") + "</span><span>" + sp.pct + "%</span></div>";
      }
    }

    var taskHtml = currentTask
      ? '<div class="task-id">' + esc(currentTask.id) + "</div>" +
        "<h3>" + esc(currentTask.title) + "</h3>" +
        "<p>" + esc(currentTask.description) + "</p>" +
        '<div class="chips">' + statusBadge(currentTask.status) + priorityChip(currentTask.priority) +
        '<span class="chip">' + esc(taskContextLabel(currentTask, versionById(taskVersionId(currentTask)))) + "</span>" +
        (currentTask.updateId ? '<span class="chip mono">' + esc(currentTask.updateId) + "</span>" : "") + "</div>" +
        (detected
          ? '<p style="color:var(--amber);font-size:12.5px">' +
            (currentTask.updateId
              ? "Detectada como EN_PROGRESO en la actualización " + esc(currentTask.updateId) + "."
              : "Detectada en el tracker como EN_PROGRESO aunque meta.currentTaskId no apunta a ella. Recupérala antes de empezar otra.") +
            "</p>"
          : "") +
        '<div style="margin-top:10px"><button type="button" class="btn ghost small" data-focus-task="' + esc(currentTask.id) + '">Abrir en la lista</button></div>'
      : '<h3>Ninguna tarea en progreso</h3><p>Consulta el próximo paso derivado del tracker. Una sesión debe empezar por él y detenerse al terminarlo.</p>';

    currentEl.innerHTML = stageHtml + taskHtml + progressHtml +
      (currentTaskVersion
        ? '<div class="next-box"><h4>Objetivo de la versión</h4><p>' + esc(currentTaskVersion.objective || "No documentado en el tracker.") + "</p></div>"
        : (currentStage ? '<div class="next-box"><h4>Objetivo de la etapa</h4><p>' + esc(currentStage.objective) + "</p></div>" : "")) +
      (!currentTaskVersion && currentStage && currentStage.gate ? '<div class="next-box"><h4>Gate de la etapa</h4><p>' + esc(currentStage.gate) + "</p></div>" : "") +
      (function () {
        var cu = currentUpdate();
        if (!cu) return "";
        var up = updateProgress(cu);
        return '<div class="next-box"><h4>Actualización actual</h4><p><strong>' + esc(cu.id) + " · " + esc(cu.name) + "</strong> · " +
          esc(updateStatusInfo(cu.status).label) + " · " + up.done + "/" + up.total + " tareas completadas.</p>" +
          '<div style="margin-top:8px"><button type="button" class="btn ghost small" data-focus-update="' + esc(cu.id) + '">Abrir actualización</button></div></div>';
      })() +
      (function () {
        var list = openSessions();
        if (!list.length) return "";
        var warn = list.some(function (s) { return s.sinTarea || s.sinDocumento; });
        var chips = list.map(function (s) {
          var flags = [];
          if (s.sinTarea) flags.push("sin tarea activa");
          if (s.sinDocumento) flags.push("sin documento");
          return '<span class="chip">' + esc(s.id) + (s.titulo ? " · " + esc(s.titulo) : "") +
            (flags.length ? " · " + esc(flags.join(", ")) : "") + "</span>";
        }).join("");
        return '<div class="next-box' + (warn ? " alert" : "") + '"><h4>Sesiones abiertas</h4>' +
          '<div class="chips">' + chips + "</div>" +
          (warn ? "<p>Inspecciona las sesiones sin tarea o sin documento antes de continuar.</p>" : "") +
          "</div>";
      })();

    if (!nextTask) {
      if (nextAction && nextAction.tipo === "aprobacion" && updateById[nextAction.id]) {
        var proposal = updateById[nextAction.id];
        nextEl.innerHTML = '<h3 style="margin:0 0 6px">Próximo paso</h3>' +
          '<div class="task-id">' + esc(proposal.id) + "</div>" +
          '<h3 style="margin:4px 0 6px">' + esc(proposal.name || "") + "</h3>" +
          '<p style="color:var(--muted);margin:0 0 10px">' + esc(nextAction.detalle || "") + "</p>" +
          '<div class="chips" style="margin-bottom:10px">' + updateStatusBadge(proposal.status) +
          '<span class="chip mono">v' + esc(proposal.displayVersion || fallbackDisplayVersion(proposal)) + "</span></div>" +
          '<div style="margin-bottom:10px"><button type="button" class="btn ghost small" data-select-version="' +
          esc(proposal.id) + '">Abrir propuesta</button></div>' +
          '<div class="next-box alert"><h4>Aprobación pendiente</h4><p>No se implementa hasta que el usuario la apruebe explícitamente.</p></div>';
        return;
      }
      if (nextAction && nextAction.tipo === "auditoria") {
        var activeAudit = audits.find(function (audit) { return audit.id === nextAction.id; });
        nextEl.innerHTML = '<h3 style="margin:0 0 6px">Próximo paso</h3>' +
          '<div class="task-id">' + esc(nextAction.id) + '</div>' +
          '<h3 style="margin:4px 0 6px">' + esc(activeAudit ? activeAudit.name : "Continuar auditoría") + '</h3>' +
          '<p style="color:var(--muted);margin:0 0 10px">' + esc(nextAction.detalle || "Continúa el siguiente ciclo de inspección.") + '</p>' +
          '<div class="chips" style="margin-bottom:10px"><span class="audit-status audit-EN_PROGRESO">En curso</span>' +
          (activeAudit ? '<span class="chip">' + (activeAudit.cycles || []).length + ' ciclo(s)</span>' : "") + '</div>' +
          '<a class="btn ghost small" href="#auditorias">Ver auditorías</a>';
        return;
      }
      var actionLabel = nextAction && nextAction.tipo === "ninguna"
        ? "No hay trabajo pendiente ni propuestas registradas."
        : "No hay tarea siguiente registrada.";
      nextEl.innerHTML = '<h3 style="margin:0 0 6px">Próximo paso</h3><div class="empty">' + esc(actionLabel) + "</div>";
      return;
    }

    var nextVersion = nextTask.updateId ? versionById(nextTask.updateId) : initialVersion();

    var deps = nextTask.dependencies || [];
    var depItems = deps.map(function (id) {
      var d = taskById[id];
      if (!d) return '<li><span class="no">✕</span> ' + esc(id) + " (no existe)</li>";
      var ok = d.status === "COMPLETADO";
      return '<li><span class="' + (ok ? "ok" : "no") + '">' + (ok ? "✓" : "✕") + "</span> " +
        '<span class="mono">' + esc(d.id) + "</span> · " + esc(d.title) + " · " + esc(statusInfo(d.status).label) + "</li>";
    }).join("");
    if (!depItems) depItems = '<li><span class="ok">✓</span> Sin dependencias.</li>';

    var pending = pendingDecisionIds(nextTask);

    nextEl.innerHTML =
      '<h3 style="margin:0 0 6px">Próximo paso</h3>' +
      '<div class="task-id">' + esc(nextTask.id) + "</div>" +
      '<h3 style="margin:4px 0 6px">' + esc(nextTask.title) + "</h3>" +
      '<p style="color:var(--muted);margin:0 0 10px">' + esc(nextTask.description) + "</p>" +
      '<div class="chips" style="margin-bottom:10px">' + statusBadge(nextTask.status) + priorityChip(nextTask.priority) +
      '<span class="chip">' + esc(taskContextLabel(nextTask, nextVersion)) + "</span>" +
      '<span class="chip">' + (nextTask.acceptanceCriteria || []).length + " criterios</span>" +
      '<span class="chip">' + (nextTask.tests || []).length + " pruebas</span></div>" +
      '<div style="margin-bottom:10px"><button type="button" class="btn ghost small" data-focus-task="' + esc(nextTask.id) + '">Abrir en la lista</button></div>' +
      (pending.length
        ? '<div class="next-box alert"><h4>Decisión pendiente</h4><p>Esta tarea referencia ' +
          esc(pending.join(", ")) + ". Consulta DECISIONS.md y pide aprobación antes de implementarla.</p></div>"
        : "") +
      '<div class="next-box"><h4>Dependencias</h4><ul class="dep-list">' + depItems + "</ul></div>";
  }

  function renderVerification() {
    var el = document.getElementById("verification");
    if (!el) return;
    // El badge ya no lee meta.lastVerification (valor autodeclarado sin
    // escritor). DERIVED lo emite solo tras validate() y bajo --check.
    // El objeto antiguo se conserva como respaldo para HTML sin derivados.
    var v = (DERIVED && DERIVED.verificacion) ? DERIVED.verificacion : meta.lastVerification;
    if (!v) {
      el.innerHTML = '<div class="verification-top"><h3>Última verificación</h3>' + statusBadge("PENDIENTE") + "</div>" +
        '<p class="hint" style="margin:8px 0 0">No hay verificación registrada en el tracker.</p>';
      return;
    }
    var resultado = v.resultado || v.result || "—";
    var ok = String(resultado).toUpperCase() === "OK";
    var fecha = v.fecha || v.date || meta.lastUpdated;
    var checks = Array.isArray(v.comprobaciones) ? v.comprobaciones
      : (Array.isArray(v.checks) ? v.checks : []);
    el.innerHTML =
      '<div class="verification-top"><h3>Última verificación · ' + esc(fmtDate(fecha)) + "</h3>" +
      '<span class="badge ' + (ok ? "s-COMPLETADO" : "s-BLOQUEADO") + '">' + esc(resultado) + "</span></div>" +
      (checks.length
        ? '<div class="check-list">' + checks.map(function (c) { return '<span class="chip ok">✓ ' + esc(c) + "</span>"; }).join("") + "</div>"
        : '<p class="hint" style="margin:8px 0 0">Sin comprobaciones detalladas.</p>') +
      (v.fuente ? '<p class="hint" style="margin:8px 0 0">Fuente: <span class="mono">' + esc(v.fuente) + "</span></p>" : "") +
      (v.nota ? '<p class="hint" style="margin:6px 0 0">' + esc(v.nota) + "</p>" : "") +
      '<p class="hint" style="margin:9px 0 0">Tracker actualizado: ' + esc(fmtDate(meta.lastUpdated)) +
      " · Última sesión: <strong style=\"color:var(--ink)\">" + esc(meta.lastSessionId || "—") + "</strong></p>";
  }

  function versionGroupHtml(v, group) {
    var gp = group.progress || groupProgressFromTasks([], group.status);
    var taskChips = (group.taskIds || []).map(function (id) {
      var t = taskById[id];
      if (!t) return '<span class="chip no">' + esc(id) + " · no existe</span>";
      return '<button type="button" class="chip mono" data-focus-task="' + esc(id) + '" title="Abrir ' + esc(id) + '">' + esc(id) + "</button>" +
        '<span class="chip">' + esc(t.title) + " · " + esc(statusInfo(t.status).label) + "</span>";
    }).join("") || '<span class="chip">Sin tareas asociadas</span>';
    var deps = (group.dependencies || []).map(function (id) {
      var t = taskById[id];
      return '<span class="chip">' + esc(id) + (t ? " · " + esc(t.title) : " · no existe") + "</span>";
    }).join("") || '<span class="chip ok">Sin dependencias</span>';
    var tests = (group.tests || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("");
    var open = state.open["group-" + group.id] ? " open" : "";
    return '<details class="version-group"' + open + ' id="version-group-' + esc(group.id) + '" data-version-group="' + esc(group.id) + '">' +
      "<summary>" +
        '<span class="group-id">' + esc(group.id) + "</span>" +
        '<span class="group-main"><strong>' + esc(group.name) + "</strong><small>" +
          esc(groupProgressText(group)) +
        "</small></span>" +
        '<span class="group-right">' + statusBadge(group.status) + "</span>" +
      "</summary>" +
      '<div class="group-body">' +
        (group.objective ? '<p class="desc">' + esc(group.objective) + "</p>" : "") +
        '<div class="meta-grid">' +
          '<div class="meta-block"><h4>Descripción / gate</h4><p style="margin:0;color:var(--muted);font-size:13px">' + esc(group.description || group.gate || "—") + "</p></div>" +
          '<div class="meta-block"><h4>Estado y progreso</h4><p style="margin:0;color:var(--muted);font-size:13px">' +
            esc(statusInfo(group.status).label) + " · " + (gp ? gp.pct : 0) + "%" +
          "</p></div>" +
          '<div class="meta-block"><h4>Dependencias</h4><div class="chips">' + deps + "</div></div>" +
          '<div class="meta-block"><h4>Pruebas relevantes</h4><ul>' + (tests || "<li>Sin pruebas registradas.</li>") + "</ul></div>" +
        "</div>" +
        '<div class="meta-block" style="margin-top:12px"><h4>Tareas asociadas</h4><div class="chips">' + taskChips + "</div></div>" +
      "</div>" +
    "</details>";
  }

  function renderVersionGroups(v) {
    var el = document.getElementById("version-groups");
    var titleEl = document.getElementById("version-groups-title");
    var hintEl = document.getElementById("version-groups-hint");
    if (!el) return;
    var groups = versionGroupList(v);
    if (titleEl) titleEl.textContent = v.kind === "base" ? "Etapas del plan inicial" : (groups.length ? "Grupos de trabajo de la versión" : "Grupos de trabajo");
    if (hintEl) {
      hintEl.textContent = v.kind === "base"
        ? "Etapas S0–S11 del plan histórico. Solo se muestran en la versión 0.1."
        : (groups.length ? "Grupos declarados en el tracker para esta actualización." : "Esta versión no declara etapas ni grupos propios.");
    }
    if (!groups.length) {
      el.innerHTML = '<div class="empty compact">Sin etapas ni grupos propios: las tareas se listan en Tareas.</div>';
      return;
    }
    el.innerHTML = groups.map(function (group) { return versionGroupHtml(v, group); }).join("");
    Array.prototype.forEach.call(el.querySelectorAll("details.version-group"), function (d) {
      d.addEventListener("toggle", function () {
        if (d.open) state.open["group-" + d.getAttribute("data-version-group")] = true;
        else delete state.open["group-" + d.getAttribute("data-version-group")];
        saveUiState();
      });
    });
  }

  function compactVersionHtml(v, selected) {
    var sel = selected && selected.id === v.id;
    var label = versionStatusInfo(v).label;
    var p = versionProgress(v);
    var pct = p.pct === null ? 0 : Math.max(0, Math.min(100, p.pct));
    return '<button type="button" class="version-chip' + (sel ? " selected" : "") + '" data-select-version="' + esc(v.id) + '"' +
      ' aria-pressed="' + (sel ? "true" : "false") + '" title="' + esc("v" + v.displayVersion + " · " + v.internalId + " · " + v.name + " · " + label) + '">' +
      '<span class="version-number">v' + esc(v.displayVersion) + "</span>" +
      '<span class="version-id">' + esc(v.internalId) + "</span>" +
      '<span class="version-state"><span class="version-dot" style="background:var(--st-' + esc(versionStatusSlug(v)) + '-line)"></span>' + esc(label) + "</span>" +
      '<span class="version-mini" aria-hidden="true"><span style="width:' + pct + '%"></span></span>' +
    "</button>";
  }

  function descriptiveVersionHtml(v, selected) {
    var sel = selected && selected.id === v.id;
    var p = versionProgress(v);
    var progress = p.pct === null
      ? '<span class="hint">Sin tareas de implementación registradas.</span>'
      : '<span class="progress"><span style="width:' + p.pct + '%"></span></span><span class="version-pct">' + p.pct + "% · " + p.done + "/" + p.total + "</span>";
    return '<button type="button" class="version-card' + (sel ? " selected" : "") + '" data-select-version="' + esc(v.id) + '"' +
      ' aria-pressed="' + (sel ? "true" : "false") + '">' +
      '<span class="version-card-top"><span class="version-number">v' + esc(v.displayVersion) + "</span>" +
        '<span class="version-id">' + esc(v.internalId) + "</span>" + versionStatusBadge(v) + "</span>" +
      '<strong class="version-name">' + esc(v.name) + "</strong>" +
      '<span class="version-desc">' + esc(v.description || MISSING) + "</span>" +
      '<span class="version-objective"><b>Objetivo:</b> ' + esc(v.objective || MISSING) + "</span>" +
      '<span class="version-progress-line">' + progress + "</span>" +
    "</button>";
  }

  function renderVersionSelector() {
    var el = document.getElementById("version-selector");
    var summary = document.getElementById("version-summary");
    if (!el) return;
    var selected = selectedVersion();
    var list = versionList().slice().reverse();
    var compact = state.versionMode !== "descriptive";
    el.className = "version-strip " + (compact ? "compact" : "descriptive");
    el.innerHTML = list.map(function (v) {
      return compact ? compactVersionHtml(v, selected) : descriptiveVersionHtml(v, selected);
    }).join("");
    if (summary) {
      var current = currentUpdate();
      var chips = [
        '<span class="chip"><strong style="color:var(--ink)">' + versionList().length + "</strong> versiones</span>",
        '<span class="chip">Seleccionada <strong style="color:var(--ink)">v' + esc(selected.displayVersion) + "</strong></span>",
        '<span class="chip">Actual <strong style="color:var(--ink)">' + (current ? esc(current.id) : "—") + "</strong></span>",
        '<span class="chip">Pendientes de aprobación <strong style="color:var(--ink)">' + pendingApprovalCount() + "</strong></span>"
      ];
      summary.innerHTML = chips.join("");
    }
    var modeBtn = document.getElementById("version-mode-btn");
    if (modeBtn) {
      modeBtn.textContent = compact ? "Vista descriptiva" : "Vista compacta";
      modeBtn.setAttribute("aria-pressed", compact ? "false" : "true");
      modeBtn.setAttribute("title", compact ? "Expandir la información de las versiones" : "Volver al modo compacto");
    }
  }

  function renderTimeline() {
    var el = document.getElementById("version-timeline");
    if (!el) return;
    var selected = selectedVersion();
    el.innerHTML = versionList().map(function (v) {
      var sel = selected.id === v.id;
      var p = versionProgress(v);
      var pct = p.pct === null ? 0 : Math.max(0, Math.min(100, p.pct));
      return '<button type="button" class="timeline-point' + (sel ? " selected" : "") + '" data-select-version="' + esc(v.id) + '"' +
        ' aria-pressed="' + (sel ? "true" : "false") + '" title="' + esc("v" + v.displayVersion + " · " + v.internalId + " · " + v.name) + '">' +
        '<span class="timeline-dot" style="--dot:var(--st-' + esc(versionStatusSlug(v)) + '-line);--pct:' + pct + '"></span>' +
        '<span class="timeline-version">v' + esc(v.displayVersion) + "</span>" +
        '<span class="timeline-id">' + esc(v.internalId) + "</span>" +
        '<span class="timeline-name">' + esc(v.name) + "</span>" +
        '<span class="timeline-pct">' + (p.pct === null ? "sin tareas" : p.pct + "% · " + p.done + "/" + p.total) + "</span>" +
        versionStatusBadge(v) +
      "</button>";
    }).join("");

    var wrap = el.parentElement;
    var selPoint = el.querySelector ? el.querySelector(".timeline-point.selected") : null;
    if (wrap && selPoint && wrap.scrollWidth > wrap.clientWidth) {
      wrap.scrollLeft = Math.max(0, selPoint.offsetLeft - (wrap.clientWidth - selPoint.offsetWidth) / 2);
    }
  }

  function renderVersionHero(v) {
    var el = document.getElementById("version-hero");
    if (!el) return;
    var p = versionProgress(v);
    var current = meta.currentUpdateId === v.id;
    var approval = v.kind === "update" ? (v.update.approval || {}) : null;
    var progress = p.pct === null
      ? '<span class="hint">Sin tareas de implementación registradas.</span>'
      : "<strong>" + p.pct + "%</strong><span>" + p.done + " / " + p.total + " tareas de implementación</span>" +
        '<span class="progress"><span style="width:' + p.pct + '%"></span></span>';
    var docHref = v.kind === "update" && v.update.document ? "../" + v.update.document.replace(/^docs\//, "") : "";
    el.innerHTML = '<div class="card version-hero">' +
      '<div class="version-hero-top">' +
        '<div class="version-title">' +
          '<span class="version-kicker">Versión ' + esc(v.displayVersion) + "</span>" +
          "<h2>" + esc(v.name) + "</h2>" +
          '<div class="version-meta">' +
            '<span class="mono">' + esc(v.internalId) + "</span>" +
            "<span>" + esc(v.date ? fmtDateShort(v.date) : "—") + "</span>" +
            versionStatusBadge(v) +
            (current ? '<span class="badge s-LISTO">Actual</span>' : "") +
          "</div>" +
        "</div>" +
        '<div class="version-hero-progress">' + progress + "</div>" +
      "</div>" +
      '<p class="version-desc">' + esc(v.description || MISSING) + "</p>" +
      '<div class="version-objectives"><h3>Objetivo principal</h3><p>' + esc(v.objective || MISSING) + "</p></div>" +
      (v.kind === "update" && v.update.motivation
        ? '<div class="version-objectives"><h3>Motivación</h3><p>' + esc(v.update.motivation) + "</p></div>"
        : "") +
      (approval
        ? '<div class="version-approval"><h3>Aprobación</h3><p>' +
            (approval.status === "APROBADA"
              ? "Aprobada por " + esc(approval.approvedBy || "—") + " · " + esc(fmtDate(approval.approvedAt)) +
                (approval.basis ? " · " + esc(approval.basis) : "")
              : "Aprobación pendiente. No se implementa hasta que el usuario la autorice.") +
          "</p>" + (docHref ? '<p>Documento: <a href="' + esc(docHref) + '" target="_blank" rel="noopener">' + esc(v.update.document) + "</a></p>" : "") +
          "</div>"
        : '<div class="version-approval"><h3>Plan histórico</h3><p>Plan maestro original. Se conserva como referencia y no se reabre; los cambios posteriores viven en actualizaciones.</p></div>') +
    "</div>";
  }

  function renderVersionProgress(v) {
    var el = document.getElementById("version-progress");
    if (!el) return;
    var p = versionProgress(v);
    var c = p.counts;
    var closed = p.closed;
    var cards = [
      { label: "Progreso de implementación", value: p.pct === null ? "—" : p.pct + "%", sub: p.hasImpl ? p.done + " de " + p.total + " tareas de implementación" : "sin tareas de implementación registradas", cls: "accent", pct: p.pct },
      { label: "Completadas", value: String(c.COMPLETADO || 0), sub: "de " + p.list.length + " tareas de la versión", cls: "good", pct: p.list.length ? Math.round((c.COMPLETADO || 0) * 100 / p.list.length) : 0 },
      { label: "En progreso", value: String(c.EN_PROGRESO || 0), sub: "tareas activas", cls: (c.EN_PROGRESO || 0) > 0 ? "warn" : "", pct: p.list.length ? Math.round((c.EN_PROGRESO || 0) * 100 / p.list.length) : 0 },
      { label: "Listas", value: String(c.LISTO || 0), sub: "listas para empezar", cls: "accent", pct: p.list.length ? Math.round((c.LISTO || 0) * 100 / p.list.length) : 0 },
      { label: "Pendientes", value: closed ? "—" : String(c.PENDIENTE || 0), sub: closed ? "versión cerrada sin trabajo pendiente" : "tareas PENDIENTE", cls: closed ? "" : "warn", pct: closed || !p.list.length ? 0 : Math.round((c.PENDIENTE || 0) * 100 / p.list.length) },
      { label: "Bloqueadas", value: String(c.BLOQUEADO || 0), sub: "requieren intervención", cls: (c.BLOQUEADO || 0) > 0 ? "bad" : "good", pct: p.list.length ? Math.round((c.BLOQUEADO || 0) * 100 / p.list.length) : 0 }
    ];
    var secondary = [
      '<span class="chip">Requieren decisión <strong style="color:var(--ink)">' + (c.REQUIERE_DECISION || 0) + "</strong></span>",
      '<span class="chip">Pospuestas <strong style="color:var(--ink)">' + (c.POSPUESTO || 0) + "</strong></span>",
      '<span class="chip">Total de tareas <strong style="color:var(--ink)">' + p.list.length + "</strong></span>",
      closed ? '<span class="chip">Versión cerrada: no cuenta como pendiente</span>' : ""
    ].join("");
    el.innerHTML = '<div class="grid cards-auto version-stats">' + cards.map(function (card) {
      return '<div class="card stat ' + card.cls + '">' +
        '<div class="label">' + esc(card.label) + "</div>" +
        '<div class="value">' + esc(card.value) + "</div>" +
        '<div class="sub">' + esc(card.sub) + "</div>" +
        (card.pct === null ? "" : '<div class="progress"><span style="width:' + Math.max(0, Math.min(100, card.pct)) + '%"></span></div>') +
        "</div>";
    }).join("") + "</div>" +
    '<div class="chips version-secondary">' + secondary + "</div>";
  }

  function renderVersionAlert(v) {
    var el = document.getElementById("version-alert");
    if (!el) return;
    var text = "";
    if (v.kind === "update") {
      if (v.status === "PROPUESTA" || v.status === "EN_REVISION" || v.status === "PENDIENTE_APROBACION") {
        text = "Esta versión es una propuesta y no trabajo en desarrollo. No se implementa hasta que el usuario la apruebe.";
      } else if (v.status === "BLOQUEADA") {
        text = "Esta versión está bloqueada. Consulta sus pendientes y dependencias antes de continuar.";
      } else if (v.status === "RECHAZADA" || v.status === "ARCHIVADA") {
        text = "Esta versión está cerrada (" + versionStatusInfo(v).label + "). Se conserva como antecedente y no contabiliza tareas pendientes.";
      }
    }
    el.innerHTML = text ? '<div class="update-note alert">' + esc(text) + "</div>" : "";
  }

  function sessionCardHtml(s, opts) {
    opts = opts || {};
    var isCurrent = s.id === meta.lastSessionId;
    var files = (s.files || []).map(function (f) { return "<li class=\"mono\">" + esc(f) + "</li>"; }).join("");
    var tests = (s.tests || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("");
    var versions = opts.showVersions
      ? sessionVersionLabels(s).map(function (v) {
          return '<button type="button" class="chip mono" data-select-version="' + esc(v.id) + '" title="Abrir versión ' + esc(v.displayVersion) + '">v' + esc(v.displayVersion) + " · " + esc(v.internalId) + "</button>";
        }).join("")
      : "";
    return '<div class="session' + (isCurrent ? " current" : "") + '">' +
      '<div class="session-top"><h3>' + esc(s.id) + " · " + esc(s.title || "Sesión") + "</h3>" +
      '<span class="date">' + esc(fmtDate(s.date)) + "</span></div>" +
      '<div class="chips" style="margin:7px 0">' + outcomeBadge(s.outcome) +
      (isCurrent ? '<span class="badge s-COMPLETADO">Última sesión</span>' : "") +
      versions +
      (s.document ? '<a class="chip" href="../' + esc(String(s.document).replace(/^docs\//, "")) + '" target="_blank" rel="noopener">Registro</a>' : "") +
      (s.tasks || []).map(function (id) {
        return '<button type="button" class="chip mono" data-focus-task="' + esc(id) + '" title="Abrir ' + esc(id) + '">' + esc(id) + "</button>";
      }).join("") + "</div>" +
      "<p>" + esc(s.summary || "") + "</p>" +
      '<div class="files">Agente: ' + esc(s.agent || "—") + " · Resultado: " + esc(outcomeInfo(s.outcome).label) + "</div>" +
      ((files || tests || s.notes)
        ? '<details><summary>Archivos, pruebas y notas</summary>' +
          (files ? "<h4 style=\"margin:8px 0 0;font-size:12px;color:var(--muted)\">Archivos</h4><ul>" + files + "</ul>" : "") +
          (tests ? "<h4 style=\"margin:8px 0 0;font-size:12px;color:var(--muted)\">Pruebas</h4><ul>" + tests + "</ul>" : "") +
          (s.notes ? '<p style="color:var(--muted)">' + esc(s.notes) + "</p>" : "") +
          "</details>"
        : "") +
    "</div>";
  }

  function renderVersionHistory(v) {
    var el = document.getElementById("version-history");
    if (!el) return;
    var list = versionSessions(v).slice().sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
    var implLog = v.kind === "update" ? ((v.update && v.update.implementationLog) || []) : [];
    var logHtml = implLog.length
      ? '<div class="card version-log"><h3>Registro de implementación de la actualización</h3><ul class="log-list">' +
        implLog.map(function (l) {
          var st = l.status && STATUS[l.status] ? statusBadge(l.status) + " " : "";
          return '<li class="log-item"><span class="mono">' + esc(l.sessionId || "—") + "</span> · " +
            esc(fmtDate(l.date)) + " · " + esc(l.agent || "") + " · " + st + esc(l.summary || "") +
            ((l.files || []).length ? '<div class="chips" style="margin-top:4px">' + l.files.map(function (f) { return '<span class="chip mono">' + esc(f) + "</span>"; }).join("") + "</div>" : "") +
            "</li>";
        }).join("") + "</ul></div>"
      : "";
    if (!list.length) {
      el.innerHTML = logHtml + '<div class="empty">No hay sesiones registradas directamente para esta versión.</div>';
      refreshScrollAreas();
      return;
    }
    var limit = 8;
    var shown = state.versionHistoryAll ? list : list.slice(0, limit);
    el.innerHTML = logHtml +
      '<div class="history">' + shown.map(function (s) { return sessionCardHtml(s, { showVersions: false }); }).join("") + "</div>" +
      (list.length > limit
        ? '<div class="history-more"><button type="button" class="btn ghost" data-version-history-toggle>' +
          (state.versionHistoryAll ? "Mostrar solo las últimas " + limit : "Mostrar todas (" + list.length + ")") +
          "</button></div>"
        : "");
    refreshScrollAreas();
  }

  function renderVersionPending(v) {
    var el = document.getElementById("version-pending");
    if (!el) return;
    var list = versionTaskList(v);
    var pending = list.filter(function (t) {
      return t.status === "BLOQUEADO" || t.status === "REQUIERE_DECISION" || t.status === "POSPUESTO" || pendingDecisionIds(t).length > 0;
    });
    var pendingDecisions = relatedDecisions(list).filter(function (d) { return d.status === "PENDIENTE"; });
    var rows = pending.map(function (t) {
      var extra = pendingDecisionIds(t).length ? " · Decisión: " + pendingDecisionIds(t).join(", ") : "";
      return '<div class="blocked-row">' +
        '<div class="title"><strong>' + esc(t.id) + " · " + esc(t.title) + "</strong><small>" + esc(t.technicalNotes || "Sin observaciones") + esc(extra) + "</small></div>" +
        '<div class="row-right">' + statusBadge(t.status) +
        '<button type="button" class="btn ghost small" data-focus-task="' + esc(t.id) + '">Abrir</button></div>' +
        "</div>";
    }).join("");
    var decisions = pendingDecisions.map(function (d) {
      return '<div class="blocked-row"><div class="title"><strong>' + esc(d.id) + " · " + esc(d.title) + "</strong><small>" + esc(d.recommendation || "") + "</small></div>" +
        '<div class="row-right">' + decisionBadge(d.status) + "</div></div>";
    }).join("");
    el.innerHTML = (rows || decisions)
      ? rows + decisions
      : '<div class="empty">No hay pendientes propios de esta versión.</div>';
  }

  function renderVersionDetails(v) {
    var el = document.getElementById("version-details");
    if (!el) return;
    if (v.kind === "base") {
      el.innerHTML = '<details class="card version-details">' +
        "<summary>Ficha del plan inicial</summary>" +
        '<div class="version-details-body">' +
          '<p class="hint">Plan histórico. No se reabre; las correcciones y mejoras posteriores se registran como actualizaciones.</p>' +
          '<div class="meta-grid">' +
            '<div class="meta-block"><h4>Etapas</h4><p style="margin:0;color:var(--muted);font-size:13px">' + stages.length + " etapas (S0–S11)</p></div>" +
            '<div class="meta-block"><h4>Tareas</h4><p style="margin:0;color:var(--muted);font-size:13px">' + tasks.length + " tareas registradas</p></div>" +
            '<div class="meta-block" style="grid-column:1/-1"><h4>Definición de progreso</h4><p style="margin:0;color:var(--muted);font-size:13px">' + esc(meta.progressDefinition || MISSING) + "</p></div>" +
          "</div>" +
        "</div>" +
      "</details>";
      return;
    }
    var u = v.update;
    var approval = u.approval || {};
    var systems = (u.affectedSystems || []).map(function (id) {
      var s = systemById[id];
      return '<span class="chip">' + esc(id) + (s ? " · " + esc(s.name) : " · no existe") + "</span>";
    }).join("") || '<span class="chip">Sin sistemas registrados</span>';
    var features = (u.affectedFeatures || []).map(function (id) {
      var f = featureById[id];
      return '<span class="chip">' + esc(id) + (f ? " · " + esc(f.name) : " · no existe") + "</span>";
    }).join("") || '<span class="chip">Sin funcionalidades registradas</span>';
    var stagesRef = (u.relatedStages || []).map(function (id) {
      var s = stageById[id];
      return '<span class="chip">' + esc(id) + (s ? " · " + esc(s.name) : " · no existe") + "</span>";
    }).join("") || '<span class="chip">Ninguna</span>';
    var tasksRef = (u.relatedTasks || []).map(function (id) {
      return '<button type="button" class="chip mono" data-focus-task="' + esc(id) + '" title="Abrir tarea histórica ' + esc(id) + '">' + esc(id) + "</button>";
    }).join("") || '<span class="chip">Ninguna</span>';
    var updatesRef = (u.relatedUpdates || []).map(function (id) {
      return '<button type="button" class="chip mono" data-select-version="' + esc(id) + '" title="Abrir ' + esc(id) + '">' + esc(id) + "</button>";
    }).join("") || '<span class="chip">Ninguna</span>';
    var deps = (u.dependencies || []).map(function (id) {
      var d = updateById[id];
      return '<span class="chip ' + (d && (d.status === "COMPLETADA" || d.status === "APROBADA") ? "ok" : "no") + '">' + esc(id) +
        (d ? " · " + esc(d.name) + " · " + esc(updateStatusInfo(d.status).label) : " · no existe") + "</span>";
    }).join("") || '<span class="chip ok">Sin dependencias</span>';
    var acceptance = (u.acceptanceCriteria || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("");
    var observations = (u.observations || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("");
    var refinements = u.refinements || [];
    var appliedRefinements = refinements.filter(function (r) { return r.status === "APLICADO"; });
    var lastRefinement = appliedRefinements.length ? appliedRefinements[appliedRefinements.length - 1] : null;
    var refinementsHtml = refinements.length
      ? '<div class="meta-block" style="grid-column:1/-1"><h4>Refinamientos del plan · ' +
        esc(String(refinements.length)) + '</h4><p style="margin:0 0 6px;color:var(--muted);font-size:13px">' +
        (lastRefinement
          ? "Último cambio aplicado: " + esc(lastRefinement.id) + " · " + esc(lastRefinement.summary || "")
          : "Sin cambios aplicados todavía.") + "</p>" +
        '<ul>' + refinements.map(function (r) {
          return "<li><strong>" + esc(r.id) + "</strong> · " + esc(r.status || "") +
            (r.quote ? " · «" + esc(r.quote) + "»" : "") + "</li>";
        }).join("") + "</ul></div>"
      : "";
    var exports = (u.reviewExports || []).map(function (x) {
      return '<span class="chip">' + esc(x.name || x.id || "Expediente") + " · " + esc(fmtDateShort(x.date)) + "</span>";
    }).join("") || '<span class="chip">Ninguno persistido. La exportación se descarga desde el navegador.</span>';
    var docHref = u.document ? "../" + u.document.replace(/^docs\//, "") : "";
    el.innerHTML = '<details class="card version-details">' +
      "<summary>Ficha completa de la actualización</summary>" +
      '<div class="version-details-body">' +
        '<div class="meta-grid">' +
          '<div class="meta-block"><h4>Aprobación</h4><p style="margin:0;color:var(--muted);font-size:13px">' +
            (approval.status === "APROBADA" && approval.explicit === true
              ? "Aprobación explícita de " + esc(approval.approvedBy || "—") + " · " + esc(fmtDate(approval.approvedAt)) +
                (approval.basis ? " · " + esc(approval.basis) : "") +
                (approval.evidence ? " · Evidencia: «" + esc(approval.evidence) + "»" : "")
              : (approval.status !== "APROBADA"
                ? "Propuesta registrada · aprobación pendiente. No se implementa hasta que el usuario la autorice explícitamente."
                : (approval.legacy
                  ? "Actualización histórica regularizada como legado; no se reescribe su aprobación."
                  : "Aprobación registrada sin evidencia explícita; revisa el tracker."))) + "</p></div>" +
          '<div class="meta-block"><h4>Tipo, prioridad y fechas</h4><p style="margin:0;color:var(--muted);font-size:13px">' +
            esc(updateTypeLabel(u.changeType)) + " · " + esc(PRIORITY_LABEL[u.priority] || u.priority || "—") +
            " · Creada " + esc(fmtDate(u.createdAt)) + " · Actualizada " + esc(fmtDate(u.updatedAt)) + "</p></div>" +
          '<div class="meta-block"><h4>Sistemas afectados</h4><div class="chips">' + systems + "</div></div>" +
          '<div class="meta-block"><h4>Funcionalidades relacionadas</h4><div class="chips">' + features + "</div></div>" +
          '<div class="meta-block"><h4>Etapas históricas relacionadas</h4><div class="chips">' + stagesRef + "</div></div>" +
          '<div class="meta-block"><h4>Tareas históricas relacionadas</h4><div class="chips">' + tasksRef + "</div></div>" +
          '<div class="meta-block"><h4>Actualizaciones relacionadas</h4><div class="chips">' + updatesRef + "</div></div>" +
          '<div class="meta-block"><h4>Dependencias</h4><div class="chips">' + deps + "</div></div>" +
          '<div class="meta-block" style="grid-column:1/-1"><h4>Documento</h4><p style="margin:0;color:var(--muted);font-size:13px">' +
            (docHref ? '<a href="' + esc(docHref) + '" target="_blank" rel="noopener">' + esc(u.document) + "</a>" : MISSING) + "</p></div>" +
        "</div>" +
        '<div class="meta-grid" style="margin-top:12px">' +
          '<div class="meta-block"><h4>Criterios de aceptación</h4><ul>' + (acceptance || "<li>Sin criterios registrados.</li>") + "</ul></div>" +
          '<div class="meta-block"><h4>Observaciones</h4><ul>' + (observations || "<li>Sin observaciones.</li>") + "</ul></div>" +
        "</div>" +
        refinementsHtml +
        '<div class="meta-block" style="margin-top:12px"><h4>Expedientes de revisión</h4><div class="chips">' + exports + "</div></div>" +
      "</div>" +
    "</details>";
  }

  function renderVersionContent() {
    var v = selectedVersion();
    var hint = document.getElementById("version-content-hint");
    if (hint) hint.textContent = "Solo se muestra la versión seleccionada · v" + v.displayVersion + " · " + v.internalId;
    renderVersionHero(v);
    renderVersionAlert(v);
    renderVersionProgress(v);
    renderVersionGroups(v);
    populateFilters();
    restoreFilters();
    renderTasks();
    renderVersionHistory(v);
    renderVersionPending(v);
    renderVersionDetails(v);
  }

  function renderPendingApprovals() {
    var el = document.getElementById("pending-approvals");
    if (!el) return;
    var list = updates.filter(function (u) {
      return u.status === "PROPUESTA" || u.status === "EN_REVISION" || u.status === "PENDIENTE_APROBACION";
    });
    if (!list.length) {
      el.innerHTML = '<div class="empty">No hay actualizaciones pendientes de aprobación.</div>';
      refreshScrollAreas();
      return;
    }
    el.innerHTML = list.map(function (u) {
      var p = updateProgress(u);
      return '<div class="blocked-row">' +
        '<div class="title"><strong>v' + esc(u.displayVersion || fallbackDisplayVersion(u)) + " · " + esc(u.id) + " · " + esc(u.name) + "</strong><small>" +
          esc(updateStatusInfo(u.status).label) + " · " + esc(updateTypeLabel(u.changeType)) + " · " + p.done + "/" + p.total + " tareas de implementación</small></div>" +
        '<div class="row-right">' + updateStatusBadge(u.status) +
        '<button type="button" class="btn ghost small" data-select-version="' + esc(u.id) + '">Abrir versión</button></div>' +
        "</div>";
    }).join("");
    refreshScrollAreas();
  }

  function renderGlobalHistory() {
    var el = document.getElementById("global-history-list");
    if (!el) return;
    var sorted = sessions.slice().sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    }).slice(0, 6);
    el.innerHTML = sorted.length
      ? sorted.map(function (s) { return sessionCardHtml(s, { showVersions: true }); }).join("")
      : '<div class="empty">No hay sesiones registradas.</div>';
    refreshScrollAreas();
  }

  function auditFindingLabel(status) {
    return ({
      DETECTADO: "Detectado",
      EN_ANALISIS: "En análisis",
      RESUELTO: "Resuelto",
      APLAZADO: "Aplazado",
      CONVERTIDO_EN_UPD: "Convertido en UPD"
    })[status] || status || "—";
  }

  function auditDocHref(path) {
    var value = String(path || "");
    if (value.indexOf("docs/audits/") !== 0 || value.split("/").indexOf("..") !== -1) return "";
    return "../" + value.slice(5);
  }

  function renderAudits() {
    var el = document.getElementById("audits-list");
    if (!el) return;
    var summaryEl = document.getElementById("audit-results-summary");
    var filterEl = document.getElementById("audit-finding-filter");
    var filter = filterEl ? filterEl.value : "ALL";
    var ordered = audits.slice().sort(function (a, b) {
      return String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || ""));
    });
    if (!ordered.length) {
      el.innerHTML = '<div class="empty">No hay auditorías registradas.</div>';
      if (summaryEl) summaryEl.textContent = "No hay auditorías registradas.";
      refreshScrollAreas();
      return;
    }
    var summary = DERIVED && DERIVED.auditorias;
    var activeCount = summary && Array.isArray(summary.activas)
      ? summary.activas.length
      : ordered.filter(function (audit) { return audit.status === "EN_PROGRESO"; }).length;
    var pendingCount = summary && typeof summary.hallazgosPendientes === "number"
      ? summary.hallazgosPendientes
      : ordered.reduce(function (sum, audit) {
        return sum + (audit.findings || []).filter(function (finding) {
          return finding.status === "DETECTADO" || finding.status === "EN_ANALISIS";
        }).length;
      }, 0);
    if (summaryEl) {
      summaryEl.textContent = "Auditorías en curso: " + activeCount +
        " · Hallazgos pendientes: " + pendingCount +
        " · Informes: " + ordered.length +
        (filter === "ALL" ? "" : " · Filtro: " + auditFindingLabel(filter));
    }
    el.innerHTML = ordered.map(function (audit) {
      var findings = audit.findings || [];
      if (filter !== "ALL") findings = findings.filter(function (finding) { return finding.status === filter; });
      var cycles = (audit.cycles || []).slice().reverse().slice(0, 3);
      var cycleMarkup = cycles.length
        ? '<ul class="audit-cycles">' + cycles.map(function (cycle) {
          return '<li><span class="mono">' + esc(cycle.id || "Ciclo") + '</span> · ' + esc(cycle.summary || "") +
            (cycle.sessionId ? ' <small>Sesión ' + esc(cycle.sessionId) + '</small>' : "") + '</li>';
        }).join("") + "</ul>"
        : '<p class="audit-muted">Todavía no hay ciclos registrados.</p>';
      var findingsMarkup = findings.length
        ? '<ul class="audit-findings">' + findings.map(function (finding) {
          var evidence = (finding.evidence || []).slice(-1)[0] || "";
          return '<li><div class="audit-finding-head"><strong>' + esc(finding.title || finding.id) +
            '</strong><span class="audit-finding-state state-' + esc(finding.status || "unknown") + '">' +
            esc(auditFindingLabel(finding.status)) + '</span></div><p>' + esc(finding.description || "") +
            (evidence ? '<small> Evidencia: ' + esc(evidence) + '</small>' : "") + '</p></li>';
        }).join("") + "</ul>"
        : '<div class="empty compact">' + (filter === "ALL" ? "Sin hallazgos registrados." : "No hay hallazgos con este filtro.") + "</div>";
      var href = auditDocHref(audit.document);
      var report = href ? '<a class="audit-report" href="' + esc(href) + '">Abrir informe <span aria-hidden="true">↗</span></a>' : "";
      return '<article class="audit-card"><header class="audit-card-head"><div><span class="mono audit-id">' +
        esc(audit.id) + '</span><h3>' + esc(audit.name || "Auditoría") + '</h3></div><span class="audit-status audit-' +
        esc(audit.status || "unknown") + '">' + esc(audit.status === "EN_PROGRESO" ? "En curso" : audit.status === "COMPLETADA" ? "Completada" : "Aplazada") +
        '</span></header><p class="audit-objective">' + esc(audit.objective || "") + '</p><p class="audit-scope"><strong>Alcance autorizado:</strong> ' +
        esc(audit.scope || "") + '</p><div class="audit-meta"><span>' + (audit.cycles || []).length + ' ciclo(s)</span><span>' +
        findings.length + ' hallazgo(s) visibles</span>' + report + '</div><h4>Ciclos recientes</h4>' + cycleMarkup +
        '<h4>Hallazgos</h4>' + findingsMarkup + '</article>';
    }).join("");
    refreshScrollAreas();
  }

  function renderGlobalSections() {
    renderSummary();
    renderDistribution();
    renderCurrent();
    renderVerification();
    renderPendingApprovals();
    renderAudits();
    renderDecisions();
    renderGlobalHistory();
    renderRules();
  }

  function setSelectValue(el, value, fallback) {
    if (!el) return;
    el.value = value;
    if (el.value !== value) el.value = fallback;
  }

  function populateFilters() {
    var v = selectedVersion();
    var list = versionTaskList(v);
    var c = {};
    list.forEach(function (t) { c[t.status] = (c[t.status] || 0) + 1; });
    var statusSel = document.getElementById("status-filter");
    statusSel.innerHTML = '<option value="ALL">Todos los estados (' + list.length + ")</option>" +
      STATUS_ORDER.map(function (k) {
        return '<option value="' + k + '">' + esc(STATUS[k].label) + " (" + (c[k] || 0) + ")</option>";
      }).join("");

    var stageSel = document.getElementById("stage-filter");
    var groups = versionGroupList(v);
    var groupCounts = {};
    list.forEach(function (t) {
      var group = versionGroupForTask(v, t.id);
      if (group) groupCounts[group.id] = (groupCounts[group.id] || 0) + 1;
    });
    if (groups.length) {
      stageSel.disabled = false;
      stageSel.innerHTML = '<option value="ALL">' + (v.kind === "base" ? "Todas las etapas" : "Todos los grupos") + " (" + list.length + ")</option>" +
        groups.map(function (group) {
          return '<option value="' + esc(group.id) + '">' + esc(group.id) + " · " + esc(group.name) + " (" + (groupCounts[group.id] || 0) + ")</option>";
        }).join("");
    } else {
      stageSel.disabled = true;
      stageSel.innerHTML = '<option value="ALL">Sin etapas o grupos propios</option>';
    }

    var prioSel = document.getElementById("priority-filter");
    var priorityCounts = {};
    list.forEach(function (t) { if (t.priority) priorityCounts[t.priority] = (priorityCounts[t.priority] || 0) + 1; });
    var priorities = Object.keys(priorityCounts).sort(function (a, b) {
      return (PRIORITY_ORDER[a] === undefined ? 99 : PRIORITY_ORDER[a]) - (PRIORITY_ORDER[b] === undefined ? 99 : PRIORITY_ORDER[b]);
    });
    prioSel.innerHTML = '<option value="ALL">Todas las prioridades</option>' +
      priorities.map(function (p) {
        return '<option value="' + esc(p) + '">' + esc(PRIORITY_LABEL[p] || p) + " (" + priorityCounts[p] + ")</option>";
      }).join("");
  }

  function restoreFilters() {
    var v = selectedVersion();
    var groups = versionGroupList(v);
    if (!groups.length) {
      state.stage = "ALL";
    } else if (state.stage !== "ALL" && !groups.some(function (g) { return g.id === state.stage; })) {
      state.stage = "ALL";
    }
    document.getElementById("search").value = state.search || "";
    setSelectValue(document.getElementById("status-filter"), state.status || "ALL", "ALL");
    var stageSel = document.getElementById("stage-filter");
    if (stageSel) {
      stageSel.disabled = !groups.length;
      setSelectValue(stageSel, state.stage || "ALL", "ALL");
    }
    setSelectValue(document.getElementById("priority-filter"), state.priority || "ALL", "ALL");
    setSelectValue(document.getElementById("sort-filter"), state.sort || "stage", "stage");
    var group = document.getElementById("group-toggle");
    if (group) {
      group.disabled = !groups.length;
      group.checked = groups.length > 0 && state.groupByStage !== false;
    }
  }

  function filterTasks() {
    var v = selectedVersion();
    var q = (state.search || "").trim().toLowerCase();
    var tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    return versionTaskList(v).filter(function (t) {
      if (state.status !== "ALL" && t.status !== state.status) return false;
      if (state.stage !== "ALL") {
        var group = versionGroupForTask(v, t.id);
        if (!group || group.id !== state.stage) return false;
      }
      if (state.priority !== "ALL" && t.priority !== state.priority) return false;
      if (!tokens.length) return true;
      var hay = [
        t.id, t.title, t.description, t.stageId, t.updateId, taskContextLabel(t, v),
        t.status, t.priority, t.category, t.createdAt, t.updatedAt,
        (t.files || []).join(" "),
        (t.contextFiles || []).join(" "),
        (t.contextDocs || []).join(" "),
        (t.artifacts || []).join(" "),
        (t.acceptanceCriteria || []).join(" "),
        (t.tests || []).join(" "),
        (t.technicalNotes || ""),
        (t.dependencies || []).map(function (id) {
          var d = taskById[id];
          return id + " " + (d ? d.title : "");
        }).join(" "),
        (t.decisionIds || []).map(function (id) {
          var d = decisionById[id];
          return id + " " + (d ? d.title : "");
        }).join(" ")
      ].join(" ").toLowerCase();
      return tokens.every(function (token) { return hay.indexOf(token) !== -1; });
    });
  }

  function sortTasks(list) {
    var v = selectedVersion();
    var groups = versionGroupList(v);
    var groupOrder = {};
    groups.forEach(function (g, i) { groupOrder[g.id] = i; });
    list.sort(function (a, b) {
      if (state.sort === "id") return natCompare(a.id, b.id);
      if (state.sort === "priority") {
        var pa = PRIORITY_ORDER[a.priority] === undefined ? 99 : PRIORITY_ORDER[a.priority];
        var pb = PRIORITY_ORDER[b.priority] === undefined ? 99 : PRIORITY_ORDER[b.priority];
        return pa !== pb ? pa - pb : natCompare(a.id, b.id);
      }
      if (state.sort === "status") {
        var sa = STATUS_ORDER.indexOf(a.status);
        var sb = STATUS_ORDER.indexOf(b.status);
        if (sa < 0) sa = 99;
        if (sb < 0) sb = 99;
        return sa !== sb ? sa - sb : natCompare(a.id, b.id);
      }
      if (state.sort === "updated") {
        var ua = String(a.updatedAt || "");
        var ub = String(b.updatedAt || "");
        if (ua !== ub) return ub.localeCompare(ua);
        return natCompare(a.id, b.id);
      }
      var ga = versionGroupForTask(v, a.id);
      var gb = versionGroupForTask(v, b.id);
      var oa = ga && groupOrder[ga.id] !== undefined ? groupOrder[ga.id] : 99;
      var ob = gb && groupOrder[gb.id] !== undefined ? groupOrder[gb.id] : 99;
      return oa !== ob ? oa - ob : natCompare(a.id, b.id);
    });
    return list;
  }

  // Recursos visuales por subtarea (T40): datos en resources.js (mismo directorio).
  // Tipos: image (miniatura -> lightbox), proposal (enlace al tablero), link.
  function giBase() {
    return (typeof window !== "undefined" && window.GI_BASE) ? window.GI_BASE : "../../";
  }
  function proposalById(id) {
    var list = (typeof window !== "undefined" && window.GI_PROPOSALS) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }
  // Montaje diferido: las miniaturas se insertan solo al expandir la subtarea,
  // así el panel no descarga las ~15 MB de imágenes al abrirse.
  function resourcesMountHtml(t) {
    var map = (typeof window !== "undefined" && window.GI_RESOURCES) || null;
    if (!map) return "";
    var list = map[t.id];
    if (!list || !list.length) return "";
    return '<div class="res-row res-lazy" data-res-task="' + esc(t.id) + '"><span class="res-hint">' +
      list.length + " recursos visuales · se cargan al expandir la tarea</span></div>";
  }
  function fillResMount(mount) {
    if (!mount || mount.getAttribute("data-loaded") === "1") return;
    if (typeof mount.replaceWith !== "function") return;
    var map = (typeof window !== "undefined" && window.GI_RESOURCES) || null;
    var id = mount.getAttribute("data-res-task");
    var list = map && id ? map[id] : null;
    if (!list || !list.length) { mount.remove(); return; }
    var t = { id: id };
    var row = resourcesHtml(t);
    var holder = document.createElement("div");
    holder.innerHTML = row;
    var frag = document.createDocumentFragment();
    while (holder.firstChild) frag.appendChild(holder.firstChild);
    mount.replaceWith(frag);
  }
  function resourcesHtml(t) {
    var map = (typeof window !== "undefined" && window.GI_RESOURCES) || null;
    if (!map) return "";
    var list = map[t.id];
    if (!list || !list.length) return "";
    var BASE = giBase();
    var chips = list.map(function (r) {
      if (!r || !r.type) return "";
      if (r.type === "image") {
        var src = BASE + r.src;
        return '<button type="button" class="res-item" data-res-src="' + esc(src) + '" data-res-cap="' + esc(r.caption || "") + '" title="' + esc(r.caption || "") + '">' +
          '<img src="' + esc(src) + '" alt="' + esc(r.caption || "") + '">' +
          (r.tag ? '<span class="res-tag">' + esc(r.tag) + "</span>" : "") +
          '<span class="res-cap">' + esc(r.caption || "") + "</span>" +
        "</button>";
      }
      if (r.type === "proposal") {
        var p = proposalById(r.id);
        if (!p) return "";
        return '<a class="res-item res-proposal" href="#propuesta-' + esc(p.id) +
          '" title="Ver en el tablero: ' + esc(p.title) + '">' +
          '<span class="res-plate">' + (window.GI_proposalSvg ? window.GI_proposalSvg(p, { size: 46 }) : "") + "</span>" +
          '<span class="res-tag">PROPUESTA</span>' +
          '<span class="res-cap">' + esc(p.title) + "</span>" +
        "</a>";
      }
      if (r.type === "link") {
        var href = String(r.href).charAt(0) === "#" ? String(r.href) : BASE + r.href;
        return '<a class="res-item res-link" href="' + esc(href) + '">' +
          '<span class="res-link-mark" aria-hidden="true">&rarr;</span>' +
          (r.tag ? '<span class="res-tag">' + esc(r.tag) + "</span>" : "") +
          '<span class="res-cap">' + esc(r.caption || "") + "</span>" +
        "</a>";
      }
      return "";
    }).join("");
    if (!chips) return "";
    return '<div class="res-row" data-res-scope>' + chips +
      '<a class="res-more" href="#tablero">Tablero completo &rarr;</a>' +
    "</div>";
  }

  // Lightbox propio para los recursos de las subtareas y la galería (T40).
  var resLightboxState = { list: [], index: -1, lastFocus: null, scope: null };
  function resLightboxEl() {
    return document.getElementById("res-lightbox");
  }
  function collectResImages(scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll("[data-res-src]"));
  }
  function openResLightbox(src, scope) {
    var lb = resLightboxEl();
    if (!lb) return;
    var items = collectResImages(scope);
    if (!items.length) items = collectResImages(null);
    var idx = -1;
    for (var i = 0; i < items.length; i++) {
      if (items[i].getAttribute("data-res-src") === src) { idx = i; break; }
    }
    resLightboxState.list = items;
    resLightboxState.index = idx;
    resLightboxState.scope = scope || null;
    resLightboxState.lastFocus = (typeof document !== "undefined" && document.activeElement) || null;
    updateResLightbox();
    lb.hidden = false;
    document.body.style.overflow = "hidden";
    var closeBtn = document.getElementById("res-lb-close");
    if (closeBtn && closeBtn.focus) closeBtn.focus();
  }
  function updateResLightbox() {
    var lb = resLightboxEl();
    if (!lb) return;
    var img = lb.querySelector("#res-lb-img");
    var cap = lb.querySelector("#res-lb-cap");
    var cur = resLightboxState.list[resLightboxState.index];
    if (!cur) return;
    var src = cur.getAttribute("data-res-src");
    var caption = cur.getAttribute("data-res-cap") || "";
    if (img) { img.src = src; img.alt = caption; }
    if (cap) cap.textContent = caption + "  ·  " + (resLightboxState.index + 1) + " / " + resLightboxState.list.length;
  }
  function stepResLightbox(delta) {
    if (resLightboxState.index < 0) return;
    var n = resLightboxState.list.length;
    resLightboxState.index = ((resLightboxState.index + delta) % n + n) % n;
    updateResLightbox();
  }
  function closeResLightbox() {
    var lb = resLightboxEl();
    if (!lb || lb.hidden) return;
    lb.hidden = true;
    document.body.style.overflow = "";
    var back = resLightboxState.lastFocus;
    if (back && back.focus) {
      try { back.focus(); } catch (e) { /* foco perdido: no crítico */ }
    }
  }
  function resLightboxOpen() {
    var lb = resLightboxEl();
    return !!lb && !lb.hidden;
  }

  // ============ Tablero de propuestas y referencias (UPD-015-T40) ============
  // Todo el tablero vive dentro del panel: propuestas votables, capturas del
  // APK, icono, paleta y tipografía. Datos en resources.js (GI_*).
  var boardVotes = (window.GI_loadVotes ? window.GI_loadVotes() : {});
  var boardCat = "all";
  var boardState = "all";
  var boardSaveTimer = null;
  var boardSync = "unknown"; // file | pending | local | ok | error

  // El servidor (tools/panel_serve.py) expone ../../api/veredictos → docs/dashboard/veredictos.json;
  // por file:// no existe, y los votos viven en localStorage.
  function baHttpMode() {
    try { return /^https?:$/.test(window.location.protocol); } catch (e) { return false; }
  }
  function baVeredictosUrl() {
    return giBase() + "api/veredictos";
  }
  function baServerDocument() {
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      veredictos: boardVotes
    };
  }
  function setBaSync(status) {
    boardSync = status;
    var el = document.getElementById("board-sync");
    if (!el) return;
    var model = {
      file:    { text: "votos: solo navegador", cls: "", title: "file://: los votos viven en este navegador (localStorage gi-propuestas-v1). Con tools/panel_serve.py se escriben en docs/dashboard/veredictos.json" },
      pending: { text: "votos → archivo…", cls: "", title: "Enviando votos a docs/dashboard/veredictos.json" },
      local:   { text: "votos: solo navegador", cls: "is-warn", title: "El servidor no responde en ../../api/veredictos (¿otro http.server?); los votos siguen guardados en localStorage" },
      ok:      { text: "votos → veredictos.json ✓", cls: "is-ok", title: "Cada voto se escribe en docs/dashboard/veredictos.json (legible por el agente)" },
      error:   { text: "votos: no se pudo escribir", cls: "is-warn", title: "El archivo no es escribible; los votos siguen en localStorage" }
    }[status] || {};
    el.textContent = model.text || "";
    el.title = model.title || "";
    el.classList.toggle("is-warn", model.cls === "is-warn");
    el.classList.toggle("is-ok", model.cls === "is-ok");
  }
  function baLoadFromServer() {
    if (!baHttpMode()) { setBaSync("file"); return Promise.resolve(false); }
    return fetch(baVeredictosUrl(), { cache: "no-store" }).then(function (r) {
      if (r.status === 404) {
        // panel_serve responde 404 en JSON cuando el archivo aún no existe;
        // un http.server plano responde HTML → no hay escritura de archivo.
        return r.json().then(function (doc) {
          setBaSync(doc && typeof doc.error === "string" ? "ok" : "local");
          return false;
        }, function () { setBaSync("local"); return false; });
      }
      if (!r.ok) { setBaSync("local"); return false; }
      return r.json().then(function (doc) {
        if (!doc || doc.version !== 1 || typeof doc.veredictos !== "object") { setBaSync("local"); return false; }
        boardVotes = doc.veredictos;
        try { window.localStorage.setItem(window.GI_VOTE_KEY, JSON.stringify(boardVotes)); } catch (e) { /* sin persistencia local */ }
        setBaSync("ok");
        return true;
      });
    }).catch(function () { setBaSync("local"); return false; });
  }
  function baPersist() {
    try { window.localStorage.setItem(window.GI_VOTE_KEY, JSON.stringify(boardVotes)); } catch (e) { /* sin persistencia local */ }
    if (!baHttpMode()) { setBaSync("file"); return; }
    setBaSync("pending");
    if (boardSaveTimer) clearTimeout(boardSaveTimer);
    boardSaveTimer = setTimeout(function () {
      fetch(baVeredictosUrl(), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(baServerDocument())
      }).then(function (r) { setBaSync(r.ok ? "ok" : "error"); })
        .catch(function () { setBaSync("error"); });
    }, 250);
  }
  function baReset() {
    boardVotes = {};
    try { window.localStorage.setItem(window.GI_VOTE_KEY, JSON.stringify(boardVotes)); } catch (e) { /* sin persistencia local */ }
    if (!baHttpMode()) {
      baRenderAll();
      toast("Votos reiniciados en este navegador");
      setBaSync("file");
      return;
    }
    fetch(baVeredictosUrl(), { method: "DELETE" }).then(function (r) {
      baRenderAll();
      toast(r.ok ? "Votos y archivo reiniciados" : "Votos borrados; el archivo no se pudo reiniciar");
      setBaSync(r.ok ? "ok" : "error");
    }).catch(function () {
      baRenderAll();
      toast("Votos borrados; el servidor no responde (localStorage limpio)");
      setBaSync("local");
    });
  }

  function baCounts() {
    var a = 0, r = 0, p = 0;
    (window.GI_PROPOSALS || []).forEach(function (pr) {
      var s = window.GI_voteOf ? window.GI_voteOf(boardVotes, pr.id) : "pendiente";
      if (s === "aprobada") a++; else if (s === "rechazada") r++; else p++;
    });
    return { aprobada: a, rechazada: r, pendiente: p };
  }
  function baRenderSummary() {
    var el = document.getElementById("board-summary");
    if (!el) return;
    var c = baCounts();
    el.innerHTML =
      '<span class="chip">Aprobadas <b>' + c.aprobada + '</b></span>' +
      '<span class="chip">Rechazadas <b>' + c.rechazada + '</b></span>' +
      '<span class="chip">Pendientes <b>' + c.pendiente + '</b></span>' +
      '<span class="chip mono">Total ' + (window.GI_PROPOSALS || []).length + '</span>';
  }
  function baRenderFilters() {
    var el = document.getElementById("board-filters");
    if (!el) return;
    var catChips = [["all", "Todas"]].concat(window.GI_PROPOSAL_CATS || []).map(function (c) {
      return '<button type="button" class="fchip' + (boardCat === c[0] ? " on" : "") + '" data-cat="' + esc(c[0]) + '">' + esc(c[1]) + "</button>";
    }).join("");
    var stateChips = [["all", "Todos los estados"], ["pendiente", "Pendientes"], ["aprobada", "Aprobadas"], ["rechazada", "Rechazadas"]].map(function (c) {
      return '<button type="button" class="fchip' + (boardState === c[0] ? " on" : "") + '" data-state="' + esc(c[0]) + '">' + esc(c[1]) + "</button>";
    }).join("");
    el.innerHTML = '<span class="f-label">Categoría</span>' + catChips +
      '<span class="f-label" style="margin-left:10px">Estado</span>' + stateChips;
  }
  function baVisible() {
    return (window.GI_PROPOSALS || []).filter(function (p) {
      if (boardCat !== "all" && p.cat !== boardCat) return false;
      if (boardState !== "all" && (window.GI_voteOf ? window.GI_voteOf(boardVotes, p.id) : "pendiente") !== boardState) return false;
      return true;
    });
  }
  function baRenderProposals() {
    var el = document.getElementById("board-prop-grid");
    if (!el) return;
    var list = baVisible();
    el.innerHTML = list.map(function (p) {
      var state = window.GI_voteOf ? window.GI_voteOf(boardVotes, p.id) : "pendiente";
      var note = window.GI_noteOf ? window.GI_noteOf(boardVotes, p.id) : "";
      return '<article class="prop-card' + (state !== "pendiente" ? " is-" + state : "") + '" id="propuesta-' + esc(p.id) + '" data-id="' + esc(p.id) + '">' +
        '<div class="prop-plate">' + (window.GI_proposalSvg ? window.GI_proposalSvg(p, { size: 86 }) : "") + "</div>" +
        '<div class="prop-body">' +
          '<div class="prop-row"><span class="prop-title">' + esc(p.title) + '</span><span class="prop-id">' + esc(p.id) + "</span></div>" +
          '<div class="prop-target">' + esc(p.target) + ' · <span class="vote-state">' + esc(state) + "</span></div>" +
          '<p class="prop-why">' + esc(p.rationale) + "</p>" +
          '<input class="prop-note" type="text" placeholder="Nota para el agente…" value="' + esc(note) + '" aria-label="Nota para ' + esc(p.title) + '">' +
          '<div class="prop-foot">' +
            '<button type="button" class="vote-btn ok' + (state === "aprobada" ? " on" : "") + '" data-vote="aprobada">APROBAR</button>' +
            '<button type="button" class="vote-btn no' + (state === "rechazada" ? " on" : "") + '" data-vote="rechazada">RECHAZAR</button>' +
          "</div>" +
        "</div>" +
      "</article>";
    }).join("");
    if (!list.length) el.innerHTML = '<p class="ba-empty">Ninguna propuesta coincide con el filtro.</p>';
  }
  function baRenderAll() {
    baRenderSummary();
    baRenderFilters();
    baRenderProposals();
  }
  function baSetVote(id, value) {
    var current = window.GI_voteOf ? window.GI_voteOf(boardVotes, id) : "pendiente";
    if (current === value) {
      if (boardVotes[id]) {
        delete boardVotes[id].s;
        if (!boardVotes[id].n) delete boardVotes[id];
      }
    } else {
      boardVotes[id] = boardVotes[id] || {};
      boardVotes[id].s = value;
    }
    baPersist();
    baRenderAll();
  }
  function baSetNote(id, note) {
    boardVotes[id] = boardVotes[id] || {};
    var trimmed = note.trim();
    if (trimmed) boardVotes[id].n = trimmed; else delete boardVotes[id].n;
    if (!boardVotes[id].s && !boardVotes[id].n) delete boardVotes[id];
    baPersist();
  }
  function baCopyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); resolve(); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }
  function baVerdictLines() {
    var c = baCounts();
    var lines = [
      "ASTEROIDES — veredictos de propuestas gráficas",
      "Fecha: " + new Date().toISOString().slice(0, 10) + " · Aprobadas " + c.aprobada + " · Rechazadas " + c.rechazada + " · Pendientes " + c.pendiente,
      "",
    ];
    (window.GI_PROPOSALS || []).forEach(function (p) {
      var s = window.GI_voteOf ? window.GI_voteOf(boardVotes, p.id) : "pendiente";
      var n = window.GI_noteOf ? window.GI_noteOf(boardVotes, p.id) : "";
      lines.push("[" + s.toUpperCase() + "] " + p.id + " · " + p.title + " — " + p.target + (n ? "\n    nota: " + n : ""));
    });
    return lines.join("\n");
  }
  function baInit() {
    var el = document.getElementById("board-prop-grid");
    if (!el) return; // el tablero no existe en esta página

    // Galería de capturas del APK (lightbox propio con ámbito [data-res-scope])
    var gridEl = document.getElementById("board-grid");
    if (gridEl) {
      var REF_DIR = giBase() + (window.GI_REFERENCE_DIR || "web/test/reference/");
      gridEl.innerHTML = (window.GI_REFERENCES || []).map(function (ref, i) {
        var file = ref[0], caption = ref[1];
        return '<button type="button" class="ba-card" data-res-src="' + esc(REF_DIR + file) + '" data-res-cap="' + esc(caption) + '" aria-label="' + esc(caption) + '">' +
          '<span class="ba-num">' + String(i + 1).padStart(2, "0") + "</span>" +
          '<span class="ba-thumb"><img loading="lazy" src="' + esc(REF_DIR + file) + '" alt="' + esc(caption) + '"></span>' +
          '<span class="ba-cap">' + esc(caption) + '</span>' +
          '<span class="ba-file">' + esc(file) + "</span>" +
        "</button>";
      }).join("");
    }

    // Icono T38
    var assetsEl = document.getElementById("board-assets");
    if (assetsEl) {
      assetsEl.innerHTML = (window.GI_ICON_ASSETS || []).map(function (a, i) {
        var big = i === 0, og = /og-image/.test(a[0]);
        return '<figure class="ba-asset' + (big ? " big" : "") + (og ? " og" : "") + '">' +
          '<img loading="lazy" src="' + esc(giBase() + a[0]) + '" alt="' + esc(a[1]) + '">' +
          '<figcaption>' + esc(a[1]) + "<span>" + esc(a[2]) + "</span></figcaption>" +
        "</figure>";
      }).join("");
    }

    // Paleta D-015
    var palEl = document.getElementById("board-palette");
    if (palEl) {
      palEl.innerHTML = (window.GI_PALETTE_GROUPS || []).map(function (group) {
        var swatches = group[1].map(function (e) {
          return '<button type="button" class="swatch" data-hex="' + esc(e[1]) + '" title="Copiar ' + esc(e[1]) + '">' +
            '<span class="chipcolor" style="background:' + esc(e[1]) + '"></span>' +
            '<span class="meta"><span class="name">' + esc(e[0]) + "</span>" +
            '<span class="hex">' + esc(e[1]) + "</span>" +
            '<span class="role">' + esc(e[2]) + "</span></span>" +
          "</button>";
        }).join("");
        return '<div class="pal-group"><h3>' + esc(group[0]) + '</h3><div class="swatches">' + swatches + "</div></div>";
      }).join("");
      palEl.addEventListener("click", function (ev) {
        var btn = closest(ev.target, ".swatch");
        if (!btn) return;
        var hex = btn.getAttribute("data-hex");
        baCopyText(hex).then(function () { toast("Hex copiado: " + hex); }).catch(function () { toast("No se pudo copiar " + hex); });
      });
    }

    // Tipografía
    var typeEl = document.getElementById("board-type");
    if (typeEl) {
      var familyFor = function (name) {
        if (/^lsans/i.test(name)) return "'Courier New', monospace";
        if (/^ui-monospace/i.test(name)) return "ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace";
        return "'Segoe UI', system-ui, -apple-system, sans-serif";
      };
      typeEl.innerHTML = (window.GI_TYPE_SPECIMENS || []).map(function (t) {
        var lines = t.sizes.map(function (s) {
          return '<div class="type-line" style="font-size:' + s.px + 'px"><small>' + esc(s.label) + "</small>" + esc(t.sample) + "</div>";
        }).join("");
        var family = String(t.name).split("·")[0].trim();
        return '<div class="type-card"><h4>' + esc(t.name) + "</h4><p>" + esc(t.role) +
          '</p><div style="font-family:' + esc(familyFor(family)) + '">' + lines + "</div></div>";
      }).join("");
    }

    // Interacciones del tablero de propuestas
    var filtersEl = document.getElementById("board-filters");
    if (filtersEl) {
      filtersEl.addEventListener("click", function (ev) {
        var chip = closest(ev.target, ".fchip");
        if (!chip) return;
        if (chip.hasAttribute("data-cat")) { boardCat = chip.getAttribute("data-cat"); }
        else if (chip.hasAttribute("data-state")) { boardState = chip.getAttribute("data-state"); }
        else return;
        baRenderFilters();
        baRenderProposals();
      });
    }
    el.addEventListener("click", function (ev) {
      var btn = closest(ev.target, ".vote-btn");
      if (!btn) return;
      var card = btn.closest(".prop-card");
      if (card) baSetVote(card.getAttribute("data-id"), btn.getAttribute("data-vote"));
    });
    el.addEventListener("input", function (ev) {
      var input = ev.target && ev.target.classList && ev.target.classList.contains("prop-note") ? ev.target : null;
      if (!input) return;
      var card = input.closest(".prop-card");
      if (card) baSetNote(card.getAttribute("data-id"), input.value);
    });
    var copyBtn = document.getElementById("board-copy");
    if (copyBtn) copyBtn.addEventListener("click", function () {
      baCopyText(baVerdictLines()).then(function () { toast("Veredictos copiados al portapapeles"); })
        .catch(function () { toast("No se pudo copiar; usa Descargar .txt"); });
    });
    var dlBtn = document.getElementById("board-download");
    if (dlBtn) dlBtn.addEventListener("click", function () {
      var blob = new Blob([baVerdictLines()], { type: "text/plain;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "asteroides-veredictos.txt";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
    var resetBtn = document.getElementById("board-reset");
    if (resetBtn) resetBtn.addEventListener("click", baReset);

    // Carga desde el servidor si existe (http) y re-renderiza con el archivo como fuente.
    setBaSync(baHttpMode() ? "pending" : "file");
    baRenderAll();
    // Salto en página al abrir con #tablero / #propuesta-<id> / …: los ids del
    // tablero se crean en JS tras el parseo; el salto nativo del navegador no llega.
    baLoadFromServer().then(function (changed) { if (changed) baRenderAll(); });
    try {
      var h = window.location && window.location.hash ? window.location.hash : "";
      if (/^#(tablero|propuestas|propuesta-|referencias|icono|paleta)/.test(h)) {
        var doJump = function () {
          try {
            var jumpTarget = document.querySelector(h);
            if (jumpTarget && jumpTarget.scrollIntoView) {
              jumpTarget.scrollIntoView({ block: "start", behavior: "instant" });
            }
          } catch (e) { /* no crítico */ }
        };
        // Dos pasadas: la reconstrucción asíncrona del panel puede ganar a la primera.
        window.requestAnimationFrame(doJump);
        setTimeout(doJump, 500);
      }
    } catch (e) { /* hash inválido: no crítico */ }
  }

  function taskHtml(t, v) {
    v = v || selectedVersion();
    var context = taskContextLabel(t, v);
    var open = state.open[t.id] ? " open" : "";
    var deps = t.dependencies || [];
    var depsDone = deps.filter(function (id) {
      var d = taskById[id];
      return d && d.status === "COMPLETADO";
    }).length;
    var depsText = deps.length ? depsDone + "/" + deps.length + " deps" : "sin deps";
    var evidenceCount = (t.evidence || []).length;
    var pending = pendingDecisionIds(t);
    var isNext = v.kind === "base" && meta.nextTaskId === t.id;

    var depChips = deps.map(function (id) {
      var d = taskById[id];
      var ok = d && d.status === "COMPLETADO";
      return '<span class="chip ' + (ok ? "ok" : "no") + '"><span class="mono">' + esc(id) + "</span>" +
        (d ? " · " + esc(d.title) : " · no existe") + "</span>";
    }).join("");
    if (!depChips) depChips = '<span class="chip ok">Sin dependencias</span>';

    var related = (t.relatedTaskIds || []).map(function (id) {
      var d = taskById[id];
      return '<button type="button" class="chip mono" data-focus-task="' + esc(id) + '" title="Abrir tarea histórica ' + esc(id) + '">' + esc(id) + "</button>" +
        (d ? '<span class="chip">' + esc(d.title) + "</span>" : "");
    }).join("") || '<span class="chip">Ninguna</span>';

    var decisionChips = (t.decisionIds || []).map(function (id) {
      var d = decisionById[id];
      return '<span class="chip">' + esc(id) + (d ? " · " + esc(DECISION_LABEL[d.status] || d.status) : " · no existe") + "</span>";
    }).join("");
    if (!decisionChips) decisionChips = '<span class="chip">Ninguna</span>';

    var acceptance = (t.acceptanceCriteria || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("");
    var tests = (t.tests || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("");
    var files = (t.files || []).map(function (x) { return '<span class="chip mono">' + esc(x) + "</span>"; }).join("");
    var contextFiles = (t.contextFiles || []).map(function (x) { return '<span class="chip mono">' + esc(x) + "</span>"; }).join("");
    var contextDocs = (t.contextDocs || []).map(function (x) { return '<span class="chip">' + esc(x) + "</span>"; }).join("");
    var artifacts = (t.artifacts || []).map(function (x) { return '<span class="chip mono">' + esc(x) + "</span>"; }).join("");
    var assignment = (t.assignedSessionId || t.assignedAt)
      ? '<div class="meta-block" style="grid-column:1/-1"><h4>Responsable de la tarea</h4><div class="chips">' +
        (t.assignedSessionId ? '<span class="chip mono">' + esc(t.assignedSessionId) + "</span>" : '<span class="chip">Sin sesión registrada</span>') +
        (t.assignedAt ? '<span class="chip">' + esc(fmtDate(t.assignedAt)) + "</span>" : "") + "</div></div>"
      : "";
    var resources = resourcesMountHtml(t);
    var contextChips = (contextFiles || contextDocs)
      ? (contextFiles ? "<div><strong>Código:</strong> " + contextFiles + "</div>" : "") +
        (contextDocs ? "<div><strong>Docs:</strong> " + contextDocs + "</div>" : "")
      : "";
    var evidence = (t.evidence || []).map(function (x) { return '<span class="chip">' + esc(x) + "</span>"; }).join("");
    var logs = (t.executionLog || []).map(function (l) {
      var st = l.status && STATUS[l.status] ? statusBadge(l.status) + " " : "";
      return '<li class="log-item"><span class="mono">' + esc(l.sessionId || "—") + "</span> · " +
        esc(fmtDate(l.date)) + " · " + esc(l.agent || "") + " · " + st + esc(l.summary || "") + "</li>";
    }).join("");

    return '<details class="task"' + open + ' id="task-' + esc(t.id) + '" data-task="' + esc(t.id) + '">' +
      "<summary>" +
        '<span class="task-id">' + esc(t.id) + "</span>" +
        '<span class="task-title"><strong>' + esc(t.title) + "</strong><small>" +
          esc(context) + " · " + esc(depsText) +
          (evidenceCount ? " · " + evidenceCount + " evidencia" + (evidenceCount === 1 ? "" : "s") : "") +
        "</small></span>" +
        '<span class="task-right">' +
          (isNext ? '<span class="badge s-LISTO">Siguiente</span>' : "") +
          statusBadge(t.status) +
          (pending.length ? '<span class="badge s-REQUIERE_DECISION">Decisión</span>' : "") +
          priorityChip(t.priority) +
          '<a class="task-link" href="#task-' + esc(t.id) + '" data-task-link="' + esc(t.id) + '" title="Enlace directo a ' + esc(t.id) + '">#</a>' +
        "</span>" +
      "</summary>" +
      '<div class="task-body">' +
        '<p class="desc">' + esc(t.description) + "</p>" +
        '<div class="meta-grid">' +
          '<div class="meta-block"><h4>Dependencias</h4><div class="chips">' + depChips + "</div></div>" +
          '<div class="meta-block"><h4>Tareas históricas relacionadas</h4><div class="chips">' + related + "</div></div>" +
          '<div class="meta-block"><h4>Decisiones</h4><div class="chips">' + decisionChips + "</div></div>" +
          '<div class="meta-block"><h4>Criterios de aceptación</h4><ul>' + (acceptance || "<li>Sin criterios registrados.</li>") + "</ul></div>" +
          '<div class="meta-block"><h4>Pruebas necesarias</h4><ul>' + (tests || "<li>Sin pruebas registradas.</li>") + "</ul></div>" +
          '<div class="meta-block" style="grid-column:1/-1"><h4>Archivos / sistemas</h4><div class="chips">' + (files || '<span class="chip">Sin archivos registrados</span>') + "</div></div>" +
          (contextChips ? '<div class="meta-block" style="grid-column:1/-1"><h4>Contexto previo</h4><div class="chips">' + contextChips + "</div></div>" : "") +
          (artifacts ? '<div class="meta-block" style="grid-column:1/-1"><h4>Artefactos de implementación</h4><div class="chips">' + artifacts + "</div></div>" : "") +
          assignment +
          (resources ? '<div class="meta-block" style="grid-column:1/-1"><h4>Recursos visuales</h4>' + resources + "</div>" : "") +
          '<div class="meta-block" style="grid-column:1/-1"><h4>Observaciones técnicas</h4><p style="margin:0;color:var(--muted);font-size:13px">' + esc(t.technicalNotes || "—") + "</p></div>" +
          '<div class="meta-block" style="grid-column:1/-1"><h4>Evidencias</h4><div class="chips">' + (evidence || '<span class="chip">Sin evidencias todavía</span>') + "</div></div>" +
          '<div class="meta-block" style="grid-column:1/-1"><h4>Registro de ejecución</h4><ul class="log-list">' + (logs || "<li>Sin ejecuciones registradas.</li>") + "</ul></div>" +
          '<div class="meta-block"><h4>Creada</h4><p style="margin:0;color:var(--muted);font-size:12.5px">' + esc(fmtDateShort(t.createdAt)) + "</p></div>" +
          '<div class="meta-block"><h4>Actualizada</h4><p style="margin:0;color:var(--muted);font-size:12.5px">' + esc(fmtDateShort(t.updatedAt)) + "</p></div>" +
        "</div>" +
      "</div>" +
    "</details>";
  }

  function renderTasks() {
    var v = selectedVersion();
    var list = sortTasks(filterTasks());
    var el = document.getElementById("task-list");
    var signature = [
      state.versionId, state.search, state.status, state.stage,
      state.priority, state.sort, state.groupByStage
    ].join("|");
    var resetScroll = signature !== lastTaskSignature;
    lastTaskSignature = signature;
    var total = versionTaskList(v).length;
    document.getElementById("task-count").textContent = list.length + " de " + total + " tareas de v" + v.displayVersion;
    if (!list.length) {
      el.innerHTML = '<div class="empty">No hay tareas que coincidan con los filtros.<br>' +
        '<button type="button" class="btn ghost" data-clear-filters>Limpiar filtros</button></div>';
      if (resetScroll) resetScrollArea("task-list");
      refreshScrollAreas();
      return;
    }

    var groups = versionGroupList(v);
    var canGroup = groups.length > 0;
    var groupToggle = document.getElementById("group-toggle");
    if (groupToggle) {
      groupToggle.disabled = !canGroup;
      groupToggle.checked = canGroup && state.groupByStage !== false;
    }

    if (!canGroup || state.groupByStage === false) {
      el.innerHTML = list.map(function (t) { return taskHtml(t, v); }).join("");
    } else {
      var byGroup = {};
      var order = [];
      list.forEach(function (t) {
        var group = versionGroupForTask(v, t.id);
        var gid = group ? group.id : "__none";
        if (!byGroup[gid]) {
          byGroup[gid] = [];
          order.push(gid);
        }
        byGroup[gid].push(t);
      });
      var groupOrder = {};
      groups.forEach(function (g, i) { groupOrder[g.id] = i; });
      order.sort(function (a, b) {
        var oa = groupOrder[a] === undefined ? 99 : groupOrder[a];
        var ob = groupOrder[b] === undefined ? 99 : groupOrder[b];
        return oa !== ob ? oa - ob : natCompare(a, b);
      });

      el.innerHTML = order.map(function (gid) {
        var group = null;
        for (var i = 0; i < groups.length; i += 1) {
          if (groups[i].id === gid) { group = groups[i]; break; }
        }
        var items = byGroup[gid];
        var gp = group ? group.progress : groupProgressFromTasks(items, "PENDIENTE");
        var isCurrent = v.kind === "base" && gid === meta.currentStageId;
        var jump = group ? ' data-stage-jump="' + esc(gid) + '" role="button" tabindex="0" aria-label="Filtrar solo ' + esc(gid) + '"' : "";
        return '<div class="stage-group">' +
          '<div class="stage-group-head"' + jump + ">" +
            "<h3>" + esc(group ? group.id + " · " + group.name : "Sin grupo") + (isCurrent ? ' <span class="badge s-LISTO">Actual</span>' : "") + "</h3>" +
            '<div class="group-right"><span class="group-meta">' + items.length + " visibles · " +
              esc(groupProgressText(group || { progress: gp, type: "implementation" })) +
            "</span>" + statusBadge(gp.status) + "</div>" +
          "</div>" +
          items.map(function (t) { return taskHtml(t, v); }).join("") +
          "</div>";
      }).join("");
    }

    Array.prototype.forEach.call(el.querySelectorAll("details.task"), function (d) {
      d.addEventListener("toggle", function () {
        if (d.open) state.open[d.getAttribute("data-task")] = true;
        else delete state.open[d.getAttribute("data-task")];
        saveUiState();
        window.requestAnimationFrame(refreshScrollAreas);
      });
    });

    if (resetScroll) resetScrollArea("task-list");
    refreshScrollAreas();
  }

  function renderDecisions() {
    var listEl = document.getElementById("decision-list");
    var summaryEl = document.getElementById("decision-summary");
    var toggle = document.getElementById("decisions-toggle");

    var counts = {};
    decisions.forEach(function (d) { counts[d.status] = (counts[d.status] || 0) + 1; });
    summaryEl.innerHTML = Object.keys(DECISION_LABEL).map(function (k) {
      var n = counts[k] || 0;
      return '<span class="chip">' + esc(DECISION_LABEL[k]) + " <strong style=\"color:var(--ink)\">" + n + "</strong></span>";
    }).join("");

    var resolved = { APROBADA: true, RECHAZADA: true, TECNICA_RESUELTA: true };
    var visible = decisions.filter(function (d) {
      return !state.hideResolved || !resolved[d.status];
    }).slice().sort(function (a, b) {
      var oa = DECISION_ORDER[a.status] === undefined ? 99 : DECISION_ORDER[a.status];
      var ob = DECISION_ORDER[b.status] === undefined ? 99 : DECISION_ORDER[b.status];
      return oa !== ob ? oa - ob : natCompare(a.id, b.id);
    });

    if (toggle) toggle.textContent = state.hideResolved ? "Mostrar resueltas" : "Ocultar resueltas";

    if (!visible.length) {
      listEl.innerHTML = '<div class="empty">No hay decisiones que mostrar con el filtro actual.</div>';
    } else {
      listEl.innerHTML = visible.map(function (d) {
        var affected = (d.affectedTasks || []).map(function (id) {
          return '<button type="button" class="chip mono" data-focus-task="' + esc(id) + '" title="Abrir ' + esc(id) + '">' + esc(id) + "</button>";
        }).join("") || '<span class="chip">Ninguna</span>';
        var options = (d.options || []).map(function (o) { return "<li>" + esc(o) + "</li>"; }).join("");
        return '<div class="decision">' +
          '<div class="decision-top"><h3>' + esc(d.id) + " · " + esc(d.title) + "</h3>" + decisionBadge(d.status) + "</div>" +
          (d.decision
            ? '<p><strong>Decisión:</strong> ' + esc(d.decision) + "</p>" +
              '<p class="rec"><strong>Recomendación inicial:</strong> ' + esc(d.recommendation || "—") + "</p>"
            : '<p class="rec"><strong>Recomendación:</strong> ' + esc(d.recommendation || "—") + "</p>") +
          '<div class="chips" style="margin-top:7px">' + affected + "</div>" +
          '<details><summary>Contexto, opciones e impacto</summary>' +
            (d.context ? '<p class="rec"><strong>Contexto:</strong> ' + esc(d.context) + "</p>" : "") +
            (options ? '<ul class="options">' + options + "</ul>" : "") +
            (d.impact ? '<p class="rec"><strong>Impacto:</strong> ' + esc(d.impact) + "</p>" : "") +
            '<p class="rec">Decidido por: ' + esc(d.decidedBy || "—") + " · Actualizado: " + esc(fmtDateShort(d.updatedAt)) + "</p>" +
          "</details>" +
          "</div>";
      }).join("");
    }

    var issueEl = document.getElementById("issue-list");
    if (!issues.length) {
      issueEl.innerHTML = '<div class="empty">Sin problemas registrados.</div>';
    } else {
      var issueOrder = { ABIERTO: 0, CONOCIDO: 1, RESUELTO: 2, CERRADO: 3 };
      issueEl.innerHTML = issues.slice().sort(function (a, b) {
        var oa = issueOrder[a.status] === undefined ? 99 : issueOrder[a.status];
        var ob = issueOrder[b.status] === undefined ? 99 : issueOrder[b.status];
        return oa !== ob ? oa - ob : natCompare(a.id, b.id);
      }).map(function (i) {
        var affected = (i.affectedTasks || []).map(function (id) {
          return '<button type="button" class="chip mono" data-focus-task="' + esc(id) + '" title="Abrir ' + esc(id) + '">' + esc(id) + "</button>";
        }).join("");
        return '<div class="issue sev-' + esc(i.severity || "") + '">' +
          '<div class="issue-top"><h4>' + esc(i.id) + " · " + esc(i.title) + "</h4>" +
          '<span style="display:flex;gap:5px;flex-wrap:wrap">' + issueStatusBadge(i.status) + issueSeverityChip(i.severity) + "</span></div>" +
          "<p>" + esc(i.description) + "</p>" +
          (affected ? '<div class="chips" style="margin-top:6px">' + affected + "</div>" : "") +
          '<div class="issue-meta">Creado: ' + esc(fmtDateShort(i.createdAt)) + "</div>" +
          "</div>";
      }).join("");
    }

    var selected = selectedVersion();
    var selectedIds = {};
    versionTaskList(selected).forEach(function (t) { selectedIds[t.id] = true; });
    var blocked = allProjectTasks().filter(function (t) {
      if (selectedIds[t.id]) return false;
      return t.status === "BLOQUEADO" || t.status === "REQUIERE_DECISION" || t.status === "POSPUESTO" || pendingDecisionIds(t).length > 0;
    });
    var blockedEl = document.getElementById("blocked-list");
    var blockedHint = document.getElementById("blocked-hint");
    if (blockedHint) {
      blockedHint.textContent = "Tareas bloqueadas, con decisión o pospuestas fuera de la versión seleccionada. Las de la versión actual aparecen arriba.";
    }
    if (!blocked.length) {
      blockedEl.innerHTML = '<div class="empty">No hay tareas bloqueadas, con decisión pendiente ni pospuestas fuera de la versión seleccionada.</div>';
    } else {
      blockedEl.innerHTML = blocked.map(function (t) {
        var extra = pendingDecisionIds(t).length ? " · Decisión: " + pendingDecisionIds(t).join(", ") : "";
        var v = versionById(taskVersionId(t));
        return '<div class="blocked-row">' +
          '<div class="title"><strong>' + esc(t.id) + " · " + esc(t.title) + "</strong><small>" +
            (v ? "v" + esc(v.displayVersion) + " · " + esc(v.internalId) + " · " : "") +
            esc(t.technicalNotes || "Sin observaciones") + esc(extra) + "</small></div>" +
          '<div class="row-right">' + statusBadge(t.status) +
          '<button type="button" class="btn ghost small" data-focus-task="' + esc(t.id) + '">Abrir</button></div>' +
          "</div>";
      }).join("");
    }
    refreshScrollAreas();
  }

  function renderRules() {
    var el = document.getElementById("rules-body");
    if (!el) return;
    var rules = Array.isArray(meta.rules) ? meta.rules : [];
    var defs = Object.keys(statusDefs);
    el.innerHTML =
      (meta.progressDefinition ? '<p><strong>Definición de progreso:</strong> ' + esc(meta.progressDefinition) + "</p>" : "") +
      (rules.length ? "<h4 style=\"margin:12px 0 4px;font-size:13px\">Reglas de continuidad</h4><ul>" +
        rules.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ul>" : "") +
      (defs.length ? '<h4 style="margin:14px 0 0;font-size:13px">Estados de tarea</h4><div class="rules-grid">' +
        defs.map(function (k) {
          var d = statusDefs[k] || {};
          return '<div class="rule-def">' + statusBadge(k) +
            "<p>" + esc(d.description || "Sin descripción.") + "</p></div>";
        }).join("") + "</div>" : "") +
      (Object.keys(updateStatusDefs).length ? '<h4 style="margin:14px 0 0;font-size:13px">Estados de actualización</h4><div class="rules-grid">' +
        Object.keys(UPDATE_STATUS).map(function (k) {
          var d = updateStatusDefs[k] || {};
          return '<div class="rule-def">' + updateStatusBadge(k) +
            "<p>" + esc(d.description || "Sin descripción.") + "</p></div>";
        }).join("") + "</div>" : "") +
      (meta.updateProgressDefinition ? '<p style="margin-top:12px"><strong>Progreso de actualizaciones:</strong> ' + esc(meta.updateProgressDefinition) + "</p>" : "") +
      '<p class="hint" style="margin-top:12px">' + esc(meta.statusSource || "") +
      (meta.oneTaskPerSession ? " · Una tarea por sesión." : "") + "</p>";
  }

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function renderKpis(v) {
    var p = taskProgress();
    setText("top-progress", p.pct + "%");
    setText("top-progress-sub", p.done + " de " + p.total + " tareas del plan base");
    var bar = document.getElementById("top-progress-bar");
    if (bar) bar.style.width = Math.max(0, Math.min(100, p.pct)) + "%";

    setText("top-version", "v" + v.displayVersion);
    setText("top-version-sub", v.internalId + " · " + versionStatusInfo(v).label);

    var cu = currentUpdate();
    setText("top-update", cu ? cu.id : "—");
    setText("top-update-sub", cu
      ? "v" + (cu.displayVersion || fallbackDisplayVersion(cu)) + " · " + updateStatusInfo(cu.status).label
      : (updates.length ? updates.length + " registradas" : "sin actualizaciones"));

    setText("kpi-approvals", String(pendingApprovalCount()));
    setText("kpi-approvals-sub", updates.length ? "de " + updates.length + " actualizaciones" : "sin propuestas");
  }

  function renderPosition(v) {
    var el = document.getElementById("position-text");
    var metaEl = document.getElementById("position-meta");
    if (el) el.textContent = "v" + v.displayVersion + " · " + v.internalId + " · " + v.name;
    if (!metaEl) return;
    var bits = [versionStatusBadge(v)];
    var p = versionProgress(v);
    if (p.pct !== null) bits.push("<span>" + p.pct + "% · " + p.done + "/" + p.total + " tareas</span>");
    var active = allProjectTasks().filter(function (t) { return t.status === "EN_PROGRESO"; });
    bits.push(active.length
      ? '<span><span class="mono">' + esc(active[0].id) + "</span> en progreso</span>"
      : '<span class="hint">sin tarea activa</span>');
    metaEl.innerHTML = bits.join('<span class="pos-sep" aria-hidden="true">·</span>');
  }

  function renderAll() {
    ensureVersionSelection();
    var v = selectedVersion();
    document.getElementById("project-name").textContent = meta.displayName || meta.project || "GalacticIndustry";
    document.getElementById("project-description").textContent = meta.description || "";
    document.getElementById("last-updated").textContent = fmtDate(meta.lastUpdated);
    document.getElementById("last-session").textContent = meta.lastSessionId || "—";
    var currentStage = stageById[meta.currentStageId];
    document.getElementById("top-stage").textContent = currentStage ? currentStage.id + " · " + currentStage.name : "—";
    renderKpis(v);
    renderPosition(v);
    document.title = "Panel — " + (meta.displayName || "GalacticIndustry") + " · v" + v.displayVersion + " " + v.internalId;

    renderVersionSelector();
    renderTimeline();
    renderVersionContent();
    renderGlobalSections();
    document.getElementById("view-time").textContent = fmtDate(new Date().toISOString());
  }

  function pushHash(hash) {
    if (window.location.hash === hash) return;
    try {
      history.pushState(null, "", hash);
    } catch (e) {
      window.location.hash = hash.replace(/^#/, "");
    }
  }

  function selectVersion(id, opts) {
    opts = opts || {};
    var v = versionById(id);
    if (!v) return;
    state.versionId = v.id;
    state.open = {};
    state.search = "";
    state.status = "ALL";
    state.stage = "ALL";
    state.priority = "ALL";
    state.versionHistoryAll = false;
    ensureVersionSelection();
    renderVersionSelector();
    renderTimeline();
    renderVersionContent();
    renderGlobalSections();
    renderKpis(v);
    renderPosition(v);
    document.title = "Panel — " + (meta.displayName || "GalacticIndustry") + " · v" + v.displayVersion + " " + v.internalId;
    if (opts.updateHash !== false) pushHash("#version-" + v.id);
    if (opts.scroll !== false) {
      setTimeout(function () { scrollToElement(document.getElementById("version-contenido"), "start"); }, 20);
    }
    saveUiState();
    if (!opts.silent) toast("Versión v" + v.displayVersion + " · " + v.internalId + " seleccionada");
  }

  function toast(msg) {
    var el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.classList.remove("show"); }, 2400);
  }

  function setDataSource(label, kind) {
    var el = document.getElementById("data-source");
    if (el) el.textContent = label;
    var dot = document.getElementById("source-dot");
    if (dot) {
      dot.className = "dot" + (kind === "warn" ? " warn" : kind === "err" ? " err" : "");
    }
  }

  function setupScrollAreas() {
    var nodes = document.querySelectorAll("[data-scroll-area]");
    Array.prototype.forEach.call(nodes, function (area) {
      if (area.__scrollShell) return;
      area.classList.add("scroll-area");
      var shell = document.createElement("div");
      shell.className = "scroll-shell";
      area.parentNode.insertBefore(shell, area);
      shell.appendChild(area);
      ["top", "bottom"].forEach(function (edge) {
        var fade = document.createElement("span");
        fade.className = "scroll-fade " + edge;
        fade.setAttribute("aria-hidden", "true");
        shell.appendChild(fade);
      });
      area.__scrollShell = shell;
      area.__scrollUpdate = function () {
        var scrollable = area.scrollHeight - area.clientHeight > 2;
        shell.classList.toggle("is-scrollable", scrollable);
        shell.classList.toggle("at-top", area.scrollTop <= 1);
        shell.classList.toggle("at-bottom", area.scrollTop + area.clientHeight >= area.scrollHeight - 1);
      };
      area.addEventListener("scroll", area.__scrollUpdate, { passive: true });
      if (window.ResizeObserver) new ResizeObserver(area.__scrollUpdate).observe(area);
      scrollAreas.push(area);
      area.__scrollUpdate();
    });
  }

  function refreshScrollAreas() {
    for (var i = 0; i < scrollAreas.length; i += 1) {
      if (scrollAreas[i].__scrollUpdate) scrollAreas[i].__scrollUpdate();
    }
  }

  function resetScrollArea(id) {
    var el = document.getElementById(id);
    if (el) el.scrollTop = 0;
  }

  function motionMode() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  }

  function scrollToElement(el, block) {
    if (!el) return;
    try {
      el.scrollIntoView({ behavior: motionMode(), block: block || "start" });
    } catch (e) {
      el.scrollIntoView();
    }
  }

  function scrollToTasks() {
    scrollToElement(document.getElementById("version-tareas"), "start");
  }

  function focusTask(id, opts) {
    opts = opts || {};
    var t = taskById[id];
    if (!t) return;
    var vid = taskVersionId(t);
    if (selectedVersion().id !== vid) {
      selectVersion(vid, { updateHash: false, scroll: false, silent: true });
    }
    state.search = "";
    state.status = "ALL";
    state.stage = "ALL";
    state.priority = "ALL";
    state.open = {};
    state.open[id] = true;
    restoreFilters();
    renderTasks();
    if (opts.updateHash !== false) pushHash("#task-" + id);
    setTimeout(function () {
      var el = document.getElementById("task-" + id);
      if (!el) return;
      el.open = true;
      el.classList.remove("flash");
      void el.offsetWidth;
      el.classList.add("flash");
      setTimeout(function () { el.classList.remove("flash"); }, 1400);
      scrollToElement(el, "center");
    }, 30);
    saveUiState();
    if (!opts.silent) toast("Tarea " + id + " abierta");
  }

  function focusUpdate(id, opts) {
    opts = opts || {};
    if (!versionById(id)) return;
    selectVersion(id, { updateHash: opts.updateHash !== false, scroll: opts.scroll !== false, silent: opts.silent });
  }

  function handleHash() {
    var hash = window.location.hash || "";
    var m = /^#version-(.+)$/.exec(hash);
    if (m) {
      var vid = decodeURIComponent(m[1]);
      if (versionById(vid)) selectVersion(vid, { updateHash: false, silent: true });
      return;
    }
    m = /^#update-plan-base$/.exec(hash);
    if (m) {
      selectVersion("BASE", { updateHash: false, silent: true });
      return;
    }
    m = /^#update-(.+)$/.exec(hash);
    if (m) {
      var uid = decodeURIComponent(m[1]);
      if (versionById(uid)) {
        selectVersion(uid, { updateHash: false, silent: true });
        return;
      }
    }
    m = /^#update-task-(.+)$/.exec(hash);
    if (m) {
      var utid = decodeURIComponent(m[1]);
      if (taskById[utid]) focusTask(utid, { updateHash: false, silent: true });
      return;
    }
    m = /^#task-(.+)$/.exec(hash);
    if (m) {
      var id = decodeURIComponent(m[1]);
      if (taskById[id]) focusTask(id, { updateHash: false, silent: true });
    }
  }

  function saveUiState() {
    try {
      sessionStorage.setItem("gi-panel-state", JSON.stringify(state));
    } catch (e) { /* file:// puede restringir sessionStorage; no es crítico */ }
    try {
      sessionStorage.setItem("gi-panel-scroll", String(window.scrollY || 0));
    } catch (e) { /* ignorar */ }
  }

  function loadUiState() {
    state.versionMode = loadVersionMode();
    try {
      var raw = sessionStorage.getItem("gi-panel-state");
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          state.search = parsed.search || "";
          state.status = parsed.status || "ALL";
          state.stage = parsed.stage || "ALL";
          state.priority = parsed.priority || "ALL";
          state.sort = parsed.sort || "stage";
          state.groupByStage = parsed.groupByStage !== false;
          state.historyAll = parsed.historyAll === true;
          state.versionHistoryAll = parsed.versionHistoryAll === true;
          state.hideResolved = parsed.hideResolved === true;
          state.open = parsed.open || {};
          // La versión seleccionada se deriva del tracker y del hash, no del
          // estado guardado: al abrir de nuevo debe mandar meta.currentUpdateId.
        }
      }
      var scroll = sessionStorage.getItem("gi-panel-scroll");
      // Si el hash apunta al tablero, manda el salto del tablero (no el scroll guardado)
      var hashNow = window.location && window.location.hash ? window.location.hash : "";
      var jumpToBoard = /^#(tablero|propuestas|propuesta-|referencias|icono|paleta)/.test(hashNow);
      if (scroll && !jumpToBoard) {
        setTimeout(function () { window.scrollTo(0, parseInt(scroll, 10) || 0); }, 30);
      }
    } catch (e) { /* ignorar */ }
  }

  /* ---------------------------------------------------------------------
     Actualizaciones: propuestas y expedientes de revisión
     --------------------------------------------------------------------- */

  var REPEAT = function (ch, n) { return new Array(n + 1).join(ch); };

  function docHeading(fmt, level, text) {
    if (fmt === "txt") {
      if (level === 1) return text.toUpperCase() + "\n" + REPEAT("=", Math.max(4, text.length));
      if (level === 2) return text + "\n" + REPEAT("-", Math.max(4, text.length));
      return text;
    }
    return REPEAT("#", level) + " " + text;
  }

  function docList(fmt, items, emptyText) {
    var list = (items || []).filter(function (x) { return x !== null && x !== undefined && String(x).trim() !== ""; });
    if (!list.length) return "- " + (emptyText || MISSING);
    return list.map(function (x) { return "- " + x; }).join("\n");
  }

  function uniq(list) {
    var seen = {};
    return (list || []).filter(function (x) {
      var k = String(x);
      if (seen[k]) return false;
      seen[k] = true;
      return true;
    });
  }

  function downloadText(filename, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || "text/markdown;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 120);
      toast("Descargado: " + filename);
    } catch (e) {
      toast("No se pudo descargar el documento: " + e.message);
    }
  }

  function copyText(text) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      toast(ok ? "JSON copiado al portapapeles" : "No se pudo copiar; usa la descarga .md/.txt");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast("JSON copiado al portapapeles");
      }).catch(fallback);
    } else {
      fallback();
    }
  }

  var lastFocused = null;
  var PAGE_REGIONS = ["header.top", "nav.sticky", "main", "footer"];

  function focusableIn(el) {
    return Array.prototype.slice.call(el.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(function (n) { return n.offsetParent !== null || n === document.activeElement; });
  }

  function anyModalOpen() {
    return document.querySelector(".modal:not([hidden])");
  }

  function setPageInert(on) {
    PAGE_REGIONS.forEach(function (sel) {
      var region = document.querySelector(sel);
      if (!region) return;
      if (on) {
        region.setAttribute("inert", "");
        region.setAttribute("aria-hidden", "true");
      } else {
        region.removeAttribute("inert");
        region.removeAttribute("aria-hidden");
      }
    });
  }

  function openModal(id) {
    var el = document.getElementById(id);
    if (!el) return;
    if (!anyModalOpen() && document.activeElement) lastFocused = document.activeElement;
    el.hidden = false;
    document.body.style.overflow = "hidden";
    setPageInert(true);
    var body = el.querySelector(".modal-body");
    var focus = (body && (body.querySelector("input, select, textarea") || focusableIn(body)[0]))
      || el.querySelector("[autofocus]")
      || focusableIn(el)[0]
      || el.querySelector(".modal-panel");
    if (focus) focus.focus();
  }

  function restoreFocusAfterModal() {
    if (anyModalOpen()) return;
    document.body.style.overflow = "";
    setPageInert(false);
    if (lastFocused && lastFocused.focus) {
      try { lastFocused.focus(); } catch (e) { /* ignorar */ }
    }
    lastFocused = null;
  }

  function closeModal(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
    restoreFocusAfterModal();
  }

  function closeAllModals() {
    Array.prototype.forEach.call(document.querySelectorAll(".modal:not([hidden])"), function (el) {
      el.hidden = true;
    });
    restoreFocusAfterModal();
  }

  function selectedIds(type) {
    var bucket = state.review[type] || {};
    return Object.keys(bucket).filter(function (id) { return bucket[id] === true; });
  }

  function reviewSelectionCount() {
    return ["updates", "stages", "tasks", "updateTasks", "systems", "features"].reduce(function (n, type) {
      return n + selectedIds(type).length;
    }, 0);
  }

  function tasksOfStage(stageId) {
    return tasks.filter(function (t) { return t.stageId === stageId; });
  }

  function updateTaskById(id) {
    var found = null;
    updates.forEach(function (u) {
      if (found) return;
      (u.tasks || []).forEach(function (t) { if (t.id === id) found = { update: u, task: t }; });
    });
    return found;
  }

  function relatedIssues(taskIds) {
    var set = {};
    (taskIds || []).forEach(function (id) { set[id] = true; });
    return issues.filter(function (i) {
      return (i.affectedTasks || []).some(function (id) { return set[id]; });
    });
  }

  function relatedDecisions(taskList) {
    var ids = {};
    (taskList || []).forEach(function (t) {
      (t.decisionIds || []).forEach(function (id) { ids[id] = true; });
    });
    return Object.keys(ids).map(function (id) { return decisionById[id] || { id: id, title: "No existe en el tracker", status: "—" }; });
  }

  function taskImplementationSummary(taskList) {
    var parts = [];
    (taskList || []).forEach(function (t) {
      (t.executionLog || []).forEach(function (l) {
        if (l.summary) parts.push(t.id + " (" + (l.sessionId || "sin sesión") + "): " + l.summary);
      });
    });
    return uniq(parts);
  }

  function taskEvidence(taskList) {
    var out = [];
    (taskList || []).forEach(function (t) {
      (t.evidence || []).forEach(function (e) { out.push(t.id + ": " + e); });
    });
    return uniq(out);
  }

  function taskFiles(taskList) {
    var out = [];
    (taskList || []).forEach(function (t) { out = out.concat(t.files || []); });
    return uniq(out);
  }

  function taskArtifacts(taskList) {
    var out = [];
    (taskList || []).forEach(function (t) { out = out.concat(t.artifacts || []); });
    return uniq(out);
  }

  function taskContextDocs(taskList) {
    var out = [];
    (taskList || []).forEach(function (t) {
      out = out.concat(t.contextFiles || []);
      out = out.concat(t.contextDocs || []);
    });
    return uniq(out);
  }

  function taskTests(taskList) {
    var out = [];
    (taskList || []).forEach(function (t) {
      (t.tests || []).forEach(function (x) { out.push(t.id + ": " + x); });
    });
    return uniq(out);
  }

  function taskCriteria(taskList) {
    var out = [];
    (taskList || []).forEach(function (t) {
      (t.acceptanceCriteria || []).forEach(function (x) { out.push(t.id + ": " + x); });
    });
    return uniq(out);
  }

  function taskNotes(taskList) {
    var out = [];
    (taskList || []).forEach(function (t) {
      if (t.technicalNotes) out.push(t.id + ": " + t.technicalNotes);
    });
    return uniq(out);
  }

  function taskDependencies(taskList) {
    var out = [];
    (taskList || []).forEach(function (t) {
      (t.dependencies || []).forEach(function (d) { out.push(t.id + " depende de " + d); });
      (t.relatedTaskIds || []).forEach(function (d) { out.push(t.id + " se relaciona con " + d); });
    });
    return uniq(out);
  }

  function docTaskBody(fmt, t, context) {
    var deps = (t.dependencies || []).concat(t.relatedTaskIds || []);
    var decisions = (t.decisionIds || []).map(function (id) {
      var d = decisionById[id];
      return id + (d ? " · " + d.title + " · " + d.status + (d.decision ? ": " + d.decision : "") : " · no existe");
    });
    var logLines = (t.executionLog || []).map(function (l) {
      return (l.sessionId || "—") + " · " + (l.date || "—") + " · " + (l.agent || "—") + " · " + (l.status || "—") + " · " + (l.summary || "");
    });
    var issueLines = relatedIssues([t.id]).map(function (i) {
      return i.id + " · " + i.title + " · " + i.status + " · " + (i.description || "");
    });
    return [
      docHeading(fmt, 2, t.id + " · " + t.title),
      docHeading(fmt, 3, "1. Identificación"),
      docList(fmt, [
        "ID: " + t.id,
        "Contexto: " + (context || MISSING),
        "Estado: " + statusInfo(t.status).label,
        "Prioridad: " + (PRIORITY_LABEL[t.priority] || t.priority || "—"),
        "Categoría: " + (t.category || "—")
      ]),
      docHeading(fmt, 3, "2. Funcionamiento previsto"),
      t.description || MISSING,
      docHeading(fmt, 3, "3. Estado de implementación"),
      "Estado registrado: " + statusInfo(t.status).label + ". " +
        ((t.executionLog || []).length ? "Ejecuciones registradas: " + (t.executionLog || []).length + "." : "No hay ejecuciones registradas."),
      docHeading(fmt, 3, "4. Resumen de lo implementado realmente"),
      docList(fmt, taskImplementationSummary([t]).concat(taskEvidence([t])), "No hay resumen de implementación ni evidencias registradas."),
      docHeading(fmt, 3, "5. Archivos y clases modificados"),
      docList(fmt, (t.files || []).concat(t.artifacts || []).concat(t.contextFiles || []).concat(t.contextDocs || []), "No hay archivos registrados para esta tarea."),
      docHeading(fmt, 3, "6. Pruebas realizadas y resultados"),
      docList(fmt, (t.tests || []).concat(logLines), "No hay pruebas ni resultados registrados."),
      docHeading(fmt, 3, "7. Criterios de aceptación"),
      docList(fmt, t.acceptanceCriteria || [], "No hay criterios de aceptación registrados."),
      docHeading(fmt, 3, "8. Problemas conocidos"),
      docList(fmt, issueLines, "No hay problemas registrados que afecten a esta tarea."),
      docHeading(fmt, 3, "9. Limitaciones"),
      t.technicalNotes || MISSING,
      docHeading(fmt, 3, "10. Dependencias"),
      docList(fmt, deps, "No hay dependencias registradas."),
      docHeading(fmt, 3, "11. Decisiones de diseño relacionadas"),
      docList(fmt, decisions, "No hay decisiones relacionadas registradas.")
    ].join("\n\n");
  }

  function docStageBody(fmt, stage) {
    var ts = tasksOfStage(stage.id);
    var sp = stageProgress(stage);
    var taskLines = ts.map(function (t) {
      return t.id + " · " + t.title + " · " + statusInfo(t.status).label;
    });
    var deps = (stage.dependencies || []).slice();
    return [
      docHeading(fmt, 2, stage.id + " · " + stage.name),
      docHeading(fmt, 3, "1. Identificación"),
      docList(fmt, [
        "ID: " + stage.id,
        "Tipo: " + (stage.type || "—"),
        "Estado: " + statusInfo(sp.status).label,
        "Progreso: " + sp.done + "/" + sp.implTotal + " tareas de implementación (" + sp.pct + "%)"
      ]),
      docHeading(fmt, 3, "2. Funcionamiento previsto"),
      stage.objective || MISSING,
      docHeading(fmt, 3, "3. Estado de implementación"),
      "Estado calculado a partir de sus tareas: " + statusInfo(sp.status).label + ". " +
        (stage.gate ? "Gate de la etapa: " + stage.gate : "No hay gate registrado."),
      docHeading(fmt, 3, "4. Resumen de lo implementado realmente"),
      docList(fmt, taskImplementationSummary(ts).concat(taskEvidence(ts)), "No hay resúmenes ni evidencias registradas para las tareas de la etapa."),
      docHeading(fmt, 3, "5. Archivos y clases modificados"),
      docList(fmt, taskFiles(ts).concat(taskArtifacts(ts)).concat(taskContextDocs(ts)), "No hay archivos registrados en las tareas de la etapa."),
      docHeading(fmt, 3, "6. Pruebas realizadas y resultados"),
      docList(fmt, taskTests(ts), "No hay pruebas registradas en las tareas de la etapa."),
      docHeading(fmt, 3, "7. Criterios de aceptación"),
      docList(fmt, taskCriteria(ts), "No hay criterios registrados en las tareas de la etapa."),
      docHeading(fmt, 3, "8. Problemas conocidos"),
      docList(fmt, relatedIssues(ts.map(function (t) { return t.id; })).map(function (i) {
        return i.id + " · " + i.title + " · " + i.status + " · " + (i.description || "");
      }), "No hay problemas registrados que afecten a la etapa."),
      docHeading(fmt, 3, "9. Limitaciones"),
      docList(fmt, taskNotes(ts), "No hay limitaciones documentadas en las tareas de la etapa."),
      docHeading(fmt, 3, "10. Dependencias"),
      docList(fmt, deps.concat(taskDependencies(ts)), "No hay dependencias registradas."),
      docHeading(fmt, 3, "11. Decisiones de diseño relacionadas"),
      docList(fmt, relatedDecisions(ts).map(function (d) {
        return d.id + " · " + d.title + " · " + d.status + (d.decision ? ": " + d.decision : "");
      }), "No hay decisiones relacionadas registradas."),
      docHeading(fmt, 3, "Tareas incluidas"),
      docList(fmt, taskLines, "La etapa no tiene tareas registradas.")
    ].join("\n\n");
  }

  function docCatalogBody(fmt, item, kind) {
    var ids = item.taskIds || [];
    var ts = ids.map(function (id) { return taskById[id]; }).filter(Boolean);
    var stagesList = (item.stageIds || []).map(function (id) {
      var s = stageById[id];
      return id + (s ? " · " + s.name : " · no existe");
    });
    var counts = {};
    ts.forEach(function (t) { counts[t.status] = (counts[t.status] || 0) + 1; });
    var statusLine = Object.keys(counts).map(function (k) { return statusInfo(k).label + ": " + counts[k]; }).join(" · ") || "Sin tareas asociadas.";
    return [
      docHeading(fmt, 2, item.id + " · " + item.name),
      docHeading(fmt, 3, "1. Identificación"),
      docList(fmt, [
        "ID: " + item.id,
        "Tipo de elemento: " + (kind === "system" ? "Sistema" : "Funcionalidad"),
        "Etapas: " + (stagesList.length ? stagesList.join(", ") : "—"),
        "Tareas asociadas: " + (ids.length ? ids.join(", ") : "—")
      ]),
      docHeading(fmt, 3, "2. Funcionamiento previsto"),
      item.description || MISSING,
      docHeading(fmt, 3, "3. Estado de implementación"),
      statusLine + ". Estado agregado de las tareas asociadas; no es un estado oficial del tracker.",
      docHeading(fmt, 3, "4. Resumen de lo implementado realmente"),
      docList(fmt, taskImplementationSummary(ts).concat(taskEvidence(ts)), "No hay resúmenes ni evidencias registradas."),
      docHeading(fmt, 3, "5. Archivos y clases modificados"),
      docList(fmt, taskFiles(ts).concat(taskArtifacts(ts)).concat(taskContextDocs(ts)), "No hay archivos registrados."),
      docHeading(fmt, 3, "6. Pruebas realizadas y resultados"),
      docList(fmt, taskTests(ts), "No hay pruebas registradas."),
      docHeading(fmt, 3, "7. Criterios de aceptación"),
      docList(fmt, taskCriteria(ts), "No hay criterios registrados."),
      docHeading(fmt, 3, "8. Problemas conocidos"),
      docList(fmt, relatedIssues(ids).map(function (i) {
        return i.id + " · " + i.title + " · " + i.status + " · " + (i.description || "");
      }), "No hay problemas registrados que afecten a este elemento."),
      docHeading(fmt, 3, "9. Limitaciones"),
      docList(fmt, taskNotes(ts), "No hay limitaciones documentadas."),
      docHeading(fmt, 3, "10. Dependencias"),
      docList(fmt, taskDependencies(ts), "No hay dependencias registradas."),
      docHeading(fmt, 3, "11. Decisiones de diseño relacionadas"),
      docList(fmt, relatedDecisions(ts).map(function (d) {
        return d.id + " · " + d.title + " · " + d.status + (d.decision ? ": " + d.decision : "");
      }), "No hay decisiones relacionadas registradas.")
    ].join("\n\n");
  }

  function docUpdateBody(fmt, u) {
    var ts = u.tasks || [];
    var taskLines = ts.map(function (t) { return t.id + " · " + t.title + " · " + statusInfo(t.status).label; });
    var approval = u.approval || {};
    return [
      docHeading(fmt, 2, u.id + " · " + u.name),
      docHeading(fmt, 3, "1. Identificación"),
      docList(fmt, [
        "ID: " + u.id,
        "Versión de presentación: " + (u.displayVersion || fallbackDisplayVersion(u)),
        "Estado de la actualización: " + updateStatusInfo(u.status).label,
        "Tipo de cambio: " + updateTypeLabel(u.changeType),
        "Prioridad: " + (PRIORITY_LABEL[u.priority] || u.priority || "—"),
        "Creada: " + (u.createdAt || "—"),
        "Actualizada: " + (u.updatedAt || "—"),
        "Documento: " + (u.document || "—"),
        "Aprobación: " + (approval.status || "—") + (approval.approvedBy ? " por " + approval.approvedBy : "") + (approval.approvedAt ? " el " + approval.approvedAt : "")
      ]),
      docHeading(fmt, 3, "2. Funcionamiento previsto"),
      "Objetivo: " + (u.objective || MISSING) + "\n\n" + (u.description || MISSING) + "\n\nMotivación: " + (u.motivation || MISSING),
      docHeading(fmt, 3, "3. Estado de implementación"),
      updateStatusInfo(u.status).label + ". Tareas: " + ts.length + ". " +
        (u.implementationLog || []).length + " entradas en el registro de implementación.",
      docHeading(fmt, 3, "4. Resumen de lo implementado realmente"),
      docList(fmt, (u.implementationLog || []).map(function (l) {
        return (l.sessionId || "—") + " · " + (l.date || "—") + " · " + (l.status || "—") + " · " + (l.summary || "");
      }).concat(taskImplementationSummary(ts)).concat(taskEvidence(ts)), "No hay implementación ni evidencias registradas."),
      docHeading(fmt, 3, "5. Archivos y clases modificados"),
      docList(fmt, taskFiles(ts).concat(taskArtifacts(ts)).concat(taskContextDocs(ts)), "No hay archivos registrados en las tareas de la actualización."),
      docHeading(fmt, 3, "6. Pruebas realizadas y resultados"),
      docList(fmt, ((u.implementationLog || []).reduce(function (out, l) { return out.concat(l.tests || []); }, [])).concat(taskTests(ts)), "No hay pruebas registradas."),
      docHeading(fmt, 3, "7. Criterios de aceptación"),
      docList(fmt, u.acceptanceCriteria || [], "No hay criterios de aceptación registrados."),
      docHeading(fmt, 3, "8. Problemas conocidos"),
      docList(fmt, relatedIssues(ts.map(function (t) { return t.id; })).map(function (i) {
        return i.id + " · " + i.title + " · " + i.status + " · " + (i.description || "");
      }), "No hay problemas registrados que afecten a esta actualización."),
      docHeading(fmt, 3, "9. Limitaciones"),
      docList(fmt, (u.observations || []).concat(taskNotes(ts)), "No hay limitaciones u observaciones registradas."),
      docHeading(fmt, 3, "10. Dependencias"),
      docList(fmt, (u.dependencies || []).map(function (id) {
        var d = updateById[id];
        return id + (d ? " · " + d.name + " · " + updateStatusInfo(d.status).label : " · no existe");
      }).concat((u.relatedTasks || []).map(function (id) { return "Tarea histórica relacionada: " + id; })), "No hay dependencias registradas."),
      docHeading(fmt, 3, "11. Decisiones de diseño relacionadas"),
      docList(fmt, relatedDecisions(ts).map(function (d) {
        return d.id + " · " + d.title + " · " + d.status + (d.decision ? ": " + d.decision : "");
      }), "No hay decisiones relacionadas registradas."),
      docHeading(fmt, 3, "Tareas incluidas"),
      docList(fmt, taskLines, "La actualización no tiene tareas registradas.")
    ].join("\n\n");
  }

  function buildReviewDocument(fmt) {
    var lines = [];
    var counts = {
      updates: selectedIds("updates").length,
      stages: selectedIds("stages").length,
      tasks: selectedIds("tasks").length,
      updateTasks: selectedIds("updateTasks").length,
      systems: selectedIds("systems").length,
      features: selectedIds("features").length
    };
    lines.push(docHeading(fmt, 1, "Expediente de revisión · " + (meta.displayName || "GalacticIndustry")));
    lines.push("Generado: " + new Date().toLocaleString("es-ES") + "\nFuente: IMPLEMENTATION_TRACKER.json (copia embebida del panel)\n" +
      "Este documento reúne datos registrados. Los campos ausentes se marcan como \"" + MISSING + "\"; no se han inventado detalles técnicos.");
    lines.push(docHeading(fmt, 2, "Selección"));
    lines.push(docList(fmt, [
      "Actualizaciones: " + counts.updates,
      "Etapas: " + counts.stages,
      "Tareas del plan base: " + counts.tasks,
      "Tareas de actualización: " + counts.updateTasks,
      "Sistemas: " + counts.systems,
      "Funcionalidades: " + counts.features
    ]));
    lines.push(docHeading(fmt, 2, "Cómo usar este expediente"));
    lines.push("Revisa cada elemento, contrasta las observaciones con el código real y prepara una propuesta complementaria. " +
      "No modifiques el plan maestro ni marques tareas históricas como reabiertas. Al final hay una sección para tus observaciones.");

    selectedIds("updates").forEach(function (id) {
      if (updateById[id]) lines.push(docUpdateBody(fmt, updateById[id]));
    });
    selectedIds("stages").forEach(function (id) {
      if (stageById[id]) lines.push(docStageBody(fmt, stageById[id]));
    });
    selectedIds("tasks").forEach(function (id) {
      if (taskById[id] && id.indexOf("UPD-") !== 0) lines.push(docTaskBody(fmt, taskById[id], "Plan base · " + taskById[id].stageId));
    });
    selectedIds("updateTasks").forEach(function (id) {
      var found = updateTaskById(id);
      if (found) lines.push(docTaskBody(fmt, found.task, "Actualización " + found.update.id));
    });
    selectedIds("systems").forEach(function (id) {
      if (systemById[id]) lines.push(docCatalogBody(fmt, systemById[id], "system"));
    });
    selectedIds("features").forEach(function (id) {
      if (featureById[id]) lines.push(docCatalogBody(fmt, featureById[id], "feature"));
    });

    lines.push(docHeading(fmt, 2, "OBSERVACIONES DEL USUARIO"));
    lines.push("- \n- \n- ");
    return lines.join("\n\n");
  }

  function reviewItemHtml(type, id, title, metaText, checked) {
    return '<label class="review-item">' +
      '<input type="checkbox" data-review-type="' + esc(type) + '" data-review-id="' + esc(id) + '"' + (checked ? " checked" : "") + ">" +
      "<span><strong>" + esc(id) + " · " + esc(title) + "</strong><small>" + esc(metaText || "") + "</small></span>" +
      "</label>";
  }

  function renderReviewList() {
    var el = document.getElementById("review-list");
    if (!el) return;
    var q = (state.reviewQuery || "").trim().toLowerCase();
    function match(text) { return !q || String(text || "").toLowerCase().indexOf(q) !== -1; }
    function group(title, type, items) {
      var visible = items.filter(function (item) { return match(item.search); });
      if (!visible.length) return "";
      return '<div class="review-group"><h4>' + esc(title) + " · " + visible.length + "</h4><div class=\"review-items\">" +
        visible.map(function (item) {
          return reviewItemHtml(type, item.id, item.title, item.meta, state.review[type][item.id] === true);
        }).join("") + "</div></div>";
    }

    var updateItems = updates.map(function (u) {
      return { id: u.id, title: u.name, meta: "v" + (u.displayVersion || fallbackDisplayVersion(u)) + " · " + updateStatusInfo(u.status).label + " · " + (u.tasks || []).length + " tareas", search: [u.id, u.name, u.description, u.motivation, u.displayVersion].join(" ") };
    });
    var updateTaskItems = updateTasks().map(function (t) {
      var f = updateTaskById(t.id);
      var uv = f ? updateVersion(f.update) : null;
      return { id: t.id, title: t.title, meta: (uv ? "v" + uv.displayVersion + " · " + uv.internalId : "—") + " · " + statusInfo(t.status).label, search: [t.id, t.title, t.description].join(" ") };
    });
    var stageItems = stages.map(function (s) {
      return { id: s.id, title: s.name, meta: "Etapa · " + stageProgress(s).pct + "%", search: [s.id, s.name, s.objective].join(" ") };
    });
    var taskItems = tasks.map(function (t) {
      return { id: t.id, title: t.title, meta: t.stageId + " · " + statusInfo(t.status).label, search: [t.id, t.title, t.description, t.stageId].join(" ") };
    });
    var systemItems = (reviewCatalog.systems || []).map(function (s) {
      return { id: s.id, title: s.name, meta: s.description, search: [s.id, s.name, s.description].join(" ") };
    });
    var featureItems = (reviewCatalog.features || []).map(function (f) {
      return { id: f.id, title: f.name, meta: f.description, search: [f.id, f.name, f.description].join(" ") };
    });

    var html = group("Actualizaciones", "updates", updateItems) +
      group("Tareas de actualización", "updateTasks", updateTaskItems) +
      group("Etapas", "stages", stageItems) +
      group("Tareas del plan base", "tasks", taskItems) +
      group("Sistemas", "systems", systemItems) +
      group("Funcionalidades", "features", featureItems);

    el.innerHTML = html || '<div class="empty">No hay elementos que coincidan con la búsqueda.</div>';
    updateReviewCount();
  }

  function updateReviewCount() {
    var n = reviewSelectionCount();
    var countEl = document.getElementById("review-count");
    var hintEl = document.getElementById("review-hint");
    var mdBtn = document.getElementById("review-md");
    var txtBtn = document.getElementById("review-txt");
    if (countEl) countEl.textContent = n + " seleccionado" + (n === 1 ? "" : "s");
    if (hintEl) hintEl.textContent = n ? "Listo para generar el expediente." : "Sin selección.";
    if (mdBtn) mdBtn.disabled = n === 0;
    if (txtBtn) txtBtn.disabled = n === 0;
  }

  function openReviewModal() {
    renderReviewList();
    openModal("review-modal");
  }

  function proposalFields() {
    var systems = Array.prototype.slice.call(document.querySelectorAll("#prop-systems input:checked")).map(function (i) { return i.value; });
    var features = Array.prototype.slice.call(document.querySelectorAll("#prop-features input:checked")).map(function (i) { return i.value; });
    return {
      id: nextUpdateId(),
      displayVersion: nextDisplayVersion(),
      name: (document.getElementById("prop-name").value || "").trim(),
      description: (document.getElementById("prop-description").value || "").trim(),
      objective: (document.getElementById("prop-description").value || "").trim(),
      motivation: (document.getElementById("prop-motivation").value || "").trim(),
      changeType: document.getElementById("prop-type").value,
      priority: document.getElementById("prop-priority").value,
      affectedSystems: systems,
      affectedFeatures: features,
      relatedTasks: (document.getElementById("prop-related").value || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean),
      observations: (document.getElementById("prop-observations").value || "").trim()
    };
  }

  function proposalJson(p) {
    return JSON.stringify({
      id: p.id,
      displayVersion: p.displayVersion || nextDisplayVersion(),
      name: p.name,
      objective: p.objective || p.description,
      status: "PROPUESTA",
      changeType: p.changeType,
      priority: p.priority,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      description: p.description,
      motivation: p.motivation || "Pendiente de completar.",
      affectedSystems: p.affectedSystems,
      affectedFeatures: p.affectedFeatures,
      relatedStages: [],
      relatedTasks: p.relatedTasks || [],
      relatedUpdates: [],
      dependencies: [],
      document: "docs/updates/" + p.id + ".md",
      approval: {
        required: true,
        status: "PENDIENTE",
        approvedBy: null,
        approvedAt: null,
        basis: p.observations || "Pendiente de aprobación del usuario."
      },
      acceptanceCriteria: [],
      tasks: [],
      groups: [],
      observations: p.observations ? [p.observations] : [],
      implementationLog: [],
      reviewExports: []
    }, null, 2);
  }

  function buildProposalDocument(fmt, p) {
    var systems = p.affectedSystems.map(function (id) {
      var s = systemById[id];
      return id + (s ? " · " + s.name : "");
    });
    var features = p.affectedFeatures.map(function (id) {
      var f = featureById[id];
      return id + (f ? " · " + f.name : "");
    });
    var lines = [];
    lines.push(docHeading(fmt, 1, p.id + " · " + p.name));
    lines.push(docHeading(fmt, 2, "Identificación"));
    lines.push(docList(fmt, [
      "ID: " + p.id,
      "Versión de presentación propuesta: " + (p.displayVersion || nextDisplayVersion()),
      "Estado: PROPUESTA (no aprobada, no implementable todavía)",
      "Tipo de cambio: " + updateTypeLabel(p.changeType),
      "Prioridad: " + (PRIORITY_LABEL[p.priority] || p.priority),
      "Creada: " + new Date().toISOString(),
      "Documento propuesto: docs/updates/" + p.id + ".md"
    ]));
    lines.push(docHeading(fmt, 2, "Descripción"));
    lines.push(p.description || MISSING);
    lines.push(docHeading(fmt, 2, "Objetivo principal"));
    lines.push(p.objective || p.description || MISSING);
    lines.push(docHeading(fmt, 2, "Motivo y justificación"));
    lines.push(p.motivation || "Pendiente de completar por el agente o el usuario.");
    lines.push(docHeading(fmt, 2, "Sistemas afectados"));
    lines.push(docList(fmt, systems, "Ninguno seleccionado."));
    lines.push(docHeading(fmt, 2, "Funcionalidades relacionadas"));
    lines.push(docList(fmt, features, "Ninguna seleccionada."));
    lines.push(docHeading(fmt, 2, "Tareas históricas relacionadas"));
    lines.push(docList(fmt, p.relatedTasks || [], "Ninguna indicada."));
    lines.push(docHeading(fmt, 2, "Qué no funciona o qué no satisface al usuario"));
    lines.push(p.observations || "Pendiente de completar. Añadir la crítica concreta y el comportamiento esperado.");
    lines.push(docHeading(fmt, 2, "Cómo funciona actualmente"));
    lines.push("Pendiente de contrastar con el código real por el agente que procese la propuesta. No se afirma nada no verificado.");
    lines.push(docHeading(fmt, 2, "Qué se quiere cambiar"));
    lines.push("Pendiente de detallar. Mantener separado de la descripción general.");
    lines.push(docHeading(fmt, 2, "Partes del código posiblemente implicadas"));
    lines.push(docList(fmt, [], "No documentado todavía. El agente debe localizarlas en el código real."));
    lines.push(docHeading(fmt, 2, "Qué se conservará"));
    lines.push(docList(fmt, [], "Pendiente de definir."));
    lines.push(docHeading(fmt, 2, "Qué se modificará"));
    lines.push(docList(fmt, [], "Pendiente de definir."));
    lines.push(docHeading(fmt, 2, "Qué se añadirá o eliminará"));
    lines.push(docList(fmt, [], "Pendiente de definir."));
    lines.push(docHeading(fmt, 2, "Criterios de aceptación"));
    lines.push(docList(fmt, [], "Pendiente de definir antes de aprobar la actualización."));
    lines.push(docHeading(fmt, 2, "Tareas propuestas"));
    lines.push(docList(fmt, [], "Pendiente de convertir en tareas " + p.id + "-TNN con dependencias y pruebas."));
    lines.push(docHeading(fmt, 2, "Pruebas que verificarán la corrección"));
    lines.push(docList(fmt, [], "Pendiente de definir."));
    lines.push(docHeading(fmt, 2, "Observaciones"));
    lines.push(p.observations || "Sin observaciones adicionales.");
    lines.push(docHeading(fmt, 2, "Aprobación"));
    lines.push("Estado: PENDIENTE. Esta propuesta no se aprueba automáticamente. El usuario debe autorizarla y el agente debe registrar `approvedBy`, `approvedAt` y `basis` en el tracker.");
    lines.push(docHeading(fmt, 2, "Bloque JSON para el tracker"));
    lines.push(fmt === "txt" ? proposalJson(p) : "```json\n" + proposalJson(p) + "\n```");
    return lines.join("\n\n");
  }

  function proposalValid(p) {
    if (!p.name) { toast("La propuesta necesita un nombre"); return false; }
    if (!p.description) { toast("La propuesta necesita una descripción"); return false; }
    var unknown = (p.relatedTasks || []).filter(function (id) {
      return id.indexOf("UPD-") === 0 || !taskById[id] || (taskById[id] && taskById[id].updateId);
    });
    if (unknown.length) {
      toast("Tareas históricas no encontradas: " + unknown.join(", "));
      return false;
    }
    return true;
  }

  function saveDraft(p) {
    try {
      var raw = localStorage.getItem("gi-update-drafts");
      var drafts = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(drafts)) drafts = [];
      drafts = drafts.filter(function (d) { return d.id !== p.id; });
      drafts.unshift({ id: p.id, name: p.name, savedAt: new Date().toISOString(), data: p });
      localStorage.setItem("gi-update-drafts", JSON.stringify(drafts.slice(0, 10)));
      renderDrafts();
    } catch (e) { /* localStorage puede estar restringido en file:// */ }
  }

  function renderDrafts() {
    var box = document.getElementById("draft-box");
    if (!box) return;
    var drafts = [];
    try {
      var raw = localStorage.getItem("gi-update-drafts");
      drafts = raw ? JSON.parse(raw) : [];
    } catch (e) { drafts = []; }
    if (!Array.isArray(drafts) || !drafts.length) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }
    box.hidden = false;
    box.innerHTML = "<strong>Borradores locales</strong> (no son la fuente canónica):<ul>" +
      drafts.map(function (d, i) {
        return '<li><button type="button" class="chip" data-load-draft="' + i + '">' + esc(d.id) + " · " + esc(d.name) + "</button> " +
          esc(fmtDate(d.savedAt)) + "</li>";
      }).join("") + "</ul>";
  }

  function loadDraft(index) {
    var drafts = [];
    try { drafts = JSON.parse(localStorage.getItem("gi-update-drafts") || "[]"); } catch (e) { drafts = []; }
    var d = drafts[index];
    if (!d || !d.data) return;
    var p = d.data;
    document.getElementById("prop-name").value = p.name || "";
    document.getElementById("prop-description").value = p.description || "";
    document.getElementById("prop-motivation").value = p.motivation || "";
    document.getElementById("prop-type").value = p.changeType || "MEJORA";
    document.getElementById("prop-priority").value = p.priority || "P2";
    document.getElementById("prop-related").value = (p.relatedTasks || []).join(", ");
    document.getElementById("prop-observations").value = p.observations || "";
    Array.prototype.forEach.call(document.querySelectorAll("#prop-systems input"), function (i) {
      i.checked = (p.affectedSystems || []).indexOf(i.value) !== -1;
    });
    Array.prototype.forEach.call(document.querySelectorAll("#prop-features input"), function (i) {
      i.checked = (p.affectedFeatures || []).indexOf(i.value) !== -1;
    });
    toast("Borrador " + p.id + " cargado");
  }

  function renderProposalOptions() {
    var systemsEl = document.getElementById("prop-systems");
    var featuresEl = document.getElementById("prop-features");
    if (!systemsEl || !featuresEl) return;
    systemsEl.innerHTML = (reviewCatalog.systems || []).map(function (s) {
      return '<label><input type="checkbox" value="' + esc(s.id) + '"> <span><strong>' + esc(s.id) + "</strong> · " + esc(s.name) + "</span></label>";
    }).join("") || '<span class="hint">No hay sistemas catalogados.</span>';
    featuresEl.innerHTML = (reviewCatalog.features || []).map(function (f) {
      return '<label><input type="checkbox" value="' + esc(f.id) + '"> <span><strong>' + esc(f.id) + "</strong> · " + esc(f.name) + "</span></label>";
    }).join("") || '<span class="hint">No hay funcionalidades catalogadas.</span>';
  }

  function updateProposalMeta() {
    var idEl = document.getElementById("proposal-id");
    var metaEl = document.getElementById("proposal-meta");
    var id = nextUpdateId();
    var displayVersion = nextDisplayVersion();
    if (idEl) idEl.textContent = "ID propuesto: " + id + " · versión " + displayVersion;
    if (metaEl) {
      metaEl.innerHTML = '<p class="hint">Al descargar, guarda el archivo como <code>docs/updates/' + esc(id) +
        '.md</code>, registra la actualización en <code>updates</code> con <code>displayVersion: "' + esc(displayVersion) + '"</code> y ejecuta <code>python3 tools/sync-dashboard.py</code>. ' +
        "El navegador no puede escribir en el proyecto desde <code>file://</code>.</p>";
    }
  }

  function openProposalModal() {
    renderProposalOptions();
    renderDrafts();
    updateProposalMeta();
    openModal("proposal-modal");
  }

  function dateStamp() {
    var d = new Date();
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + pad(d.getHours()) + pad(d.getMinutes());
  }

  function downloadProposal(fmt) {
    var p = proposalFields();
    if (!proposalValid(p)) return;
    saveDraft(p);
    var text = buildProposalDocument(fmt, p);
    downloadText(p.id + "-propuesta." + fmt, text, fmt === "md" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8");
    toast("Propuesta descargada. Guárdala en docs/updates/ y registra " + p.id + " en el tracker.");
  }

  function downloadReview(fmt) {
    if (reviewSelectionCount() === 0) {
      toast("Selecciona al menos un elemento para el expediente");
      return;
    }
    var text = buildReviewDocument(fmt);
    downloadText("expediente-revision-" + dateStamp() + "." + fmt, text,
      fmt === "md" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8");
  }


  var DATA_URL = "data.json";
  var refreshing = false;

  // Validación de forma mínima y de coherencia con los derivados embebidos.
  // No reimplementa validate() de Python: solo evita aplicar un JSON que el
  // validador rechazaría o que dejaría al panel con KPIs de dos versiones
  // distintas (AGENTS.md:369, «No inventar estados en el panel»).
  function formaTrackerValida(next) {
    if (!next || typeof next !== "object" || Array.isArray(next)) return false;
    if (!next.meta || typeof next.meta !== "object") return false;
    if (!Array.isArray(next.tasks) || !Array.isArray(next.updates) || !Array.isArray(next.stages)) return false;
    return next.updates.every(function (u) { return !!u && typeof u.id === "string" && u.id.length > 0; });
  }

  function formaDataValida(payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
    if (!formaTrackerValida(payload.tracker)) return false;
    var derivada = payload.derivada;
    if (!derivada || typeof derivada !== "object" || Array.isArray(derivada)) return false;
    if (derivada.origen !== "tools/sync-dashboard.py:vista_derivada") return false;
    return !!derivada.derivadoDe && derivada.derivadoDe === payload.tracker.meta.lastUpdated;
  }

  function refreshData(showToast) {
    if (refreshing) return;
    if (window.location.protocol === "file:") {
      setDataSource("embebidos (file://)", "ok");
      if (showToast) {
        toast("Con file:// no se puede releer data.json. Abre el panel por HTTP para actualizar sin recargar.");
      }
      return;
    }
    var btn = document.getElementById("reload-btn");
    refreshing = true;
    if (btn) btn.disabled = true;
    var url = DATA_URL + "?t=" + Date.now();
    fetch(url, { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.text();
      })
      .then(function (text) {
        var next = JSON.parse(text);
        if (!formaDataValida(next)) {
          throw new Error("data.json inválido o desfasado respecto a su derivada");
        }
        var scrollY = window.scrollY;
        var keepVersion = state.versionId;
        DERIVED = next.derivada;
        applyTrackerData(next.tracker);
        state.versionId = keepVersion && versionById(keepVersion) ? keepVersion : null;
        renderAll();
        if (window.scrollTo) window.scrollTo(0, scrollY);
        setDataSource("data.json en vivo", "ok");
        if (showToast) toast("Datos actualizados sin recargar");
      })
      .catch(function (error) {
        // Nunca se marca "ok": se conservan los embebidos y sus derivados.
        setDataSource("embebidos (data.json rechazado)", "warn");
        if (showToast) {
          toast("No se aplicó data.json: " + error.message + ". Ejecuta tools/sync-dashboard.py.");
        }
      })
      .then(function () {
        refreshing = false;
        if (btn) btn.disabled = false;
      });
  }

  var AUTO_KEY = "gi-auto-reload";
  var autoTimer = null;

  function autoEnabled() {
    try { return localStorage.getItem(AUTO_KEY) === "1"; } catch (e) { return false; }
  }

  function setAuto(on) {
    try { localStorage.setItem(AUTO_KEY, on ? "1" : "0"); } catch (e) { /* ignorar */ }
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    var btn = document.getElementById("auto-btn");
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.textContent = on ? "Auto: 10 s" : "Auto: off";
    if (on) {
      autoTimer = setInterval(function () { refreshData(false); }, 10000);
    }
  }

  var THEME_KEY = "gi-theme";
  var SUN_ICON = '<circle cx="10" cy="10" r="4"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M15.7 4.3l-1.4 1.4M5.7 14.3l-1.4 1.4"/>';
  var MOON_ICON = '<path d="M16 12.2A6.8 6.8 0 0 1 7.8 4 7 7 0 1 0 16 12.2z"/>';

  function setTheme(theme) {
    var t = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* ignorar */ }
    var btn = document.getElementById("theme-btn");
    if (btn) {
      btn.setAttribute("aria-pressed", t === "light" ? "true" : "false");
      btn.setAttribute("aria-label", t === "light" ? "Cambiar a tema oscuro" : "Cambiar a tema claro");
    }
    var icon = document.getElementById("theme-icon");
    if (icon) icon.innerHTML = t === "light" ? MOON_ICON : SUN_ICON;
    var label = document.getElementById("theme-label");
    if (label) label.textContent = t === "light" ? "Oscuro" : "Claro";
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", t === "light" ? "#f5f8fd" : "#04070f");
  }

  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) { /* ignorar */ }
    if (!saved && window.matchMedia) {
      saved = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    setTheme(saved || "dark");
  }

  function closest(el, selector) {
    while (el && el.nodeType === 1) {
      if (el.matches && el.matches(selector)) return el;
      el = el.parentElement;
    }
    return null;
  }

  function updateScrollUi() {
    var links = Array.prototype.slice.call(document.querySelectorAll("#nav-links a"));
    var y = (window.scrollY || window.pageYOffset || 0) + 100;
    var active = links[0] || null;
    links.forEach(function (a) {
      var target = document.querySelector(a.getAttribute("href"));
      if (!target) return;
      var rect = target.getBoundingClientRect ? target.getBoundingClientRect() : null;
      var top = rect ? rect.top + (window.scrollY || window.pageYOffset || 0) : target.offsetTop;
      if (top <= y) active = a;
    });
    links.forEach(function (a) {
      var on = a === active;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    var toTop = document.getElementById("to-top");
    if (toTop) toTop.classList.toggle("show", (window.scrollY || 0) > 700);
  }

  function clearFilters() {
    state.search = "";
    state.status = "ALL";
    state.stage = "ALL";
    state.priority = "ALL";
    restoreFilters();
    renderTasks();
    saveUiState();
  }

  function initEvents() {
    var search = document.getElementById("search");
    var status = document.getElementById("status-filter");
    var stage = document.getElementById("stage-filter");
    var priority = document.getElementById("priority-filter");
    var sort = document.getElementById("sort-filter");
    var group = document.getElementById("group-toggle");

    search.addEventListener("input", function () { state.search = this.value; renderTasks(); saveUiState(); });
    status.addEventListener("change", function () { state.status = this.value; renderTasks(); saveUiState(); });
    stage.addEventListener("change", function () { state.stage = this.value; renderTasks(); saveUiState(); });
    priority.addEventListener("change", function () { state.priority = this.value; renderTasks(); saveUiState(); });
    sort.addEventListener("change", function () { state.sort = this.value; renderTasks(); saveUiState(); });
    group.addEventListener("change", function () { state.groupByStage = this.checked; renderTasks(); saveUiState(); });

    document.getElementById("clear-btn").addEventListener("click", clearFilters);

    document.getElementById("expand-btn").addEventListener("click", function () {
      Array.prototype.forEach.call(document.querySelectorAll("details.task"), function (d) { d.open = true; });
      toast("Tareas visibles expandidas");
    });
    document.getElementById("collapse-btn").addEventListener("click", function () {
      Array.prototype.forEach.call(document.querySelectorAll("details.task"), function (d) { d.open = false; });
      toast("Tareas contraídas");
    });

    document.getElementById("reload-btn").addEventListener("click", function () {
      refreshData(true);
    });

    document.getElementById("auto-btn").addEventListener("click", function () {
      setAuto(!autoEnabled());
      toast(autoEnabled() ? "Actualización automática cada 10 s" : "Actualización automática desactivada");
    });

    document.getElementById("theme-btn").addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
      setTheme(next);
      toast(next === "light" ? "Tema claro activado" : "Tema oscuro activado");
    });

    var selectorEl = document.getElementById("version-selector");
    if (selectorEl) selectorEl.addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight" && ev.key !== "Home" && ev.key !== "End") return;
      var items = Array.prototype.slice.call(selectorEl.querySelectorAll("button[data-select-version]"));
      if (!items.length) return;
      var idx = items.indexOf(document.activeElement);
      if (idx === -1) idx = 0;
      var next = idx;
      if (ev.key === "ArrowLeft") next = Math.max(0, idx - 1);
      else if (ev.key === "ArrowRight") next = Math.min(items.length - 1, idx + 1);
      else if (ev.key === "Home") next = 0;
      else if (ev.key === "End") next = items.length - 1;
      ev.preventDefault();
      items[next].focus();
    });

    document.getElementById("decisions-toggle").addEventListener("click", function () {
      state.hideResolved = !state.hideResolved;
      resetScrollArea("decision-list");
      renderDecisions();
      saveUiState();
    });

    var auditFilter = document.getElementById("audit-finding-filter");
    if (auditFilter) auditFilter.addEventListener("change", renderAudits);

    var modeBtn = document.getElementById("version-mode-btn");
    if (modeBtn) modeBtn.addEventListener("click", function () {
      state.versionMode = state.versionMode === "descriptive" ? "compact" : "descriptive";
      saveVersionMode(state.versionMode);
      renderVersionSelector();
      saveUiState();
      toast(state.versionMode === "descriptive" ? "Vista descriptiva activada" : "Vista compacta activada");
    });

    var newUpdateBtn = document.getElementById("new-update-btn");
    if (newUpdateBtn) newUpdateBtn.addEventListener("click", openProposalModal);
    var proposalForm = document.getElementById("proposal-form");
    if (proposalForm) proposalForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      downloadProposal("md");
    });
    var reviewBtn = document.getElementById("review-btn");
    if (reviewBtn) reviewBtn.addEventListener("click", openReviewModal);

    var propMd = document.getElementById("proposal-md");
    if (propMd) propMd.addEventListener("click", function () { downloadProposal("md"); });
    var propTxt = document.getElementById("proposal-txt");
    if (propTxt) propTxt.addEventListener("click", function () { downloadProposal("txt"); });
    var propJson = document.getElementById("proposal-json");
    if (propJson) propJson.addEventListener("click", function () {
      var p = proposalFields();
      if (!proposalValid(p)) return;
      saveDraft(p);
      copyText(proposalJson(p));
    });

    var reviewMd = document.getElementById("review-md");
    if (reviewMd) reviewMd.addEventListener("click", function () { downloadReview("md"); });
    var reviewTxt = document.getElementById("review-txt");
    if (reviewTxt) reviewTxt.addEventListener("click", function () { downloadReview("txt"); });

    var reviewSearch = document.getElementById("review-search");
    if (reviewSearch) reviewSearch.addEventListener("input", function () {
      state.reviewQuery = this.value;
      renderReviewList();
    });
    var reviewAll = document.getElementById("review-all");
    if (reviewAll) reviewAll.addEventListener("click", function () {
      Array.prototype.forEach.call(document.querySelectorAll("#review-list input[data-review-type]"), function (input) {
        state.review[input.getAttribute("data-review-type")][input.getAttribute("data-review-id")] = true;
        input.checked = true;
      });
      updateReviewCount();
    });
    var reviewNone = document.getElementById("review-none");
    if (reviewNone) reviewNone.addEventListener("click", function () {
      state.review = { stages: {}, tasks: {}, updateTasks: {}, features: {}, systems: {}, updates: {} };
      renderReviewList();
    });

    document.addEventListener("change", function (ev) {
      var input = ev.target;
      if (!input || input.tagName !== "INPUT" || input.type !== "checkbox") return;
      var type = input.getAttribute("data-review-type");
      var id = input.getAttribute("data-review-id");
      if (!type || !id) return;
      if (!state.review[type]) state.review[type] = {};
      if (input.checked) state.review[type][id] = true;
      else delete state.review[type][id];
      updateReviewCount();
    });

    // Lightbox de recursos (T40): botones propios, guardados por existencia de elementos.
    var lbClose = document.getElementById("res-lb-close");
    if (lbClose) lbClose.addEventListener("click", closeResLightbox);
    var lbPrev = document.getElementById("res-lb-prev");
    if (lbPrev) lbPrev.addEventListener("click", function () { stepResLightbox(-1); });
    var lbNext = document.getElementById("res-lb-next");
    if (lbNext) lbNext.addEventListener("click", function () { stepResLightbox(1); });
    var resLb = resLightboxEl();
    if (resLb) resLb.addEventListener("click", function (ev) { if (ev.target === resLb) closeResLightbox(); });

    document.addEventListener("toggle", function (ev) {
      var d = ev.target;
      if (!d || !d.open || !d.classList || !d.classList.contains("task")) return;
      var mount = d.querySelector ? d.querySelector("[data-res-task]") : null;
      if (mount) fillResMount(mount);
    }, true);

    document.getElementById("to-top").addEventListener("click", function () {
      try { window.scrollTo({ top: 0, behavior: motionMode() }); } catch (e) { window.scrollTo(0, 0); }
    });

    document.addEventListener("click", function (ev) {
      var el = closest(ev.target, "[data-res-src]");
      if (el) {
        ev.preventDefault();
        openResLightbox(el.getAttribute("data-res-src"), closest(ev.target, "[data-res-scope]"));
        return;
      }
      el = closest(ev.target, "[data-close-modal]");
      if (el) {
        ev.preventDefault();
        closeModal(el.getAttribute("data-close-modal"));
        return;
      }
      el = closest(ev.target, "[data-select-version]");
      if (el) {
        ev.preventDefault();
        selectVersion(el.getAttribute("data-select-version"), { updateHash: true, scroll: true });
        return;
      }
      el = closest(ev.target, "[data-focus-update]");
      if (el) {
        ev.preventDefault();
        focusUpdate(el.getAttribute("data-focus-update"), { updateHash: true });
        return;
      }
      el = closest(ev.target, "[data-load-draft]");
      if (el) {
        ev.preventDefault();
        loadDraft(parseInt(el.getAttribute("data-load-draft"), 10) || 0);
        return;
      }
      el = closest(ev.target, "[data-focus-task]");
      if (el) {
        ev.preventDefault();
        focusTask(el.getAttribute("data-focus-task"), { updateHash: true });
        return;
      }
      el = closest(ev.target, "[data-task-link]");
      if (el) {
        ev.preventDefault();
        focusTask(el.getAttribute("data-task-link"), { updateHash: true });
        return;
      }
      el = closest(ev.target, "[data-stage-jump]");
      if (el) {
        ev.preventDefault();
        state.stage = el.getAttribute("data-stage-jump");
        restoreFilters();
        renderTasks();
        saveUiState();
        scrollToTasks();
        return;
      }
      el = closest(ev.target, "[data-status-filter]");
      if (el) {
        ev.preventDefault();
        state.status = el.getAttribute("data-status-filter");
        restoreFilters();
        renderTasks();
        saveUiState();
        scrollToTasks();
        toast("Filtro: " + statusInfo(state.status).label);
        return;
      }
      el = closest(ev.target, "[data-version-history-toggle]");
      if (el) {
        state.versionHistoryAll = !state.versionHistoryAll;
        renderVersionHistory(selectedVersion());
        saveUiState();
        return;
      }
      el = closest(ev.target, "[data-history-toggle]");
      if (el) {
        state.historyAll = !state.historyAll;
        renderGlobalHistory();
        saveUiState();
        return;
      }
      el = closest(ev.target, "[data-clear-filters]");
      if (el) {
        clearFilters();
      }
    });

    document.addEventListener("keydown", function (ev) {
      if (resLightboxOpen()) {
        if (ev.key === "Escape") {
          ev.preventDefault();
          closeResLightbox();
          return;
        }
        if (ev.key === "ArrowLeft") {
          ev.preventDefault();
          stepResLightbox(-1);
          return;
        }
        if (ev.key === "ArrowRight") {
          ev.preventDefault();
          stepResLightbox(1);
          return;
        }
        if (ev.key === "Tab") {
          var lb = resLightboxEl();
          var f = lb ? Array.prototype.slice.call(lb.querySelectorAll("button")) : [];
          if (f.length) {
            ev.preventDefault();
            var i = f.indexOf(document.activeElement);
            var next = ev.shiftKey
              ? (i <= 0 ? f.length - 1 : i - 1)
              : (i === -1 || i === f.length - 1 ? 0 : i + 1);
            f[next].focus();
          }
          return;
        }
        return;
      }
      if (ev.key === "Escape" && anyModalOpen()) {
        ev.preventDefault();
        closeAllModals();
        return;
      }
      if (ev.key === "Tab") {
        var openModalEl = anyModalOpen();
        if (openModalEl) {
          var f = focusableIn(openModalEl);
          if (!f.length) {
            ev.preventDefault();
            return;
          }
          var active = document.activeElement;
          var inside = openModalEl === active ||
            (openModalEl.contains && openModalEl.contains(active));
          if (!inside) {
            ev.preventDefault();
            f[0].focus();
            return;
          }
          var first = f[0], last = f[f.length - 1];
          if (ev.shiftKey && active === first) {
            ev.preventDefault(); last.focus();
          } else if (!ev.shiftKey && active === last) {
            ev.preventDefault(); first.focus();
          }
          return;
        }
      }
      if (ev.key === "Enter" || ev.key === " ") {
        var el = closest(ev.target, "[data-stage-jump]");
        if (el) {
          ev.preventDefault();
          state.stage = el.getAttribute("data-stage-jump");
          restoreFilters();
          renderTasks();
          saveUiState();
          scrollToTasks();
        }
      }
      var tag = (ev.target && ev.target.tagName ? ev.target.tagName : "").toLowerCase();
      var typing = tag === "input" || tag === "select" || tag === "textarea";
      if (ev.key === "/" && !typing && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
        ev.preventDefault();
        search.focus();
        search.select();
      }
      if (ev.key === "Escape" && ev.target === search) {
        if (search.value) {
          search.value = "";
          state.search = "";
          renderTasks();
          saveUiState();
        } else {
          search.blur();
        }
      }
    });

    window.addEventListener("hashchange", handleHash);
    window.addEventListener("beforeunload", saveUiState);

    var ticking = false;
    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        updateScrollUi();
        ticking = false;
      });
    }, { passive: true });
  }

  loadUiState();
  initTheme();
  populateFilters();
  restoreFilters();
  setupScrollAreas();
  renderAll();
  baInit();
  initEvents();
  setAuto(autoEnabled());
  setDataSource(window.location.protocol === "file:" ? "embebidos (file://)" : "cargando…", window.location.protocol === "file:" ? "ok" : "warn");
  if (window.location.protocol !== "file:") refreshData(false);
  handleHash();
  updateScrollUi();
})();
