import readline from "node:readline";
import chalk from "chalk";
import { BaseChannel, type IncomingMessage } from "./base.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("cli-channel");

export class CliChannel extends BaseChannel {
  readonly name = "cli";
  private rl: readline.Interface | null = null;
  private running = false;

  async start(): Promise<void> {
    this.running = true;
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    console.log(chalk.bold.red("\n  OpenCrab Agent Platform"));
    console.log(chalk.gray("  Type your message and press Enter. Type /quit to exit.\n"));

    this.prompt();

    this.rl.on("line", async (line: string) => {
      const input = line.trim();
      if (!input) {
        this.prompt();
        return;
      }

      if (input === "/quit" || input === "/exit") {
        console.log(chalk.gray("\n  Goodbye.\n"));
        await this.stop();
        process.exit(0);
      }

      const message: IncomingMessage = {
        content: input,
        sender: "cli-user",
        metadata: { channel: "cli" },
      };

      try {
        const response = await this.dispatch(message);
        console.log(chalk.cyan(`\n  ${response.content}\n`));
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        log.error(`Error processing message: ${errMsg}`);
        console.log(chalk.red(`\n  Error: ${errMsg}\n`));
      }

      if (this.running) {
        this.prompt();
      }
    });

    this.rl.on("close", () => {
      this.running = false;
    });

    // Keep the process alive
    await new Promise<void>((resolve) => {
      this.rl!.on("close", resolve);
    });
  }

  async stop(): Promise<void> {
    this.running = false;
    this.rl?.close();
  }

  private prompt(): void {
    if (this.running && this.rl) {
      this.rl.setPrompt(chalk.red("  crab> "));
      this.rl.prompt();
    }
  }
}
