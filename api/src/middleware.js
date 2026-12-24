import { rateLimit } from "express-rate-limit";
import { config } from "./config.js";

export const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "rate_limit_exceeded", message: "Too many requests. Try again shortly." }
});

export function requireApiKey(req, res, next) {
  if (!config.API_KEY) return next();
  const supplied = req.get("x-api-key") || req.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (supplied !== config.API_KEY) {
    return res.status(401).json({ error: "unauthorized", message: "A valid API key is required." });
  }
  next();
}

export function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}
