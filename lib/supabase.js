// Accept either the project URL or its REST endpoint; sbUrl adds /rest/v1/ once.
const RAW_SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://gancmtaqjtliitoslvov.supabase.co/rest/v1/";
const SUPABASE_URL = RAW_SUPABASE_URL.trim()
  .replace(/\/+$/, "")
  .replace(/\/rest\/v1$/i, "");
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_hMli_eGts_O190W6wjsa9w_M3M7dXQh";

export function sbHeaders(extra = {}) {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export function sbUrl(path) {
  return `${SUPABASE_URL}/rest/v1/${String(path).replace(/^\/+/, "")}`;
}

export { SUPABASE_URL, SUPABASE_KEY };
