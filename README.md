# OpenCrab

**A general-purpose agent platform**

OpenCrab is a local-first, extensible agent platform for building and running AI-powered agents. It provides a plugin architecture for LLM providers, communication channels, and agent skills, all orchestrated through a simple configuration system.

## Features

- **Multi-provider support** -- Use Anthropic (Claude) or OpenAI (GPT-4o) as your LLM backend, or register custom providers
- **Plugin architecture** -- Extend with custom skills, channels, and providers
- **Agent loop** -- Automatic tool-calling loop that lets agents use skills to accomplish tasks
- **Multi-agent routing** -- Route messages to different agents based on patterns
- **Built-in skills** -- Shell commands, HTTP fetch, and filesystem operations out of the box
- **CLI-first** -- Interactive terminal chat with colored output
- **HTTP channel** -- REST API and webhook support for integrations
- **Event-driven** -- Typed event bus for lifecycle hooks and observability
- **Configuration** -- Load from `opencrab.config.ts`, JSON, or environment variables
- **TypeScript-native** -- Written in modern TypeScript with full type safety

## Quick Start

### Installation

```bash
npm install opencrab
```

### Set your API key

```bash
export ANTHROPIC_API_KEY="sk-ant-..."
# or
export OPENAI_API_KEY="sk-..."
```

### Interactive Chat

```bash
npx opencrab chat
```

### Start the Full Runtime

```bash
npx opencrab start
```

### Programmatic Usage

```typescript
import { Runtime } from "opencrab";

const runtime = new Runtime();

await runtime.init({
  providers: [{ name: "anthropic" }],
  agents: [
    {
      name: "assistant",
      provider: "anthropic",
      systemPrompt: "You are a helpful coding assistant.",
      skills: ["shell", "filesystem"],
    },
  ],
  channels: [{ type: "cli" }],
  defaultAgent: "assistant",
});

await runtime.start();
```

## Configuration

Create an `opencrab.config.ts` in your project root:

```typescript
export default {
  providers: [
    {
      name: "anthropic",
      model: "claude-sonnet-4-20250514",
    },
    {
      name: "openai",
      model: "gpt-4o",
    },
  ],

  agents: [
    {
      name: "default",
      provider: "anthropic",
      systemPrompt: "You are a helpful assistant with access to local tools.",
      skills: [], // empty = all built-in skills
      maxTurns: 20,
    },
    {
      name: "coder",
      provider: "anthropic",
      systemPrompt: "You are an expert programmer. Use shell and filesystem skills to help with coding tasks.",
      skills: ["shell", "filesystem"],
    },
  ],

  channels: [
    { type: "cli" },
    { type: "http", options: { port: 3120 } },
  ],

  defaultAgent: "default",
  logLevel: "info",
};
```

## Architecture

```
                    Channels
                   +--------+
  Terminal ------->|  CLI   |------+
                   +--------+      |
                                   v
  HTTP POST ----->|  HTTP  |---> Router ---> Agent ---> Provider (LLM)
                   +--------+      |           |
                                   |           v
                                   |        Skills
                                   |      +----------+
                                   |      | shell    |
                                   |      | fetch    |
                                   |      | fs       |
                                   |      | custom   |
                                   |      +----------+
                                   v
                              Event Bus
```

**Channels** receive messages from external sources (terminal, HTTP, etc.) and forward them to the **Router**. The Router selects the appropriate **Agent** based on pattern rules or a default. The Agent sends the message to an LLM **Provider** and enters an agent loop, calling **Skills** as tools until a final response is produced. The **Event Bus** emits typed events throughout the lifecycle for observability.

## Built-in Skills

| Skill | Description |
|-------|-------------|
| `shell` | Execute shell commands on the local machine |
| `http_fetch` | Make HTTP requests to external URLs |
| `filesystem` | Read, write, list, and manage files and directories |

## Creating Custom Skills

```typescript
import { BaseSkill } from "opencrab";
import { z } from "zod";

const MyParams = z.object({
  query: z.string().describe("Search query"),
});

class SearchSkill extends BaseSkill<typeof MyParams.shape> {
  readonly name = "search";
  readonly description = "Search the web for information";
  readonly parameters = MyParams;

  async execute(params: z.infer<typeof MyParams>): Promise<string> {
    // Your implementation here
    return `Results for: ${params.query}`;
  }
}
```

## CLI Commands

| Command | Description |
|---------|-------------|
| `opencrab start` | Start the runtime with all configured channels |
| `opencrab chat` | Interactive CLI chat session |
| `opencrab info` | Display platform information |
| `opencrab --version` | Show version |

## Environment Variables

| Variable | Description |
|----------|-------------|
| `ANTHROPIC_API_KEY` | API key for Anthropic provider |
| `OPENAI_API_KEY` | API key for OpenAI provider |
| `OPENCRAB_LOG_LEVEL` | Log level (debug, info, warn, error) |
| `LOG_LEVEL` | Alternative log level variable |

## Contributing

Contributions are welcome. Please open an issue or pull request.

1. Fork the repository
2. Create a feature branch
3. Write tests for new functionality
4. Submit a pull request

## License

MIT
