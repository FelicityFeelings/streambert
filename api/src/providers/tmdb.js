import { config } from "../config.js";

const BASE = "https://api.themoviedb.org/3";
const cache = new Map();
const TTL = 5 * 60_000;

export async function tmdb(path, params = {}) {
  if (!config.TMDB_ACCESS_TOKEN && !config.TMDB_API_KEY) {
    const error = new Error("Set TMDB_API_KEY or TMDB_ACCESS_TOKEN.");
    error.status = 503;
    throw error;
  }
  const url = new URL(BASE + path);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }
  const headers = { Accept: "application/json" };
  if (config.TMDB_ACCESS_TOKEN) headers.Authorization = `Bearer ${config.TMDB_ACCESS_TOKEN}`;
  else url.searchParams.set("api_key", config.TMDB_API_KEY);

  const cacheKey = url.toString();
  const cached = cache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.value;

  const response = await fetch(url, { headers, signal: AbortSignal.timeout(12_000) });
  if (!response.ok) {
    const error = new Error(`TMDB returned HTTP ${response.status}`);
    error.status = response.status === 401 || response.status === 403 ? 502 : response.status;
    throw error;
  }
  const value = await response.json();
  cache.set(cacheKey, { value, expires: Date.now() + TTL });
  if (cache.size > 500) for (const [k, v] of cache) if (v.expires < Date.now()) cache.delete(k);
  return value;
}
