import { z } from "zod";
import { BaseSkill } from "../base.js";

const FetchParams = z.object({
  url: z.string().describe("The URL to fetch"),
  method: z
    .enum(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"])
    .optional()
    .describe("HTTP method (default GET)"),
  headers: z.string().optional().describe("JSON string of headers"),
  body: z.string().optional().describe("Request body as a string"),
});

export class FetchSkill extends BaseSkill<typeof FetchParams.shape> {
  readonly name = "http_fetch";
  readonly description =
    "Make an HTTP request to a URL and return the response body, status, and headers.";
  readonly parameters = FetchParams;

  async execute(params: z.infer<typeof FetchParams>): Promise<string> {
    const method = params.method ?? "GET";
    const headers: Record<string, string> = params.headers
      ? (JSON.parse(params.headers) as Record<string, string>)
      : {};

    try {
      const response = await fetch(params.url, {
        method,
        headers,
        ...(params.body ? { body: params.body } : {}),
      });

      const contentType = response.headers.get("content-type") ?? "";
      let body: string;

      if (contentType.includes("application/json")) {
        const json = await response.json();
        body = JSON.stringify(json, null, 2);
      } else {
        body = await response.text();
      }

      // Truncate very large responses
      const maxLen = 50_000;
      if (body.length > maxLen) {
        body = body.slice(0, maxLen) + `\n... (truncated, total ${body.length} chars)`;
      }

      return [
        `Status: ${response.status} ${response.statusText}`,
        `Content-Type: ${contentType}`,
        "",
        body,
      ].join("\n");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return `Fetch error: ${message}`;
    }
  }
}
