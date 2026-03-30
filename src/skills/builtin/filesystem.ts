import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { BaseSkill } from "../base.js";

const FilesystemParams = z.object({
  operation: z
    .enum(["read", "write", "append", "list", "stat", "mkdir", "delete"])
    .describe("The filesystem operation to perform"),
  path: z.string().describe("Absolute or relative file/directory path"),
  content: z.string().optional().describe("Content to write (for write/append operations)"),
});

export class FilesystemSkill extends BaseSkill<typeof FilesystemParams.shape> {
  readonly name = "filesystem";
  readonly description =
    "Perform filesystem operations: read, write, append, list, stat, mkdir, and delete files or directories.";
  readonly parameters = FilesystemParams;

  async execute(params: z.infer<typeof FilesystemParams>): Promise<string> {
    const target = path.resolve(params.path);

    switch (params.operation) {
      case "read": {
        const content = await fs.readFile(target, "utf-8");
        if (content.length > 100_000) {
          return content.slice(0, 100_000) + `\n... (truncated, total ${content.length} chars)`;
        }
        return content;
      }

      case "write": {
        if (!params.content && params.content !== "") {
          return "Error: content is required for write operation";
        }
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, params.content, "utf-8");
        return `Written ${params.content.length} characters to ${target}`;
      }

      case "append": {
        if (!params.content) {
          return "Error: content is required for append operation";
        }
        await fs.appendFile(target, params.content, "utf-8");
        return `Appended ${params.content.length} characters to ${target}`;
      }

      case "list": {
        const entries = await fs.readdir(target, { withFileTypes: true });
        const lines = entries.map((e) => {
          const suffix = e.isDirectory() ? "/" : "";
          return `  ${e.name}${suffix}`;
        });
        return `Contents of ${target}:\n${lines.join("\n")}`;
      }

      case "stat": {
        const stat = await fs.stat(target);
        return [
          `Path: ${target}`,
          `Type: ${stat.isDirectory() ? "directory" : "file"}`,
          `Size: ${stat.size} bytes`,
          `Modified: ${stat.mtime.toISOString()}`,
          `Created: ${stat.birthtime.toISOString()}`,
        ].join("\n");
      }

      case "mkdir": {
        await fs.mkdir(target, { recursive: true });
        return `Created directory ${target}`;
      }

      case "delete": {
        await fs.rm(target, { recursive: true, force: true });
        return `Deleted ${target}`;
      }

      default:
        return `Unknown operation: ${params.operation}`;
    }
  }
}
