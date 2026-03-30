import { z } from "zod";
import { pathToFileURL } from "node:url";
import fs from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config();

const ProviderConfigSchema = z.object({
  name: z.enum(["anthropic", "openai"]).default("anthropic"),
  apiKey: z.string().optional(),
  model: z.string().optional(),
  maxTokens: z.number().optional(),
  temperature: z.number().optional(),
  baseUrl: z.string().optional(),
});

const AgentConfigSchema = z.object({
  name: z.string().default("default"),
  provider: z.string().default("anthropic"),
  systemPrompt: z.string().optional(),
  skills: z.array(z.string()).default([]),
  maxTurns: z.number().default(20),
});

const ChannelConfigSchema = z.object({
  type: z.enum(["cli", "http"]),
  options: z.record(z.unknown()).optional(),
});

const OpenCrabConfigSchema = z.object({
  providers: z.array(ProviderConfigSchema).default([{ name: "anthropic" }]),
  agents: z.array(AgentConfigSchema).default([{ name: "default" }]),
  channels: z.array(ChannelConfigSchema).default([{ type: "cli" }]),
  defaultAgent: z.string().default("default"),
  logLevel: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type ProviderConfig = z.infer<typeof ProviderConfigSchema>;
export type AgentConfig = z.infer<typeof AgentConfigSchema>;
export type ChannelConfig = z.infer<typeof ChannelConfigSchema>;
export type OpenCrabConfig = z.infer<typeof OpenCrabConfigSchema>;

const CONFIG_FILENAMES = [
  "opencrab.config.ts",
  "opencrab.config.js",
  "opencrab.config.json",
];

/**
 * Load configuration from file or environment variables.
 * Searches cwd for opencrab.config.{ts,js,json}, then falls back to env vars.
 */
export async function loadConfig(configPath?: string): Promise<OpenCrabConfig> {
  let rawConfig: Record<string, unknown> = {};

  if (configPath) {
    rawConfig = await loadConfigFile(configPath);
  } else {
    for (const filename of CONFIG_FILENAMES) {
      const fullPath = path.resolve(process.cwd(), filename);
      try {
        await fs.access(fullPath);
        rawConfig = await loadConfigFile(fullPath);
        break;
      } catch {
        // File not found, try next
      }
    }
  }

  // Apply environment variable overrides
  rawConfig = applyEnvOverrides(rawConfig);

  return OpenCrabConfigSchema.parse(rawConfig);
}

async function loadConfigFile(filePath: string): Promise<Record<string, unknown>> {
  const ext = path.extname(filePath);

  if (ext === ".json") {
    const content = await fs.readFile(filePath, "utf-8");
    return JSON.parse(content) as Record<string, unknown>;
  }

  // For .ts and .js, use dynamic import
  const fileUrl = pathToFileURL(path.resolve(filePath)).href;
  const mod = await import(fileUrl) as { default?: Record<string, unknown> };
  return mod.default ?? (mod as unknown as Record<string, unknown>);
}

function applyEnvOverrides(config: Record<string, unknown>): Record<string, unknown> {
  const result = { ...config };

  // If ANTHROPIC_API_KEY is set and no providers are configured, create one
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  if (!result.providers) {
    const providers: Record<string, unknown>[] = [];
    if (anthropicKey) {
      providers.push({ name: "anthropic", apiKey: anthropicKey });
    }
    if (openaiKey) {
      providers.push({ name: "openai", apiKey: openaiKey });
    }
    if (providers.length) {
      result.providers = providers;
    }
  }

  // Inject API keys into existing providers that lack them
  if (Array.isArray(result.providers)) {
    result.providers = (result.providers as Record<string, unknown>[]).map((p) => {
      if (p.name === "anthropic" && !p.apiKey && anthropicKey) {
        return { ...p, apiKey: anthropicKey };
      }
      if (p.name === "openai" && !p.apiKey && openaiKey) {
        return { ...p, apiKey: openaiKey };
      }
      return p;
    });
  }

  if (process.env.OPENCRAB_LOG_LEVEL) {
    result.logLevel = process.env.OPENCRAB_LOG_LEVEL;
  }

  return result;
}
