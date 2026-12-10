import fs from "node:fs";
const source = fs.readFileSync(new URL("../assets/collaboration.js", import.meta.url), "utf8");

const check = (condition, message) => { if (!condition) throw new Error(message); };
const anchor = "__test: { applyPublicUpdates, effectiveRole, progressForSave }";
check(source.includes(anchor), "Collaboration test anchor missing");
let now = 0, nextTimer = 0, refreshes = 0;
const timers = new Map();
function timer(fn, delay, repeat) {
  const id = ++nextTimer;
  timers.set(id, { fn, due: now + delay, delay, repeat });
  return id;
}
const window = {
  DASHBOARD_CONFIG: { supabaseUrl: "https://test.supabase.co", supabasePublishableKey: "test-only" },
  setTimeout: (fn, delay) => timer(fn, delay, false),
  clearTimeout: (id) => timers.delete(id),
  setInterval: (fn, delay) => timer(fn, delay, true),
  clearInterval: (id) => timers.delete(id)
};
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
async function tick(ms) {
  const end = now + ms;
  for (;;) {
    const next = [...timers].filter(([, t]) => t.due <= end).sort((a, b) => a[1].due - b[1].due)[0];
    if (!next) break;
    const [id, t] = next;
    now = t.due;
    if (t.repeat) t.due += t.delay; else timers.delete(id);
    t.fn();
    await flush();
  }
  now = end;
  await flush();
}
class Socket {
  static CONNECTING = 0; static OPEN = 1;
  static sockets = [];
  constructor() { this.readyState = 0; this.handlers = new Map(); this.sent = []; Socket.sockets.push(this); }
  addEventListener(name, cb) { if (!this.handlers.has(name)) this.handlers.set(name, new Set()); this.handlers.get(name).add(cb); }
  removeEventListener(name, cb) { this.handlers.get(name)?.delete(cb); }
  emit(name, event = {}) { for (const cb of [...(this.handlers.get(name) || [])]) cb(event); }
  open() { this.readyState = 1; this.emit("open"); }
  close() { this.readyState = 3; this.emit("close"); }
  send(text) { this.sent.push(JSON.parse(text)); }
  reply(ref, topic, status = "ok") { this.emit("message", { data: JSON.stringify([null, ref, topic, "phx_reply", { status }]) }); }
  join() { this.open(); const sent = this.sent.at(-1); check(sent?.[3] === "phx_join", "Join not sent"); this.reply(sent[1], sent[2]); }
  change() { this.emit("message", { data: JSON.stringify([null, null, this.sent[0][2], "postgres_changes", {}]) }); }
}
let deferredResolve, delayedRefresh = false;
const session = () => ({ access_token: "test-only", refresh_token: "test-only", expires_at: Date.now()/1000 + 3600 });
const fetch = async () => {
  if (!delayedRefresh) throw new Error("Unexpected network request");
  await new Promise(resolve => { deferredResolve = resolve; });
  return { ok: true, text: async () => JSON.stringify(session()) };
};
const math = Object.create(Math); math.random = () => 0.5;
const load = new Function("window", "document", "localStorage", "console", "WebSocket", "fetch", "Math",
  source.replace(anchor, "__test: { applyPublicUpdates, effectiveRole, progressForSave, state, stopRealtime, saveSession }"));
load(window, { getElementById: () => null }, { getItem: () => null, setItem() {}, removeItem() {} },
  { warn() {} }, Socket, fetch, math);
