import { Router } from "express";
import { z } from "zod";
import { tmdb } from "./providers/tmdb.js";
import { animeDetails, searchAnime } from "./providers/anilist.js";
import { config, downloadHosts } from "./config.js";
import { listSources, resolveSource } from "./providers/sources.js";
import { asyncRoute } from "./middleware.js";

export const router = Router();
const id = z.coerce.number().int().positive();
const page = z.coerce.number().int().min(1).max(500).default(1);

router.get("/search", asyncRoute(async (req, res) => {
  const q = z.string().trim().min(1).max(120).parse(req.query.query);
  const p = page.parse(req.query.page ?? 1);
  const type = z.enum(["multi", "movie", "tv"]).default("multi").parse(req.query.type ?? "multi");
  const data = await tmdb("/search/" + type, { query: q, page: p, include_adult: false });
  res.json({ provider: "tmdb", ...data });
}));

const trendingHandler = asyncRoute(async (req, res) => {
  const type = z.enum(["all", "movie", "tv"]).default("all").parse(req.params.type ?? "all");
  const window = z.enum(["day", "week"]).default("week").parse(req.query.window ?? "week");
  res.json(await tmdb(`/trending/${type}/${window}`, { page: page.parse(req.query.page ?? 1) }));
});

router.get("/trending", trendingHandler);
router.get("/trending/:type", trendingHandler);

router.get("/movies/:id", asyncRoute(async (req, res) => {
  const mediaId = id.parse(req.params.id);
  const [details, credits, videos, external] = await Promise.all([
    tmdb(`/movie/${mediaId}`), tmdb(`/movie/${mediaId}/credits`),
    tmdb(`/movie/${mediaId}/videos`), tmdb(`/movie/${mediaId}/external_ids`)
  ]);
  res.json({ ...details, credits, videos, external_ids: external });
}));

router.get("/tv/:id", asyncRoute(async (req, res) => {
  const mediaId = id.parse(req.params.id);
  const [details, credits, external] = await Promise.all([
    tmdb(`/tv/${mediaId}`), tmdb(`/tv/${mediaId}/credits`), tmdb(`/tv/${mediaId}/external_ids`)
  ]);
  res.json({ ...details, credits, external_ids: external });
}));

router.get("/tv/:id/seasons/:season", asyncRoute(async (req, res) => {
  const mediaId = id.parse(req.params.id);
  const season = z.coerce.number().int().min(0).max(100).parse(req.params.season);
  res.json(await tmdb(`/tv/${mediaId}/season/${season}`));
}));

router.get("/anime/search", asyncRoute(async (req, res) => {
  const q = z.string().trim().min(1).max(120).parse(req.query.query);
  res.json({ provider: "anilist", ...(await searchAnime(q, page.parse(req.query.page ?? 1))) });
}));

router.get("/anime/:id", asyncRoute(async (req, res) => {
  const mediaId = id.parse(req.params.id);
  const result = await animeDetails(mediaId);
  if (!result) return res.status(404).json({ error: "not_found" });
  res.json(result);
}));

// Built-in Streambert player adapters generate provider iframe URLs only.
router.get("/sources", (_req, res) => {
  res.json({ sources: listSources() });
});

router.post("/sources/resolve", (req, res) => {
  const schema = z.object({
    sourceId: z.enum(["vidfast", "vidrift", "vidnest", "vidsrc", "hianime"]),
    mediaType: z.enum(["movie", "tv", "anime"]),
    id: z.string().trim().min(1).max(100),
    season: z.number().int().positive().optional(),
    episode: z.number().int().positive().optional(),
    language: z.enum(["sub", "dub"]).default("sub")
  });
  const input = schema.parse(req.body);
  const result = resolveSource(input);
  if (!result) return res.status(404).json({ error: "source_unavailable" });
  res.json(result);
});

router.post("/downloads/relay", asyncRoute(async (req, res) => {
  const input = z.object({ url: z.string().url(), filename: z.string().max(180).optional() }).parse(req.body);
  const target = new URL(input.url);
  if (target.protocol !== "https:" || !downloadHosts.has(target.hostname.toLowerCase())) {
    return res.status(403).json({ error: "host_not_allowed", message: "The download host is not allowlisted by this server." });
  }
  const upstream = await fetch(target, { redirect: "manual", signal: AbortSignal.timeout(30_000) });
  if (upstream.status >= 300 && upstream.status < 400) {
    return res.status(400).json({ error: "redirect_not_supported" });
  }
  if (!upstream.ok || !upstream.body) return res.status(upstream.status || 502).json({ error: "download_failed" });
  res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/octet-stream");
  res.setHeader("Content-Disposition", `attachment; filename="${(input.filename || "streambert-download").replace(/[^a-zA-Z0-9._ -]/g, "_")}"`);
  const length = upstream.headers.get("content-length");
  if (length) res.setHeader("Content-Length", length);
  const { Readable } = await import("node:stream");
  Readable.fromWeb(upstream.body).pipe(res);
}));

router.get("/subtitles/formats", asyncRoute(async (_req, res) => {
  if (!config.OPENSUBTITLES_API_KEY) return res.status(503).json({ error: "subtitles_not_configured" });
  const response = await fetch("https://api.opensubtitles.com/api/v1/infos/formats", {
    headers: {
      "Content-Type": "application/json",
      "Api-Key": config.OPENSUBTITLES_API_KEY,
      "User-Agent": config.OPENSUBTITLES_USER_AGENT
    },
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) throw new Error(`OpenSubtitles returned HTTP ${response.status}`);
  res.json(await response.json());
}));

router.get("/subtitles/search", asyncRoute(async (req, res) => {
  if (!config.OPENSUBTITLES_API_KEY) return res.status(503).json({ error: "subtitles_not_configured" });
  const query = z.string().trim().min(1).max(120).parse(req.query.query);
  const languages = z.string().default("en").parse(req.query.languages ?? "en");
  const params = new URLSearchParams({ query, languages, order_by: "download_count", order_direction: "desc" });
  if (req.query.imdb_id) params.set("imdb_id", z.string().regex(/^\d+$/).parse(req.query.imdb_id));
  if (req.query.season_number) params.set("season_number", String(z.coerce.number().int().positive().parse(req.query.season_number)));
  if (req.query.episode_number) params.set("episode_number", String(z.coerce.number().int().positive().parse(req.query.episode_number)));
  const response = await fetch(`https://api.opensubtitles.com/api/v1/subtitles?${params}`, {
    headers: { "Api-Key": config.OPENSUBTITLES_API_KEY, "User-Agent": config.OPENSUBTITLES_USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) throw new Error(`OpenSubtitles returned HTTP ${response.status}`);
  res.json(await response.json());
}));

router.post("/subtitles/download-link", asyncRoute(async (req, res) => {
  if (!config.OPENSUBTITLES_API_KEY) return res.status(503).json({ error: "subtitles_not_configured" });
  const fileId = z.coerce.number().int().positive().parse(req.body?.fileId);
  const response = await fetch("https://api.opensubtitles.com/api/v1/download", {
    method: "POST",
    headers: { "Api-Key": config.OPENSUBTITLES_API_KEY, "User-Agent": config.OPENSUBTITLES_USER_AGENT, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ file_id: fileId }),
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) throw new Error(`OpenSubtitles returned HTTP ${response.status}`);
  res.json(await response.json());
}));
