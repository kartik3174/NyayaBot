import express, { type Express, type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

app.use("/api", router);

// Global error handler middleware
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  console.error("[v0] Unhandled error:", err);
  
  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err instanceof Error && "statusCode" in err 
    ? (err as any).statusCode 
    : 500;
  
  const message = err instanceof Error 
    ? err.message 
    : "Internal server error";

  res.status(statusCode).json({
    error: message || "Internal server error",
  });
});

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: "Not found",
  });
});

export default app;