const c = window.DashboardCollab, st = c.__test.state;
st.session = session();
st.access = { globalRole: "", eventRoles: { A: "editor", B: "viewer" } };
st.hooks = { reloadCurrentEvent: () => { refreshes++; } };
const last = () => Socket.sockets.at(-1);
await Promise.all([c.subscribe("A"), c.subscribe("A"), c.subscribe("A")]);
check(Socket.sockets.length === 1, "Concurrent subscribe created duplicate sockets");
const a = last(); a.join();
a.change(); a.change(); await tick(349);
check(refreshes === 0, "Refresh was not debounced");
await tick(1); check(refreshes === 1, "Changes should produce one refresh");
await tick(24650);
const hb = a.sent.at(-1);
check(hb[3] === "heartbeat", "Heartbeat not sent");
a.reply(hb[1], "phoenix");
const staleClose = [...a.handlers.get("close")][0];
c.setActiveEvent("B"); await c.subscribe("B");
check(a.readyState === 3 && [...a.handlers.values()].every(s => s.size === 0), "Old socket/listeners leaked");
staleClose(); // A previously queued callback cannot revive the old connection.
const b = last(); b.join(); await tick(5000);
check(Socket.sockets.length === 2, "Old close created duplicate connection");
b.close();
await c.subscribe("B"); // Must not cancel a scheduled retry or reset backoff.
await tick(4999); check(Socket.sockets.length === 2, "Reconnect too early");
await tick(1); check(Socket.sockets.length === 3, "5s retry missing");
last().emit("error"); await tick(9999); check(Socket.sockets.length === 3, "Backoff not increasing");
await tick(1); check(Socket.sockets.length === 4, "10s retry missing");
last().close(); await tick(20000); check(Socket.sockets.length === 5, "20s retry missing");
last().close(); await tick(40000); check(Socket.sockets.length === 6, "40s retry missing");
last().close(); await tick(60000); check(Socket.sockets.length === 7, "60s retry missing");
const recovered = last(); recovered.join(); await tick(350);
check(refreshes === 2, "Missed data not refreshed after reconnect");
await tick(24650); const ping = recovered.sent.at(-1); recovered.reply(ping[1], "phoenix");
recovered.close(); await tick(5000);
check(Socket.sockets.length === 8, "Backoff did not reset after acknowledged heartbeat");
last().join(); await tick(50000); // two heartbeat periods without ACK: reconnect scheduled.
check(last().readyState === 3, "Dead heartbeat did not close connection");
await tick(10000); check(Socket.sockets.length === 9, "Heartbeat failure did not reconnect");
const rejected = last(); rejected.open(); const join = rejected.sent.at(-1);
rejected.reply(join[1], join[2], "error"); check(rejected.readyState === 3, "Rejected join not closed");
await c.subscribe(""); await tick(120000);
check(Socket.sockets.length === 9 && timers.size === 0, "Overview leaked timers or reopened a socket");
await c.subscribe("NO_ACCESS"); check(Socket.sockets.length === 9, "Unassigned user opened socket");
st.session = session(); st.session.expires_at = 1; delayedRefresh = true;
const pending = c.subscribe("A"); await flush(); check(typeof deferredResolve === "function", "Auth refresh not pending");
await c.subscribe(""); deferredResolve(); await pending; await flush();
check(Socket.sockets.length === 9 && timers.size === 0, "Late auth refresh reopened a stale subscription");
st.session = session(); st.session.expires_at = 1; deferredResolve = null;
const signingOut = c.subscribe("A"); await flush();
check(typeof deferredResolve === "function", "Sign-out refresh not pending");
c.__test.saveSession(null); deferredResolve(); await signingOut; await flush();
check(st.session === null && Socket.sockets.length === 9 && timers.size === 0,
  "Late refresh resurrected a signed-out session");
delayedRefresh = false; st.session = session();
await c.subscribe("A"); const stuck = last(); await tick(15000);
check(stuck.readyState === 3, "Unacknowledged connection not timed out");
c.__test.stopRealtime(); await tick(120000); check(timers.size === 0, "Stop left timers behind");
st.session = null; await c.subscribe("A");
check(Socket.sockets.length === 10, "Guest established Realtime");
console.log("Realtime lifecycle tests passed: single socket, debounce, cleanup, stale callbacks, backoff, heartbeat, missed-change refresh, join rejection/timeout, access and cancellation.");
