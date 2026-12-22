"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {Brand, Login, Backdrop, ThemeButton, Icon} from "./Angoor";

function formatDuration(ms) {
  if (!ms || ms < 0) return "0s";
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

function timeAgo(iso) {
  if (!iso) return "—";
  const t = Date.parse(iso);
  if (!t) return "—";
  const d = Math.max(0, Date.now() - t);
  if (d < 15_000) return "just now";
  if (d < 60_000) return `${Math.floor(d / 1000)}s ago`;
  if (d < 3600_000) return `${Math.floor(d / 60000)}m ago`;
  return `${Math.floor(d / 3600000)}h ago`;
}

export default function PanelPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null); // { type: 'tp'|'kill'|'kick', user }
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [authed, setAuthed] = useState(false);
  const [pass, setPass] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined" && sessionStorage.getItem("angoor_panel") === "1") {
      setAuthed(true);
    }
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2200);
  };

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/presence", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "fetch failed");
      setUsers(j.users || []);
      setErr("");
    } catch (e) {
      setErr(String(e.message || e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authed) return;
    load();
    const id = setInterval(load, 8000);
    return () => clearInterval(id);
  }, [authed, load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        String(u.username || "").toLowerCase().includes(q) ||
        String(u.display_name || "").toLowerCase().includes(q) ||
        String(u.user_id || "").includes(q) ||
        String(u.job_id || "").toLowerCase().includes(q) ||
        String(u.executor || u.device || "").toLowerCase().includes(q)
    );
  }, [users, query]);

  const online = filtered.filter((u) => u.online);
  const offline = filtered.filter((u) => !u.online);

  const sameServer = (user) =>
    users.filter(
      (u) =>
        u.online &&
        u.job_id &&
        user.job_id &&
        u.job_id === user.job_id &&
        String(u.user_id) !== String(user.user_id)
    );

  async function sendCommand(target_user_id, command, args = {}) {
    setBusy(true);
    try {
      const r = await fetch("/api/commands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target_user_id, command, args }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "command failed");
      showToast(`${command.toUpperCase()} sent`);
      setModal(null);
    } catch (e) {
      showToast(String(e.message || e));
    } finally {
      setBusy(false);
    }
  }

  function tryLogin(e) {
    e.preventDefault();
    // simple gate — change PANEL password client check (set env later if needed)
    if (pass === "Tesla" || pass === "angoor") {
      sessionStorage.setItem("angoor_panel", "1");
      setAuthed(true);
    } else {
      showToast("Wrong password");
    }
  }

  if (!authed) return <Login submit={tryLogin} value={pass} update={setPass} notice={toast}/>;

  return (
    <div className="shell">
      <Backdrop/>
      <div className="wrap">
        <header className="glass top">
          <Brand/>
          <div className="stats">
            <div className="pill">
              <span className="dot on" /> {online.length} online
            </div>
            <div className="pill">{users.length} total</div>
            <button className="btn orbit sm" onClick={load}>
              <Icon name="refresh"/> Refresh
            </button>
          </div>
          <ThemeButton/>
        </header>

        <h1 className="heading">Session overview</h1>
        <section className="grid">
          <div className="glass list-card">
            <div className="list-head">
              <div className="sec-title">Users</div>
              <input
                className="field search" aria-label="Search users"
                placeholder="Search users, IDs or executors"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            {loading && <p className="hint">Loading…</p>}
            {err && <p className="err">{err}</p>}
            <div className="list">
              {[...online, ...offline].map((u) => (
                <UserRow
                  key={u.user_id}
                  u={u}
                  onTp={() => setModal({ type: "tp", user: u })}
                  onKill={() => sendCommand(u.user_id, "kill")}
                  onKick={() =>
                    sendCommand(u.user_id, "kick", { reason: "Kicked by admin" })
                  }
                />
              ))}
              {!loading && filtered.length === 0 && (
                <p className="hint">{query ? "No matching users." : "No sessions to display."}</p>
              )}
            </div>
          </div>
        </section>
      </div>

      {modal?.type === "tp" && (
        <Modal onClose={() => setModal(null)}>
          <h2>Teleport {modal.user.display_name || modal.user.username}</h2>
          <p className="hint">
            Active players in the same server ({String(modal.user.job_id || "").slice(0, 8)}…)
          </p>
          <div className="tp-list">
            {sameServer(modal.user).length === 0 && (
              <p className="hint">No other active players in this server.</p>
            )}
            {sameServer(modal.user).map((t) => (
              <button
                key={t.user_id}
                className="tp-item orbit"
                disabled={busy}
                onClick={() =>
                  sendCommand(modal.user.user_id, "tp", {
                    to_user_id: t.user_id,
                    to_username: t.username,
                  })
                }
              >
                <img src={t.avatar} alt="" className="av" />
                <div className="meta">
                  <strong>{t.display_name || t.username}</strong>
                  <span>@{t.username}</span>
                </div>
                <span className="go">TP →</span>
              </button>
            ))}
          </div>
        </Modal>
      )}

      {toast && <div className="toast">{toast}</div>}

    </div>
  );
}

function UserRow({ u, onTp, onKill, onKick }) {
  return (
    <div className={`urow ${u.online ? "on" : "off"}`}>
      <span className="av fallback" aria-hidden="true">{(u.display_name || u.username || "?").slice(0,1).toUpperCase()}{u.avatar && <img src={u.avatar} alt="" key={u.avatar} onError={e=>{e.currentTarget.hidden=true}}/>}</span>
      <div className="meta">
        <div className="name">
          <strong>{u.display_name || u.username}</strong>
          <span className={`badge ${u.online ? "on" : ""}`}>{u.online ? "ONLINE" : "OFF"}</span>
        </div>
        <div className="sub">
          @{u.username} · ID {u.user_id}
        </div>
        <div className="sub">
          Executor: <b>{u.executor || u.device || "Unknown"}</b>
          {u.city || u.country ? ` · ${[u.city, u.country].filter(Boolean).join(", ")}` : ""}
        </div>
        <div className="sub">
          Session: <b>{formatDuration(u.session_ms)}</b> · Last {timeAgo(u.last_seen)}
        </div>
        <div className="sub">
          Game session ID: <b className="sid">{u.job_id || "Not in a game server"}</b>
          {u.place_id ? ` · Place ${u.place_id}` : ""}
        </div>
      </div>
      <div className="actions">
        <button className="btn orbit sm" onClick={onTp} disabled={!u.online}>
          TP
        </button>
        <button className="btn orbit sm danger" onClick={onKill} disabled={!u.online}>
          Kill
        </button>
        <button className="btn orbit sm danger" onClick={onKick} disabled={!u.online}>
          Kick
        </button>
      </div>
    </div>
  );
}

function Modal({ children, onClose }) {
  return (
    <div className="modal-root" onClick={onClose}>
      <div className="modal glass" onClick={(e) => e.stopPropagation()}>
        <button aria-label="Close dialog" className="x" onClick={onClose}>
          ✕
        </button>
        {children}
      </div>
    </div>
  );
}

