import { sbHeaders, sbUrl } from "@/lib/supabase";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 1000;
const MAX_ROWS = 100000;
const ONLINE_WINDOW_MS = 45_000;

function timestamp(value) {
  const parsed = Date.parse(value || 0) || 0;
  return parsed > 0 ? parsed : null;
}

function earlier(a, b) {
  const ta = timestamp(a);
  const tb = timestamp(b);
  if (ta === null) return b || a || null;
  if (tb === null) return a || b || null;
  return ta <= tb ? a : b;
}

// The script uses session_started_at/latitude/longitude; older rows may use
// session_start/lat/lon. Accept both so historical records stay readable.
function normalizeRow(row) {
  const sessionStart =
    row.session_start ||
    row.session_started_at ||
    row.first_seen ||
    row.created_at ||
    row.last_seen ||
    null;
  return {
    ...row,
    session_start: sessionStart,
    session_started_at: row.session_started_at || sessionStart,
    first_seen: row.first_seen || sessionStart,
    lat: row.lat ?? row.latitude ?? null,
    lon: row.lon ?? row.longitude ?? null,
  };
}

function uniqByUser(rows) {
  const map = new Map();
  for (const raw of rows || []) {
    const row = normalizeRow(raw);
    const uid = String(row.user_id);
    const prev = map.get(uid);
    if (!prev) {
      map.set(uid, row);
      continue;
    }
    const prevT = timestamp(prev.last_seen) || 0;
    const curT = timestamp(row.last_seen) || 0;
    const newest = curT >= prevT ? row : prev;
    map.set(uid, {
      ...newest,
      session_start: earlier(prev.session_start, row.session_start),
      session_started_at: earlier(prev.session_started_at, row.session_started_at),
      first_seen: earlier(prev.first_seen, row.first_seen),
    });
  }
  return Array.from(map.values());
}

// Read every stored player, not only heartbeats from the last 24 hours.
// Paginate because Supabase/PostgREST caps a single response's row count.
async function fetchAllPresence() {
  const rows = [];
  for (let offset = 0; offset < MAX_ROWS; offset += PAGE_SIZE) {
    const url =
      sbUrl("script_presence") +
      `?select=*&order=last_seen.desc,user_id.asc&limit=${PAGE_SIZE}&offset=${offset}`;
    const res = await fetch(url, {
      headers: sbHeaders({ Prefer: "count=exact" }),
      cache: "no-store",
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || res.statusText || `Supabase returned ${res.status}`);
    }
    const page = await res.json();
    if (!Array.isArray(page)) throw new Error("Unexpected Supabase response");
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  return rows;
}

export async function GET() {
  try {
    const data = await fetchAllPresence();
    const users = uniqByUser(data).sort(
      (a, b) => (timestamp(b.last_seen) || 0) - (timestamp(a.last_seen) || 0)
    );

    const now = Date.now();
    const enriched = users.map((u) => {
      const last = timestamp(u.last_seen) || 0;
      const start = timestamp(u.session_start || u.first_seen || u.last_seen) || last;
      const online = last > 0 && now - last < ONLINE_WINDOW_MS;
      const sessionMs = last > 0 ? Math.max(0, (online ? now : last) - start) : 0;
      return {
        ...u,
        online,
        session_ms: sessionMs,
        avatar: `https://www.roblox.com/headshot-thumbnail/image?userId=${u.user_id}&width=150&height=150&format=png`,
      };
    });

    return NextResponse.json(
      { users: enriched, count: enriched.length },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (e) {
    return NextResponse.json({ error: String(e.message || e) }, { status: 500 });
  }
}

// Optional HTTP heartbeat endpoint. The Lua script normally writes directly
// to script_presence; this accepts either field naming convention.
export async function POST(request) {
  try {
    const body = await request.json();
    const user_id = body.user_id;
    if (!user_id) {
      return NextResponse.json({ error: "user_id required" }, { status: 400 });
    }

    const nowIso = new Date().toISOString();
    const startedAt = body.session_started_at || body.session_start || nowIso;
    const lat = body.lat ?? body.latitude ?? null;
    const lon = body.lon ?? body.longitude ?? null;
    const payload = {
      user_id: Number(user_id),
      username: body.username || "",
      display_name: body.display_name || body.username || "",
      job_id: body.job_id || "",
      place_id: Number(body.place_id) || 0,
      last_seen: nowIso,
      session_start: startedAt,
      session_started_at: startedAt,
      first_seen: body.first_seen || startedAt,
      executor: body.executor || body.device || "Unknown",
      device: body.device || body.executor || "Unknown",
      lat,
      lon,
      latitude: lat,
      longitude: lon,
      country: body.country || null,
      country_code: body.country_code || null,
      city: body.city || null,
    };

    const res = await fetch(sbUrl("script_presence") + "?on_conflict=user_id", {
      method: "POST",
      headers: sbHeaders({
        Prefer: "resolution=merge-duplicates,return=representation",
      }),
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json({ error: text }, { status: res.status });
    }

    const data = await res.json();
    return NextResponse.json({ ok: true, data });
  } catch (e) {
    return NextResponse.json({ error: String(e.message || e) }, { status: 500 });
  }
}
