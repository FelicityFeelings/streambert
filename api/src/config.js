import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.string().default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  API_KEY: z.string().min(24).optional(),
  TMDB_ACCESS_TOKEN: z.string().optional(),
  TMDB_API_KEY: z.string().optional(),
  OPENSUBTITLES_API_KEY: z.string().optional(),
  OPENSUBTITLES_USER_AGENT: z.string().default("StreambertAPI v1.0"),
  CORS_ORIGINS: z.string().default("*"),
  DOWNLOAD_ALLOWED_HOSTS: z.string().default(""),
  AUTHORIZED_MEDIA_SOURCES: z.string().default("[]")
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten());
  process.exit(1);
}
export const config = parsed.data;
export const corsOrigins = config.CORS_ORIGINS === "*"
  ? "*"
  : config.CORS_ORIGINS.split(",").map(v => v.trim()).filter(Boolean);
export const downloadHosts = new Set(
  config.DOWNLOAD_ALLOWED_HOSTS.split(",").map(v => v.trim().toLowerCase()).filter(Boolean)
);

let authorized = [];
try {
  authorized = JSON.parse(config.AUTHORIZED_MEDIA_SOURCES);
  if (!Array.isArray(authorized)) throw new Error("must be a JSON array");
  for (const source of authorized) {
    if (!source || typeof source.id !== "string" || typeof source.urlTemplate !== "string" || !Array.isArray(source.mediaTypes)) {
      throw new Error("each source needs id, urlTemplate, and mediaTypes");
    }
    const sample = source.urlTemplate.replaceAll("{id}", "sample").replaceAll("{season}", "1").replaceAll("{episode}", "1");
    if (new URL(sample).protocol !== "https:") throw new Error("source templates must use HTTPS");
  }
} catch (error) {
  console.error("AUTHORIZED_MEDIA_SOURCES is invalid:", error.message);
  process.exit(1);
}
export const authorizedSources = authorized;
