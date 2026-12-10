(function () {
  "use strict";

  const SESSION_KEY = "samsung-event-dashboard.supabase-session.v1";
  const AUTH_RETURN_EVENT_KEY = "samsung-event-dashboard.auth-return-event.v1";
  const PRODUCTION_REDIRECT_URL = "https://bruinlin.github.io/samsung-event-dashboard/";
  const LOCAL_REDIRECT_URL = "http://localhost:3000/";
  const WORKSTREAM_STATUSES = ["Planning", "In Progress", "Under Review", "Completed", "Blocked"];
  const STAGE_STATUSES = ["Planning", "In Progress", "Under Review", "Completed", "Blocked"];
  const config = window.DASHBOARD_CONFIG || {};
  const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(String(config.supabaseUrl || "")) &&
    Boolean(config.supabasePublishableKey) &&
    !String(config.supabaseUrl).includes("YOUR_PROJECT") &&
    !String(config.supabasePublishableKey).includes("YOUR_SUPABASE");

  const state = {
    configured,
    connection: configured ? "connecting" : "local",
    session: null,
    access: { globalRole: "", eventRoles: {} },
    activeEventId: "",
    hooks: {},
    pendingAction: null,
    realtime: null,
    realtimeGeneration: 0,
    realtimeEventId: "",
    realtimeConnecting: false,
    realtimeAttempts: 0,
    realtimeCleanup: null,
    realtimeReconnectTimer: null,
    realtimeRefreshTimer: null,
    realtimeConnectTimer: null,
    realtimeHeartbeat: null,
    editContext: null,
    editOpening: false,
    accessRefreshPromise: null,
    sessionRefresh: null
  };

  const byId = (id) => document.getElementById(id);
  const cloneData = (value) => typeof structuredClone === "function"
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));

  function notify(message) {
    if (typeof state.hooks.showToast === "function") state.hooks.showToast(message);
  }

  function baseHeaders(authenticated = false) {
    const token = authenticated && state.session?.access_token
      ? state.session.access_token
      : config.supabasePublishableKey;
    return {
      apikey: config.supabasePublishableKey,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    };
  }

  async function request(path, options = {}, authenticated = false) {
    if (!configured) throw new Error("Supabase connection is not configured.");
    if (authenticated) await ensureFreshSession();
    const response = await fetch(`${String(config.supabaseUrl).replace(/\/$/, "")}${path}`, {
      ...options,
      headers: { ...baseHeaders(authenticated), ...(options.headers || {}) }
    });
    const text = await response.text();
    let payload = null;
    try { payload = text ? JSON.parse(text) : null; }
    catch { payload = text; }
    if (!response.ok) {
      const message = payload?.message || payload?.msg || payload?.error_description || payload?.error || `Request failed (${response.status})`;
      const error = new Error(message);
      error.status = response.status;
      error.code = payload?.code || "";
      throw error;
    }
    return payload;
  }

  function rpc(name, body, authenticated = false) {
    return request(`/rest/v1/rpc/${encodeURIComponent(name)}`, {
      method: "POST",
      body: JSON.stringify(body || {})
    }, authenticated);
  }

  function saveSession(session) {
    state.session = session || null;
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else {
      localStorage.removeItem(SESSION_KEY);
      stopRealtime();
    }
  }

  function restoreSession() {
    try {
      const stored = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      if (stored?.access_token && stored?.refresh_token) state.session = stored;
    } catch {
      localStorage.removeItem(SESSION_KEY);
    }
  }

  function authRedirectUrl() {
    const origin = String(window.location.origin || "");
    if (origin === "https://bruinlin.github.io") return PRODUCTION_REDIRECT_URL;
    if (origin === "http://localhost:3000") return LOCAL_REDIRECT_URL;
    throw new Error("Open the Dashboard through the production URL or http://localhost:3000 before requesting an email sign-in link.");
  }

  function rememberReturnEvent() {
    const hash = String(window.location.hash || "");
    if (/^#[A-Za-z0-9_-]+$/.test(hash)) sessionStorage.setItem(AUTH_RETURN_EVENT_KEY, hash);
    else sessionStorage.removeItem(AUTH_RETURN_EVENT_KEY);
  }

  function consumeAuthCallback() {
    const fragment = new URLSearchParams(String(window.location.hash || "").replace(/^#/, ""));
    const query = new URLSearchParams(window.location.search || "");
    const error = fragment.get("error_description") || query.get("error_description") || "";
    const accessToken = fragment.get("access_token");
    const refreshToken = fragment.get("refresh_token");
    const returnHash = sessionStorage.getItem(AUTH_RETURN_EVENT_KEY) || "";

    if (accessToken && refreshToken) {
      saveSession(normalizeSession({
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: fragment.get("expires_in"),
        token_type: fragment.get("token_type")
      }));
      sessionStorage.removeItem(AUTH_RETURN_EVENT_KEY);
      window.history.replaceState(null, "", `${window.location.pathname}${returnHash}`);
      return { success: true, error: "" };
    }
    if (error) {
      window.history.replaceState(null, "", `${window.location.pathname}${returnHash}`);
      return { success: false, error };
    }
    return { success: false, error: "" };
  }

  async function ensureFreshSession() {
    if (!state.session?.refresh_token) throw new Error("Please sign in first.");
    const expiresAt = Number(state.session.expires_at || 0) * 1000;
    if (expiresAt && expiresAt - Date.now() > 60000) return state.session;
    const previous = state.session;
    if (state.sessionRefresh?.session === previous) return state.sessionRefresh.promise;
    const refresh = { session: previous, promise: null };
    refresh.promise = (async () => {
      const refreshed = await request("/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        body: JSON.stringify({ refresh_token: previous.refresh_token })
      }, false);
      // A late response must not resurrect a signed-out or replaced session.
      if (state.session !== previous) throw new Error("Session changed during refresh.");
      const session = normalizeSession(refreshed);
      saveSession(session);
      return session;
    })().finally(() => {
      if (state.sessionRefresh === refresh) state.sessionRefresh = null;
    });
    state.sessionRefresh = refresh;
    return refresh.promise;
  }

  function normalizeSession(payload) {
    const expiresIn = Number(payload?.expires_in || 3600);
    return {
      access_token: payload?.access_token || "",
      refresh_token: payload?.refresh_token || "",
      token_type: payload?.token_type || "bearer",
      expires_at: payload?.expires_at || Math.floor(Date.now() / 1000) + expiresIn,
      user: payload?.user || state.session?.user || null
    };
  }

  function eventLabel(eventId) {
    return (window.EVENT_INDEX?.events || []).find((event) => event.eventId === eventId)?.label || eventId || "Dashboard";
  }

  function roleLabel(eventId) {
    if (!state.session) return "Public Viewer";
    const role = effectiveRole(eventId);
    return `${eventLabel(eventId)} · ${role === "authenticated" ? "No Access" : role[0].toUpperCase() + role.slice(1)}`;
  }

  function accessSummary() {
    const entries = (window.EVENT_INDEX?.events || []).map((event) => {
      const role = effectiveRole(event.eventId);
      return role === "authenticated" || role === "guest" ? "" : `${event.label} · ${role[0].toUpperCase() + role.slice(1)}`;
    }).filter(Boolean);
    return entries.length ? entries.join("，") : "无活动权限";
  }

  function sessionIsInvalid(error) {
    const message = String(error?.message || "");
    return error?.status === 401 || (error?.status === 400 && /refresh[ _-]?token|invalid_grant/i.test(message));
  }

  async function loadAccess({ notifyOnFailure = false } = {}) {
    if (!state.session?.access_token) {
      state.access = { globalRole: "", eventRoles: {} };
      renderAccess();
      return state.access;
    }
    try {
      const result = await rpc("get_my_dashboard_access", {}, true);
      state.access = {
        globalRole: result?.global_role || "",
        eventRoles: result?.event_roles || {}
      };
    } catch (error) {
      if (sessionIsInvalid(error)) {
        saveSession(null);
        state.access = { globalRole: "", eventRoles: {} };
      } else if (notifyOnFailure) {
        notify("权限刷新暂不可用，已保留上次权限。请稍后重试。");
      }
    }
    renderAccess();
    refreshAccessUi();
    if (state.activeEventId) subscribe(state.activeEventId);
    return state.access;
  }

  function refreshAccess(options = {}) {
    if (state.accessRefreshPromise) return state.accessRefreshPromise;
    state.accessRefreshPromise = loadAccess(options).finally(() => { state.accessRefreshPromise = null; });
    return state.accessRefreshPromise;
  }

  function effectiveRole(eventId) {
    if (!state.session) return "guest";
    if (state.access.globalRole === "admin") return "admin";
    return state.access.eventRoles?.[eventId] || "authenticated";
  }

  function canDownload(eventId) {
    return ["viewer", "editor", "admin"].includes(effectiveRole(eventId));
  }

  function canEdit(eventId) {
    return ["editor", "admin"].includes(effectiveRole(eventId));
  }

  function renderAccess() {
    const role = effectiveRole(state.activeEventId);
    const authState = byId("auth-state");
    const authButton = byId("auth-button");
    const passwordButton = byId("change-password-button");
    const mode = byId("collaboration-mode");
    if (!authState || !authButton || !mode) return;
    const email = state.session?.user?.email || "";
    authState.textContent = roleLabel(state.activeEventId);
    authState.dataset.role = role;
    authButton.textContent = state.session ? "Sign out" : "Sign in";
    authButton.dataset.authAction = state.session ? "sign-out" : "sign-in";
    if (passwordButton) passwordButton.hidden = !state.session;
    if (byId("my-access-button")) byId("my-access-button").hidden = !state.session;
    mode.textContent = !configured
      ? "Local data · Read only"
      : state.connection === "online"
        ? `Live collaboration${email ? ` · ${email}` : ""}`
        : state.connection === "degraded"
          ? "Local data · Save unavailable"
          : "Connecting…";
    mode.dataset.connection = state.connection;
    if (!configured) mode.textContent = "Public baseline · Read only";
    else if (state.connection === "online") mode.textContent = `Live dashboard${email ? ` · ${email}` : ""}`;
    else if (state.connection === "degraded") mode.textContent = "Public baseline · Overlay unavailable";
  }

  function refreshAccessUi() {
    if (typeof state.hooks.refreshAccessUi === "function") state.hooks.refreshAccessUi();
  }

  function renderMyAccess() {
    if (!state.session) return;
    byId("my-access-email").textContent = state.session?.user?.email || "Signed-in member";
    byId("my-access-list").innerHTML = (window.EVENT_INDEX?.events || []).map((event) => {
      const role = effectiveRole(event.eventId);
      const label = role === "authenticated" ? "No Access" : role[0].toUpperCase() + role.slice(1);
      return `<div class="access-row"><b>${event.label}</b><span>${label}</span></div>`;
    }).join("");
  }

  function openMyAccess() {
    if (!state.session) return;
    byId("my-access-error").textContent = "";
    renderMyAccess();
    const dialog = byId("my-access-dialog");
    if (!dialog.open) dialog.showModal();
  }

  function applyPublicUpdates(baseData, overlay) {
    const data = cloneData(baseData);
    const workstreams = new Map((data.workstreams || []).map((item) => [item.workstreamId, item]));
    // The explicit ICCAD closeout supersedes earlier workflow fields only.
    // Retain owners, dates and versions; a later editor update remains effective.
    const closeoutAt = Date.parse(data.meta?.workstreamCloseoutAt || "");
    const afterCloseout = (item, row) => !Number.isFinite(closeoutAt) ||
      item.requiresOverlayRegistration || Date.parse(row.updated_at || "") > closeoutAt;
    (overlay?.workstreams || []).forEach((row) => {
      const item = workstreams.get(row.workstream_id);
      if (!item) return;
      const applyWorkflow = !item.notRequired && afterCloseout(item, row);
      if (applyWorkflow && row.status_set) item.status = row.status;
      if (applyWorkflow && row.progress_set) item.progress = Math.max(0, Math.min(100, Math.trunc(Number(row.progress)) || 0));
      if (row.due_date_set) item.dueDate = row.due_date || "";
      if (row.owner_set) item.owner = row.owner || "";
      if (applyWorkflow && row.latest_update_set) item.latestUpdate = row.latest_update || "";
      if (applyWorkflow && row.next_action_set) item.nextAction = row.next_action || "";
      // Seeded rows still carry the concurrency version, but are not user updates.
      item._collaboration = { version: Number(row.version || 1) };
      if (row.status_set || row.progress_set || row.due_date_set || row.owner_set || row.latest_update_set || row.next_action_set) {
        Object.assign(item._collaboration, {
          updatedAt: row.updated_at || "",
          updatedBy: row.updated_by_name || "",
          latestUpdateSet: Boolean(row.latest_update_set),
          nextActionSet: Boolean(row.next_action_set),
          progressSet: Boolean(row.progress_set)
        });
      }
    });
    (overlay?.stages || []).forEach((row) => {
      const item = workstreams.get(row.workstream_id);
      const stage = item?.stages?.find((entry) => entry.id === row.stage_id);
      if (!stage) return;
      if (afterCloseout(item, row) && row.status_set) stage.status = row.status;
      if (row.due_date_set) stage.dueDate = row.due_date || "";
      if (row.owner_set) stage.owner = row.owner || "";
      if (row.completed_date_set) stage.completedDate = row.completed_date || "";
      stage._collaboration = { version: Number(row.version || 1) };
      if (row.status_set || row.due_date_set || row.owner_set || row.completed_date_set) {
        Object.assign(stage._collaboration, {
          updatedAt: row.updated_at || "",
          updatedBy: row.updated_by_name || ""
        });
      }
    });
    return data;
  }

  async function mergeEventData(baseData) {
    if (!configured) {
      state.connection = "local";
      renderAccess();
      return cloneData(baseData);
    }
    try {
      const overlay = await rpc("get_public_dashboard_updates", { p_event_id: baseData.event.eventId }, false);
      state.connection = "online";
      renderAccess();
      return applyPublicUpdates(baseData, overlay || {});
    } catch (error) {
      console.warn("Collaborative updates unavailable; using local read-only data.", error.message);
      state.connection = "degraded";
      renderAccess();
      return cloneData(baseData);
    }
  }

  function openAuthDialog(message = "") {
    const dialog = byId("auth-dialog");
    if (!dialog) return;
    byId("auth-error").textContent = message;
    byId("auth-password-step").hidden = false;
    byId("auth-magic-link-legacy").hidden = true;
    if (!configured) byId("auth-error").textContent = "Supabase尚未配置，当前只能以Guest只读方式使用。";
    dialog.showModal();
  }

  function closeDialog(dialog) {
    if (dialog?.open) dialog.close();
  }

  async function sendOtp(email) {
    rememberReturnEvent();
    if (!configured) throw new Error("Supabase尚未配置。");
    const redirectTo = authRedirectUrl();
    await request(`/auth/v1/otp?redirect_to=${encodeURIComponent(redirectTo)}`, {
      method: "POST",
      body: JSON.stringify({
        email,
        create_user: false
      })
    }, false);
  }

  async function verifyOtp(email, token) {
    const payload = await request("/auth/v1/verify", {
      method: "POST",
      body: JSON.stringify({ email, token, type: "email" })
    }, false);
    await completeSignIn(payload, "登录成功。权限已更新。");
  }

  async function signInWithPassword(email, password) {
    if (!configured) throw new Error("Supabase尚未配置。");
    const payload = await request("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({ email, password })
    }, false);
    await completeSignIn(payload, "登录成功。权限已更新。");
  }

  async function completeSignIn(payload, message) {
    saveSession(normalizeSession(payload));
    await refreshAccess();
    state.connection = "online";
    renderAccess();
    refreshAccessUi();
    closeDialog(byId("auth-dialog"));
    notify(message);
    await runPendingAction();
    if (state.activeEventId) subscribe(state.activeEventId);
  }

  function openPasswordDialog() {
    if (!state.session) {
      openAuthDialog("请先登录后修改密码。");
      return;
    }
    byId("password-error").textContent = "";
    byId("new-password").value = "";
    byId("confirm-password").value = "";
    byId("password-dialog").showModal();
  }

  async function updatePassword(newPassword, confirmedPassword) {
    if (!state.session) throw new Error("请先登录。");
    if (!newPassword) throw new Error("请输入新密码。");
    if (newPassword !== confirmedPassword) throw new Error("两次输入的新密码不一致。");
    await request("/auth/v1/user", {
      method: "PUT",
      body: JSON.stringify({ password: newPassword })
    }, true);
    closeDialog(byId("password-dialog"));
    notify("密码已更新。旧密码已失效。");
  }

  async function signOut() {
    try {
      if (configured && state.session?.access_token) {
        await request("/auth/v1/logout", { method: "POST" }, true);
      }
    } catch (error) {
      console.warn("Remote sign-out did not complete.", error.message);
    }
    saveSession(null);
    state.access = { globalRole: "", eventRoles: {} };
    state.pendingAction = null;
    stopRealtime();
    closeDialog(byId("password-dialog"));
    renderAccess();
    refreshAccessUi();
    notify("已退出登录。当前为Guest只读模式。");
  }

  async function runPendingAction() {
    const pending = state.pendingAction;
    state.pendingAction = null;
    if (!pending) return;
    if (pending.kind === "edit") requestEdit(pending.context);
    if (pending.kind === "download") requestDownload(pending.eventId, pending.document);
  }

  function requireRole(kind, eventId, pending) {
    if (!state.session) {
      state.pendingAction = pending;
      openAuthDialog(kind === "download" ? "请先登录后下载受控文件。" : "请先登录后编辑项目数据。");
      return false;
    }
    if (kind === "download" && !canDownload(eventId)) {
      const summary = accessSummary();
      notify(summary === "无活动权限"
        ? "当前账号已登录，但尚未分配任何活动权限。请联系Dashboard管理员。"
        : `当前账号没有${eventLabel(eventId)}的文件下载权限。当前可访问：${summary}。`);
      return false;
    }
    if (kind === "edit" && !canEdit(eventId)) {
      const role = effectiveRole(eventId);
      const summary = accessSummary();
      notify(role === "viewer"
        ? `当前账号在${eventLabel(eventId)}中的角色为Viewer，只能查看和下载，不能编辑。`
        : summary === "无活动权限"
          ? "当前账号已登录，但尚未分配任何活动权限。请联系Dashboard管理员。"
          : `当前账号已登录，但尚未分配${eventLabel(eventId)}的编辑权限。当前可访问：${summary}。`);
      return false;
    }
    return true;
  }

  function fillSelect(select, values, current) {
    select.replaceChildren();
    values.forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      option.selected = value === current;
      select.appendChild(option);
    });
  }

  function normalizeProgress(value) {
    const parsed = Number(value);
    return Number.isInteger(parsed) ? Math.max(0, Math.min(100, parsed)) : 0;
  }

  function syncProgressControl(status) {
    const input = byId("edit-progress");
    const note = byId("edit-progress-note");
    if (!input || input.closest("[hidden]")) return;
    if (status === "Planning") {
      input.value = "0";
      input.disabled = true;
      note.textContent = "Planning is always 0%.";
    } else if (status === "Completed") {
      input.value = "100";
      input.disabled = true;
      note.textContent = "Completed is always 100%.";
    } else {
      input.disabled = false;
      input.value = String(normalizeProgress(input.value));
      note.textContent = "Enter an integer from 0 to 100.";
    }
  }

  function resetEditDialog() {
    const form = byId("edit-form");
    form?.reset();
    state.editContext = null;
    fillSelect(byId("edit-status"), WORKSTREAM_STATUSES, "Planning");
    byId("edit-status").disabled = false;
    byId("edit-status-note").hidden = true;
    byId("edit-progress-field").hidden = false;
    byId("edit-progress").value = "";
    byId("edit-progress").disabled = false;
    byId("edit-progress-note").textContent = "0–100%";
    byId("edit-ddl").value = "";
    byId("edit-owner").value = "";
    byId("edit-latest-update-field").hidden = false;
    byId("edit-next-action-field").hidden = false;
    byId("edit-latest-update").value = "";
    byId("edit-next-action").value = "";
    byId("owner-options").replaceChildren();
    byId("edit-meta").textContent = "";
    byId("edit-error").textContent = "";
  }

  function hydrateEditDialog(context) {
    const dialog = byId("edit-dialog");
    const isStage = context.entityType === "stage";
    const statusLocked = context.entityType === "workstream" && context.hasStages;
    state.editContext = context;
    byId("edit-dialog-title").textContent = isStage ? "Edit Stage / 编辑阶段" : "Edit Workstream / 编辑任务";
    byId("edit-entity-name").textContent = [context.workstreamName, context.stageName].filter(Boolean).join(" · ");
    fillSelect(byId("edit-status"), isStage ? STAGE_STATUSES : WORKSTREAM_STATUSES, context.status || "Planning");
    byId("edit-status").disabled = statusLocked;
    byId("edit-status-note").hidden = !statusLocked;
    byId("edit-progress-field").hidden = isStage;
    byId("edit-latest-update-field").hidden = isStage;
    byId("edit-next-action-field").hidden = isStage;
    if (!isStage) {
      byId("edit-progress").value = String(normalizeProgress(context.progress));
      syncProgressControl(context.status || "Planning");
      byId("edit-latest-update").value = context.latestUpdate || "";
      byId("edit-next-action").value = context.nextAction || "";
    }
    byId("edit-ddl").value = context.dueDate || "";
    byId("edit-owner").value = context.owner || "";
    (context.ownerOptions || []).forEach((owner) => {
      const option = document.createElement("option");
      option.value = owner;
      byId("owner-options").appendChild(option);
    });
    const meta = context.collaboration || {};
    byId("edit-meta").textContent = meta.updatedAt
      ? `Version ${meta.version || 1} · ${meta.updatedAt}${meta.updatedBy ? ` · ${meta.updatedBy}` : ""}`
      : `Local baseline · Version ${meta.version || 1}`;
    dialog.showModal();
  }

  async function requestEdit(identity) {
    if (!identity?.eventId || !identity?.workstreamId || state.editOpening) return;
    if (state.session) await refreshAccess({ notifyOnFailure: true });
    if (!requireRole("edit", identity.eventId, { kind: "edit", context: identity })) return;
    state.editOpening = true;
    resetEditDialog();
    try {
      if (typeof state.hooks.reloadCurrentEvent === "function") await state.hooks.reloadCurrentEvent();
      const context = state.hooks.resolveEditContext?.(identity);
      if (!context || !canEdit(context.eventId)) throw new Error("当前任务已变更或不再可编辑，请刷新后重试。");
      hydrateEditDialog(context);
    } catch (error) {
      notify(error.message || "无法读取当前任务数据。");
    } finally {
      state.editOpening = false;
    }
  }

  function progressForSave(status, value) {
    if (status === "Planning") return 0;
    if (status === "Completed") return 100;
    if (!/^\d+$/.test(String(value || "").trim())) throw new Error("Progress must be a whole number from 0 to 100.");
    return normalizeProgress(value);
  }

  async function saveEdit() {
    const context = state.editContext;
    if (!context || !canEdit(context.eventId)) return;
    const saveButton = byId("edit-save");
    const errorBox = byId("edit-error");
    saveButton.disabled = true;
    saveButton.textContent = "Saving…";
    errorBox.textContent = "";
    const status = byId("edit-status").value;
    const progressInput = byId("edit-progress");
    const rawProgress = context.entityType === "workstream" ? progressInput.value.trim() : "0";
    let progress = 0;
    if (context.entityType === "workstream") {
      try {
        progress = progressForSave(status, rawProgress);
      } catch (error) {
        setEditError(error.message);
        saveButton.disabled = false;
        saveButton.textContent = "Save / 保存";
        return;
      }
    }
    const dueDate = byId("edit-ddl").value.trim();
    const owner = byId("edit-owner").value.trim();
    const latestUpdate = context.entityType === "workstream" ? byId("edit-latest-update").value.trim() : "";
    const nextAction = context.entityType === "workstream" ? byId("edit-next-action").value.trim() : "";
    try {
      if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) throw new Error("DDL必须使用YYYY-MM-DD格式。");
      const common = {
        p_event_id: context.eventId,
        p_workstream_id: context.workstreamId,
        p_expected_version: Number(context.collaboration?.version || 1),
        p_status: status,
        p_due_date: dueDate || null,
        p_owner: owner || null,
        p_status_set: !(context.entityType === "workstream" && context.hasStages),
        p_due_date_set: true,
        p_owner_set: true
      };
      if (context.entityType === "stage") {
        await rpc("update_stage_overlay", { ...common, p_stage_id: context.stageId }, true);
      } else {
        await rpc("update_workstream_overlay", {
          ...common,
          p_progress: progress,
          p_latest_update: latestUpdate,
          p_next_action: nextAction,
          p_progress_set: true,
          p_latest_update_set: true,
          p_next_action_set: true
        }, true);
      }
      closeDialog(byId("edit-dialog"));
      state.editContext = null;
      if (typeof state.hooks.reloadCurrentEvent === "function") await state.hooks.reloadCurrentEvent();
      notify("保存成功，页面已更新。");
    } catch (error) {
      const conflict = error.code === "PT409" || error.code === "40001" || /COLLAB_CONFLICT|conflict/i.test(error.message);
      errorBox.textContent = conflict
        ? "数据已被其他用户修改。请关闭窗口、刷新后重新确认。"
        : `保存失败：${error.message}`;
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Save / 保存";
    }
  }

  async function signedDocumentUrl(eventId, documentRecord) {
    const file = await rpc("get_document_file", {
      p_event_id: eventId,
      p_document_id: documentRecord.id || documentRecord.document_id
    }, true);
    if (!file?.bucket_id || !file?.object_path) throw new Error("该文件尚未迁移到Private Storage。");
    const encodedPath = file.object_path.split("/").map(encodeURIComponent).join("/");
    const signed = await request(`/storage/v1/object/sign/${encodeURIComponent(file.bucket_id)}/${encodedPath}`, {
      method: "POST",
      body: JSON.stringify({ expiresIn: Number(config.signedUrlExpiresIn || 300) })
    }, true);
    const path = signed?.signedURL || signed?.signedUrl || signed?.signed_url;
    if (!path) throw new Error("未能生成受控文件链接。");
    const projectUrl = String(config.supabaseUrl).replace(/\/$/, "");
    return /^https?:\/\//i.test(path)
      ? path
      : path.startsWith("/storage/v1/")
        ? `${projectUrl}${path}`
        : `${projectUrl}/storage/v1${path.startsWith("/") ? path : `/${path}`}`;
  }

  async function requestDocumentAccess(eventId, documentRecord, mode = "download", trigger) {
    if (trigger?.disabled) return;
    if (trigger) trigger.disabled = true;
    if (state.session) await refreshAccess({ notifyOnFailure: true });
    if (!requireRole("download", eventId, { kind: "download", eventId, document: documentRecord })) {
      if (trigger) trigger.disabled = false;
      return;
    }
    if (!configured) {
      notify("Supabase Private Storage尚未配置，受控下载不可用。");
      if (trigger) trigger.disabled = false;
      return;
    }
    try {
      const href = await signedDocumentUrl(eventId, documentRecord);
      const anchor = window.document.createElement("a");
      anchor.href = href;
      anchor.rel = "noopener noreferrer";
      anchor.target = "_blank";
      if (mode === "download") anchor.download = documentRecord.fileName || documentRecord.original_file_name || "";
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      notify(mode === "preview"
        ? `已生成${Number(config.signedUrlExpiresIn || 300) / 60}分钟有效的预览链接。`
        : `已生成${Number(config.signedUrlExpiresIn || 300) / 60}分钟有效的下载链接。`);
    } catch (error) {
      notify(/not authorized|permission|42501/i.test(error.message)
        ? `当前账号没有${eventLabel(eventId)}的文件下载权限。当前可访问：${accessSummary()}。`
        : "下载暂不可用，请稍后重试。");
    } finally {
      if (trigger) trigger.disabled = false;
    }
  }

  function requestDownload(eventId, documentRecord, trigger) {
    return requestDocumentAccess(eventId, documentRecord, "download", trigger);
  }

  // Realtime has one logical owner per active event. Generation guards also
  // invalidate callbacks from sockets and auth refreshes that finish late.
  function realtimeAllowed(eventId) {
    return Boolean(eventId && configured && config.enableRealtime !== false &&
      state.session?.access_token && canDownload(eventId));
  }

  function currentRealtime(eventId, generation) {
    return generation === state.realtimeGeneration &&
      eventId === state.activeEventId && eventId === state.realtimeEventId &&
      realtimeAllowed(eventId);
  }

  function clearRealtimeTimeout(key) {
    if (state[key] !== null) window.clearTimeout(state[key]);
    state[key] = null;
  }

  function closeRealtimeSocket() {
    clearRealtimeTimeout("realtimeRefreshTimer");
    clearRealtimeTimeout("realtimeConnectTimer");
    if (state.realtimeHeartbeat !== null) window.clearInterval(state.realtimeHeartbeat);
    state.realtimeHeartbeat = null;
    const socket = state.realtime;
    state.realtime = null;
    state.realtimeCleanup?.();
    state.realtimeCleanup = null;
    if (socket && (socket.readyState === WebSocket.CONNECTING || socket.readyState === WebSocket.OPEN)) {
      socket.close();
    }
  }

  function stopRealtime() {
    state.realtimeGeneration++;
    state.realtimeEventId = "";
    state.realtimeConnecting = false;
    state.realtimeAttempts = 0;
    clearRealtimeTimeout("realtimeReconnectTimer");
    closeRealtimeSocket();
  }

  function scheduleRealtimeRefresh(eventId, generation, socket) {
    clearRealtimeTimeout("realtimeRefreshTimer");
    state.realtimeRefreshTimer = window.setTimeout(() => {
      state.realtimeRefreshTimer = null;
      if (!currentRealtime(eventId, generation) || state.realtime !== socket) return;
      if (typeof state.hooks.reloadCurrentEvent === "function") {
        Promise.resolve().then(() => {
          if (currentRealtime(eventId, generation) && state.realtime === socket) {
            return state.hooks.reloadCurrentEvent();
          }
        }).catch((error) => console.warn("Realtime refresh failed; manual refresh remains available.", error));
      }
    }, 350);
  }

  function scheduleRealtimeReconnect(eventId, generation) {
    if (!currentRealtime(eventId, generation) || state.realtimeReconnectTimer !== null) return;
    state.realtimeConnecting = false;
    // 5, 10, 20, 40, then 60 seconds (bounded jitter to avoid synchronized clients).
    const delay = Math.min(60000, 5000 * 2 ** Math.min(state.realtimeAttempts, 4));
    state.realtimeAttempts++;
    state.realtimeReconnectTimer = window.setTimeout(() => {
      state.realtimeReconnectTimer = null;
      if (currentRealtime(eventId, generation)) connectRealtime(eventId, generation);
    }, Math.round(Math.min(60000, delay * (0.8 + Math.random() * 0.4))));
  }

  async function connectRealtime(eventId, generation) {
    if (!currentRealtime(eventId, generation) || state.realtime || state.realtimeConnecting) return;
    state.realtimeConnecting = true;
    try {
      await ensureFreshSession();
    } catch (error) {
      if (!currentRealtime(eventId, generation)) return;
      state.realtimeConnecting = false;
      if (sessionIsInvalid(error)) {
        saveSession(null);
        state.access = { globalRole: "", eventRoles: {} };
        renderAccess();
        refreshAccessUi();
      } else {
        scheduleRealtimeReconnect(eventId, generation);
      }
      return;
    }
    if (!currentRealtime(eventId, generation)) {
      if (generation === state.realtimeGeneration) stopRealtime();
      return;
    }
    state.realtimeConnecting = false;
    const base = String(config.supabaseUrl).replace(/^http/i, "ws").replace(/\/$/, "");
    let socket;
    try {
      socket = new WebSocket(`${base}/realtime/v1/websocket?apikey=${encodeURIComponent(config.supabasePublishableKey)}&vsn=2.0.0`);
    } catch {
      scheduleRealtimeReconnect(eventId, generation);
      return;
    }
    state.realtime = socket;
    let ref = 1;
    let joinRef = "";
    let heartbeatRef = null;
    let joined = false;
    const topic = `realtime:dashboard-${eventId}`;
    const isCurrent = () => currentRealtime(eventId, generation) && state.realtime === socket;
    const fail = () => {
      if (!isCurrent()) return;
      closeRealtimeSocket(); // detach first; an intentional close cannot trigger another retry.
      scheduleRealtimeReconnect(eventId, generation);
    };
    const send = (message) => {
      if (!isCurrent() || socket.readyState !== WebSocket.OPEN) return false;
      try { socket.send(JSON.stringify(message)); return true; }
      catch { fail(); return false; }
    };
    const onOpen = () => {
      if (!isCurrent()) return;
      joinRef = String(ref++);
      send([joinRef, joinRef, topic, "phx_join", {
        config: {
          broadcast: { ack: false, self: false },
          presence: { enabled: false },
          postgres_changes: [
            { event: "*", schema: "public", table: "workstream_updates", filter: `event_id=eq.${eventId}` },
            { event: "*", schema: "public", table: "stage_updates", filter: `event_id=eq.${eventId}` }
          ],
          private: false
        },
        access_token: state.session.access_token
      }]);
    };
    const onMessage = (event) => {
      if (!isCurrent()) return;
      let message;
      try { message = JSON.parse(event.data); }
      catch { return; }
      if (!Array.isArray(message)) return;
      const [, replyRef, replyTopic, kind, payload] = message;
      if (replyTopic === topic && kind === "phx_reply" && String(replyRef) === joinRef) {
        if (payload?.status !== "ok") { fail(); return; }
        if (joined) return;
        joined = true;
        clearRealtimeTimeout("realtimeConnectTimer");
        // Catch changes missed during a disconnect, but not on initial page load.
        if (state.realtimeAttempts > 0) scheduleRealtimeRefresh(eventId, generation, socket);
        state.realtimeHeartbeat = window.setInterval(() => {
          if (!isCurrent()) return;
          if (heartbeatRef !== null) { fail(); return; }
          heartbeatRef = String(ref++);
          send([null, heartbeatRef, "phoenix", "heartbeat", {}]);
        }, 25000);
      } else if (replyTopic === "phoenix" && kind === "phx_reply" && String(replyRef) === heartbeatRef) {
        if (payload?.status !== "ok") { fail(); return; }
        heartbeatRef = null;
        // Reset backoff only after a joined connection proves responsive.
        state.realtimeAttempts = 0;
      } else if (replyTopic === topic && (kind === "phx_error" || kind === "phx_close" ||
        (kind === "system" && payload?.status === "error"))) {
        fail();
      } else if (joined && replyTopic === topic && kind === "postgres_changes") {
        scheduleRealtimeRefresh(eventId, generation, socket);
      }
    };
    const onClose = () => fail();
    const onError = () => {
      if (!isCurrent()) return;
      console.warn("Realtime unavailable; REST saves remain available and the channel will reconnect.");
      fail();
    };
    const handlers = [["open", onOpen], ["message", onMessage], ["close", onClose], ["error", onError]];
    state.realtimeCleanup = () => handlers.forEach(([name, handler]) => socket.removeEventListener(name, handler));
    handlers.forEach(([name, handler]) => socket.addEventListener(name, handler));
    // Covers a socket that never opens or never acknowledges the channel join.
    state.realtimeConnectTimer = window.setTimeout(() => {
      state.realtimeConnectTimer = null;
      fail();
    }, 15000);
  }

  async function subscribe(eventId) {
    state.activeEventId = eventId || "";
    renderAccess();
    if (!realtimeAllowed(eventId)) { stopRealtime(); return; }
    if (state.realtimeEventId === eventId &&
        (state.realtime || state.realtimeConnecting || state.realtimeReconnectTimer !== null)) return;
    stopRealtime();
    state.realtimeEventId = eventId;
    await connectRealtime(eventId, state.realtimeGeneration);
  }

  function bindUi() {
    byId("auth-button")?.addEventListener("click", () => {
      if (state.session) signOut();
      else openAuthDialog();
    });
    byId("auth-close")?.addEventListener("click", () => closeDialog(byId("auth-dialog")));
    byId("change-password-button")?.addEventListener("click", openPasswordDialog);
    byId("my-access-button")?.addEventListener("click", openMyAccess);
    byId("my-access-close")?.addEventListener("click", () => closeDialog(byId("my-access-dialog")));
    byId("my-access-done")?.addEventListener("click", () => closeDialog(byId("my-access-dialog")));
    byId("my-access-refresh")?.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      byId("my-access-error").textContent = "";
      try { await refreshAccess({ notifyOnFailure: true }); renderMyAccess(); }
      catch { byId("my-access-error").textContent = "权限刷新暂不可用，请稍后重试。"; }
      finally { button.disabled = false; }
    });
    byId("password-close")?.addEventListener("click", () => closeDialog(byId("password-dialog")));
    byId("password-cancel")?.addEventListener("click", () => closeDialog(byId("password-dialog")));
    byId("edit-cancel")?.addEventListener("click", () => closeDialog(byId("edit-dialog")));
    byId("auth-password-form")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const email = byId("auth-email").value.trim();
      const password = byId("auth-password").value;
      const submit = byId("auth-sign-in-password");
      byId("auth-error").textContent = "";
      submit.disabled = true;
      submit.textContent = "Signing in…";
      try {
        await signInWithPassword(email, password);
      } catch (error) {
        byId("auth-error").textContent = error.status === 400 || /invalid login credentials/i.test(error.message)
          ? "Invalid email or password."
          : "Sign-in is unavailable. Please try again.";
      } finally {
        submit.disabled = false;
        submit.textContent = "Sign in / 登录";
      }
    });
    byId("password-form")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const submit = byId("password-save");
      submit.disabled = true;
      submit.textContent = "Updating…";
      byId("password-error").textContent = "";
      try {
        await updatePassword(byId("new-password").value, byId("confirm-password").value);
      } catch (error) {
        byId("password-error").textContent = error.message;
      } finally {
        submit.disabled = false;
        submit.textContent = "Update Password / 更新密码";
      }
    });
    byId("auth-otp-form")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const submit = byId("auth-verify-otp");
      submit.disabled = true;
      submit.textContent = "Verifying…";
      byId("auth-error").textContent = "";
      try {
        await verifyOtp(byId("auth-email").value.trim(), byId("auth-otp").value.trim());
      } catch (error) {
        byId("auth-error").textContent = error.message;
      } finally {
        submit.disabled = false;
        submit.textContent = "Verify / 登录";
      }
    });
    byId("edit-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      saveEdit();
    });
    byId("edit-status")?.addEventListener("change", () => {
      if (state.editContext?.entityType === "workstream") syncProgressControl(byId("edit-status").value);
    });
  }

  async function init(hooks = {}) {
    state.hooks = hooks;
    bindUi();
    const authCallback = consumeAuthCallback();
    restoreSession();
    if (configured && state.session) {
      try {
        await ensureFreshSession();
        await refreshAccess();
        state.connection = "online";
      } catch (error) {
        if (sessionIsInvalid(error)) {
          saveSession(null);
          state.access = { globalRole: "", eventRoles: {} };
        }
        state.connection = "degraded";
      }
    }
    renderAccess();
    if (authCallback.success) {
      notify("Signed in through email link. Access has been refreshed.");
      refreshAccessUi();
    } else if (authCallback.error) {
      openAuthDialog(authCallback.error);
    }
    return { configured, authenticated: Boolean(state.session) };
  }

  window.DashboardCollab = {
    init,
    mergeEventData,
    requestEdit,
    requestDownload,
    requestDocumentAccess,
    refreshAccess,
    setActiveEvent: (eventId) => {
      const next = eventId || "";
      if (next !== state.activeEventId) stopRealtime();
      state.activeEventId = next;
      renderAccess();
    },
    subscribe,
    effectiveRole,
    canEdit,
    canDownload,
    getState: () => ({
      configured: state.configured,
      connection: state.connection,
      authenticated: Boolean(state.session),
      role: effectiveRole(state.activeEventId),
      activeEventId: state.activeEventId
    }),
    __test: { applyPublicUpdates, effectiveRole, progressForSave }
  };
})();
