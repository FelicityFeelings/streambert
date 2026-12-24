import express from "express";
import cors from "cors";
import helmet from "helmet";
import { config, corsOrigins } from "./config.js";
import { apiLimiter, requireApiKey } from "./middleware.js";
import { router } from "./routes.js";

const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin: corsOrigins === "*" ? "*" : (origin, callback) => {
    if (!origin || corsOrigins.includes(origin)) return callback(null, true);
    callback(new Error("Origin is not allowed by CORS"));
  }
}));
app.use(express.json({ limit: "256kb" }));
app.get("/health", (_req, res) => res.json({ status: "ok", service: "streambert-api", version: "1.0.0" }));
app.use("/v1", apiLimiter, requireApiKey, router);
app.use((err, _req, res, _next) => {
  const status = err.status || (err.name === "ZodError" ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({
    error: status === 400 ? "bad_request" : status === 401 ? "unauthorized" : "request_failed",
    message: status >= 500 && config.NODE_ENV === "production" ? "The request could not be completed." : err.message,
    ...(err.name === "ZodError" ? { details: err.issues } : {})
  });
});

app.listen(config.PORT, "0.0.0.0", () => {
  console.log(`Streambert API listening on port ${config.PORT}`);
});
