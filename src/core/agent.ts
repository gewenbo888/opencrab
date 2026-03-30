import type { BaseProvider, Message, ProviderResponse } from "../providers/base.js";
import type { BaseSkill } from "../skills/base.js";
import { eventBus } from "../utils/events.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("agent");

export interface AgentOptions {
  name: string;
  provider: BaseProvider;
  skills?: BaseSkill[];
  systemPrompt?: string;
  maxTurns?: number;
}

export interface AgentRunResult {
  output: string;
  messages: Message[];
  toolCallCount: number;
}

/**
 * Core Agent class.
 *
 * Accepts input, sends it to an LLM provider, and runs an agent loop that
 * handles tool/skill calls until the model produces a final text response
 * or the turn limit is reached.
 */
export class Agent {
  readonly name: string;
  private provider: BaseProvider;
  private skills: Map<string, BaseSkill>;
  private systemPrompt: string;
  private maxTurns: number;

  constructor(options: AgentOptions) {
    this.name = options.name;
    this.provider = options.provider;
    this.skills = new Map();
    this.systemPrompt = options.systemPrompt ?? "You are a helpful assistant.";
    this.maxTurns = options.maxTurns ?? 20;

    for (const skill of options.skills ?? []) {
      this.skills.set(skill.name, skill);
    }
  }

  /** Run the agent loop for a single user input. */
  async run(input: string): Promise<AgentRunResult> {
    eventBus.emit("agent:start", { agentName: this.name, input });
    log.debug(`Agent "${this.name}" processing input: ${input.slice(0, 100)}...`);

    const messages: Message[] = [{ role: "user", content: input }];
    const tools = [...this.skills.values()].map((s) => s.toToolDefinition());
    let toolCallCount = 0;
    let turn = 0;

    while (turn < this.maxTurns) {
      turn++;

      let response: ProviderResponse;
      try {
        response = await this.provider.chat(messages, tools.length ? tools : undefined, this.systemPrompt);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        eventBus.emit("agent:error", { agentName: this.name, error });
        throw error;
      }

      // If no tool calls, we have our final answer
      if (response.toolCalls.length === 0 || response.stopReason !== "tool_use") {
        const output = response.content;
        messages.push({ role: "assistant", content: output });
        eventBus.emit("agent:response", { agentName: this.name, output });
        return { output, messages, toolCallCount };
      }

      // Build the assistant message text to include tool call info
      let assistantContent = response.content || "";

      // Process each tool call
      for (const toolCall of response.toolCalls) {
        toolCallCount++;
        eventBus.emit("agent:tool_call", {
          agentName: this.name,
          toolName: toolCall.name,
          params: toolCall.arguments,
        });

        log.debug(`Tool call: ${toolCall.name}(${JSON.stringify(toolCall.arguments)})`);

        const skill = this.skills.get(toolCall.name);
        let result: string;

        if (!skill) {
          result = `Error: Unknown tool "${toolCall.name}"`;
        } else {
          try {
            result = await skill.run(toolCall.arguments);
          } catch (err) {
            result = `Error executing ${toolCall.name}: ${err instanceof Error ? err.message : String(err)}`;
          }
        }

        eventBus.emit("agent:tool_result", {
          agentName: this.name,
          toolName: toolCall.name,
          result,
        });

        // Append tool interaction to assistant content for context
        assistantContent +=
          `\n[Called tool ${toolCall.name} with ${JSON.stringify(toolCall.arguments)}]`;

        // Add messages to conversation
        messages.push({ role: "assistant", content: assistantContent });
        messages.push({
          role: "user",
          content: `[Tool result for ${toolCall.name} (call ${toolCall.id})]:\n${result}`,
        });

        // Reset for next tool call in the batch
        assistantContent = "";
      }
    }

    // Hit max turns
    const lastAssistant = messages.filter((m) => m.role === "assistant").pop();
    const output =
      lastAssistant?.content ?? "(Agent reached maximum turn limit without a final response)";

    eventBus.emit("agent:response", { agentName: this.name, output });
    return { output, messages, toolCallCount };
  }

  /** Get the names of all registered skills. */
  getSkillNames(): string[] {
    return [...this.skills.keys()];
  }

  /** Add a skill to this agent at runtime. */
  addSkill(skill: BaseSkill): void {
    this.skills.set(skill.name, skill);
  }
}
