#!/usr/bin/env tsx

import { Command } from "commander";
import chalk from "chalk";
import { Runtime } from "../src/core/runtime.js";
import { createLogger } from "../src/utils/logger.js";

const log = createLogger("cli");

const program = new Command();

program
  .name("opencrab")
  .description("OpenCrab — A general-purpose agent platform")
  .version("0.1.0");

program
  .command("start")
  .description("Start the OpenCrab agent runtime with all configured channels")
  .option("-c, --config <path>", "Path to config file")
  .action(async (opts: { config?: string }) => {
    try {
      const runtime = new Runtime();
      await runtime.init(opts.config);
      await runtime.start();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      log.error(`Failed to start: ${msg}`);
      process.exit(1);
    }
  });

program
  .command("chat")
  .description("Start an interactive CLI chat session")
  .option("-c, --config <path>", "Path to config file")
  .option("-p, --provider <name>", "Provider to use (anthropic, openai)", "anthropic")
  .option("-m, --model <model>", "Model name override")
  .action(async (opts: { config?: string; provider?: string; model?: string }) => {
    try {
      // Build a minimal config that forces CLI channel
      const runtime = new Runtime();
      await runtime.init(opts.config ?? {
        providers: [
          {
            name: (opts.provider ?? "anthropic") as "anthropic" | "openai",
            ...(opts.model ? { model: opts.model } : {}),
          },
        ],
        agents: [
          {
            name: "default",
            provider: opts.provider ?? "anthropic",
            skills: [] as string[],
            maxTurns: 20,
          },
        ],
        channels: [{ type: "cli" as const }],
        defaultAgent: "default",
        logLevel: "warn" as const,
      });
      await runtime.start();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      log.error(`Failed to start chat: ${msg}`);
      process.exit(1);
    }
  });

program
  .command("info")
  .description("Display runtime information")
  .action(() => {
    console.log(chalk.bold.red("\n  OpenCrab Agent Platform"));
    console.log(chalk.gray("  Version: 0.1.0"));
    console.log(chalk.gray("  Runtime: Node.js " + process.version));
    console.log(chalk.gray("  Platform: " + process.platform));
    console.log();
    console.log(chalk.white("  Built-in Providers:"));
    console.log(chalk.gray("    - anthropic (Claude)"));
    console.log(chalk.gray("    - openai (GPT-4o)"));
    console.log();
    console.log(chalk.white("  Built-in Skills:"));
    console.log(chalk.gray("    - shell (execute shell commands)"));
    console.log(chalk.gray("    - http_fetch (make HTTP requests)"));
    console.log(chalk.gray("    - filesystem (read/write files)"));
    console.log();
    console.log(chalk.white("  Built-in Channels:"));
    console.log(chalk.gray("    - cli (interactive terminal)"));
    console.log(chalk.gray("    - http (REST API / webhooks)"));
    console.log();
  });

program.parse();
