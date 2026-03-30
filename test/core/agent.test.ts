import { describe, it, expect, vi } from "vitest";
import { Agent } from "../../src/core/agent.js";
import { BaseProvider, type Message, type ProviderResponse, type ToolDefinition } from "../../src/providers/base.js";
import { BaseSkill } from "../../src/skills/base.js";
import { z } from "zod";

// --- Mock Provider ---

class MockProvider extends BaseProvider {
  private responses: ProviderResponse[];
  private callIndex = 0;

  constructor(responses: ProviderResponse[]) {
    super("mock", { apiKey: "test-key" });
    this.responses = responses;
  }

  async chat(
    _messages: Message[],
    _tools?: ToolDefinition[],
    _systemPrompt?: string,
  ): Promise<ProviderResponse> {
    const resp = this.responses[this.callIndex];
    if (!resp) throw new Error("No more mock responses");
    this.callIndex++;
    return resp;
  }

  async *chatStream(): AsyncIterable<string> {
    yield "streamed text";
  }
}

// --- Mock Skill ---

const EchoParams = z.object({
  text: z.string().describe("Text to echo"),
});

class EchoSkill extends BaseSkill<typeof EchoParams.shape> {
  readonly name = "echo";
  readonly description = "Echoes the input text";
  readonly parameters = EchoParams;

  async execute(params: z.infer<typeof EchoParams>): Promise<string> {
    return `Echo: ${params.text}`;
  }
}

// --- Tests ---

describe("Agent", () => {
  it("should create an agent with the correct name", () => {
    const provider = new MockProvider([]);
    const agent = new Agent({ name: "test-agent", provider });
    expect(agent.name).toBe("test-agent");
  });

  it("should return skill names", () => {
    const provider = new MockProvider([]);
    const echoSkill = new EchoSkill();
    const agent = new Agent({ name: "test", provider, skills: [echoSkill] });
    expect(agent.getSkillNames()).toEqual(["echo"]);
  });

  it("should allow adding skills at runtime", () => {
    const provider = new MockProvider([]);
    const agent = new Agent({ name: "test", provider });
    expect(agent.getSkillNames()).toEqual([]);

    agent.addSkill(new EchoSkill());
    expect(agent.getSkillNames()).toEqual(["echo"]);
  });

  it("should run and return a direct text response", async () => {
    const provider = new MockProvider([
      {
        content: "Hello, world!",
        toolCalls: [],
        stopReason: "end",
      },
    ]);

    const agent = new Agent({ name: "test", provider });
    const result = await agent.run("Hi");

    expect(result.output).toBe("Hello, world!");
    expect(result.toolCallCount).toBe(0);
    expect(result.messages.length).toBe(2); // user + assistant
  });

  it("should handle tool calls in the agent loop", async () => {
    const provider = new MockProvider([
      // First response: tool call
      {
        content: "",
        toolCalls: [{ id: "call_1", name: "echo", arguments: { text: "ping" } }],
        stopReason: "tool_use",
      },
      // Second response: final answer
      {
        content: "The echo returned: Echo: ping",
        toolCalls: [],
        stopReason: "end",
      },
    ]);

    const agent = new Agent({
      name: "test",
      provider,
      skills: [new EchoSkill()],
    });

    const result = await agent.run("Echo ping for me");

    expect(result.output).toBe("The echo returned: Echo: ping");
    expect(result.toolCallCount).toBe(1);
  });

  it("should handle errors from unknown tools gracefully", async () => {
    const provider = new MockProvider([
      {
        content: "",
        toolCalls: [{ id: "call_1", name: "nonexistent", arguments: {} }],
        stopReason: "tool_use",
      },
      {
        content: "Tool was not found.",
        toolCalls: [],
        stopReason: "end",
      },
    ]);

    const agent = new Agent({ name: "test", provider });
    const result = await agent.run("Use nonexistent tool");

    expect(result.output).toBe("Tool was not found.");
    expect(result.toolCallCount).toBe(1);
  });

  it("should respect max turns limit", async () => {
    // Create a provider that always returns tool calls
    const infiniteToolProvider = new MockProvider(
      Array.from({ length: 5 }, () => ({
        content: "",
        toolCalls: [{ id: "call", name: "echo", arguments: { text: "loop" } }],
        stopReason: "tool_use" as const,
      })),
    );

    const agent = new Agent({
      name: "test",
      provider: infiniteToolProvider,
      skills: [new EchoSkill()],
      maxTurns: 3,
    });

    const result = await agent.run("Loop forever");
    // Should stop after maxTurns
    expect(result.toolCallCount).toBeLessThanOrEqual(3);
  });
});

describe("EchoSkill", () => {
  it("should convert to a valid tool definition", () => {
    const skill = new EchoSkill();
    const def = skill.toToolDefinition();

    expect(def.name).toBe("echo");
    expect(def.description).toBe("Echoes the input text");
    expect(def.parameters).toHaveProperty("type", "object");
    expect(def.parameters).toHaveProperty("properties");
  });

  it("should validate and execute with run()", async () => {
    const skill = new EchoSkill();
    const result = await skill.run({ text: "hello" });
    expect(result).toBe("Echo: hello");
  });

  it("should reject invalid parameters", async () => {
    const skill = new EchoSkill();
    await expect(skill.run({ wrong: "param" })).rejects.toThrow();
  });
});
