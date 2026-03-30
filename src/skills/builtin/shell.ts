import { exec } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";
import { BaseSkill } from "../base.js";

const execAsync = promisify(exec);

const ShellParams = z.object({
  command: z.string().describe("The shell command to execute"),
  cwd: z.string().optional().describe("Working directory for the command"),
  timeout: z.number().optional().describe("Timeout in milliseconds (default 30000)"),
});

export class ShellSkill extends BaseSkill<typeof ShellParams.shape> {
  readonly name = "shell";
  readonly description =
    "Execute a shell command on the local machine and return its stdout/stderr output.";
  readonly parameters = ShellParams;

  async execute(params: z.infer<typeof ShellParams>): Promise<string> {
    const timeout = params.timeout ?? 30_000;
    try {
      const { stdout, stderr } = await execAsync(params.command, {
        cwd: params.cwd ?? process.cwd(),
        timeout,
        maxBuffer: 1024 * 1024 * 10, // 10 MB
      });
      const output = [stdout, stderr].filter(Boolean).join("\n");
      return output || "(no output)";
    } catch (err: unknown) {
      const error = err as { message?: string; stderr?: string; stdout?: string };
      const parts = [error.stdout, error.stderr, error.message].filter(Boolean);
      return `Error: ${parts.join("\n")}`;
    }
  }
}
