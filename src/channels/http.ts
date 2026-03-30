import express, { type Request, type Response } from "express";
import type { Server } from "node:http";
import { BaseChannel, type IncomingMessage } from "./base.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("http-channel");

export interface HttpChannelOptions {
  port?: number;
  host?: string;
  webhookPath?: string;
}

export class HttpChannel extends BaseChannel {
  readonly name = "http";
  private app = express();
  private server: Server | null = null;
  private port: number;
  private host: string;
  private webhookPath: string;

  constructor(options: HttpChannelOptions = {}) {
    super();
    this.port = options.port ?? 3120;
    this.host = options.host ?? "0.0.0.0";
    this.webhookPath = options.webhookPath ?? "/message";
  }

  async start(): Promise<void> {
    this.app.use(express.json());

    // Health check
    this.app.get("/health", (_req: Request, res: Response) => {
      res.json({ status: "ok", platform: "opencrab" });
    });

    // Main message endpoint
    this.app.post(this.webhookPath, async (req: Request, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const content = typeof body.message === "string" ? body.message : JSON.stringify(body);

      const message: IncomingMessage = {
        content,
        sender: (body.sender as string) ?? req.ip,
        metadata: {
          channel: "http",
          headers: req.headers,
          ...(body.metadata as Record<string, unknown> ?? {}),
        },
      };

      try {
        const response = await this.dispatch(message);
        res.json({ response: response.content, metadata: response.metadata });
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        log.error(`Error processing HTTP message: ${errMsg}`);
        res.status(500).json({ error: errMsg });
      }
    });

    return new Promise<void>((resolve) => {
      this.server = this.app.listen(this.port, this.host, () => {
        log.info(`HTTP channel listening on ${this.host}:${this.port}`);
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      if (!this.server) {
        resolve();
        return;
      }
      this.server.close((err) => {
        if (err) reject(err);
        else {
          log.info("HTTP channel stopped");
          resolve();
        }
      });
    });
  }
}
