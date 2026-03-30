import OpenAI from "openai";
import {
  BaseProvider,
  type Message,
  type ProviderOptions,
  type ProviderResponse,
  type ToolCall,
  type ToolDefinition,
} from "./base.js";

export class OpenAIProvider extends BaseProvider {
  private client: OpenAI;
  private model: string;

  constructor(options: ProviderOptions) {
    super("openai", options);
    this.client = new OpenAI({
      apiKey: options.apiKey,
      ...(options.baseUrl ? { baseURL: options.baseUrl } : {}),
    });
    this.model = options.model ?? "gpt-4o";
  }

  async chat(
    messages: Message[],
    tools?: ToolDefinition[],
    systemPrompt?: string,
  ): Promise<ProviderResponse> {
    const openaiMessages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] =
      [];

    if (systemPrompt) {
      openaiMessages.push({ role: "system", content: systemPrompt });
    }

    for (const m of messages) {
      if (m.role === "system") {
        openaiMessages.push({ role: "system", content: m.content });
      } else {
        openaiMessages.push({
          role: m.role as "user" | "assistant",
          content: m.content,
        });
      }
    }

    const openaiTools = tools?.map(
      (t) =>
        ({
          type: "function" as const,
          function: {
            name: t.name,
            description: t.description,
            parameters: t.parameters,
          },
        }),
    );

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: openaiMessages,
      max_tokens: this.options.maxTokens ?? 4096,
      ...(openaiTools?.length ? { tools: openaiTools } : {}),
      ...(this.options.temperature !== undefined
        ? { temperature: this.options.temperature }
        : {}),
    });

    const choice = response.choices[0];
    if (!choice) {
      throw new Error("OpenAI returned no choices");
    }

    const toolCalls: ToolCall[] = (choice.message.tool_calls ?? []).map(
      (tc) => ({
        id: tc.id,
        name: tc.function.name,
        arguments: JSON.parse(tc.function.arguments) as Record<string, unknown>,
      }),
    );

    const stopReason =
      choice.finish_reason === "tool_calls"
        ? "tool_use"
        : choice.finish_reason === "length"
          ? "max_tokens"
          : "end";

    return {
      content: choice.message.content ?? "",
      toolCalls,
      stopReason,
      usage: response.usage
        ? {
            inputTokens: response.usage.prompt_tokens,
            outputTokens: response.usage.completion_tokens ?? 0,
          }
        : undefined,
    };
  }

  async *chatStream(
    messages: Message[],
    tools?: ToolDefinition[],
    systemPrompt?: string,
  ): AsyncIterable<string> {
    const openaiMessages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] =
      [];

    if (systemPrompt) {
      openaiMessages.push({ role: "system", content: systemPrompt });
    }

    for (const m of messages) {
      if (m.role === "system") {
        openaiMessages.push({ role: "system", content: m.content });
      } else {
        openaiMessages.push({
          role: m.role as "user" | "assistant",
          content: m.content,
        });
      }
    }

    const openaiTools = tools?.map(
      (t) =>
        ({
          type: "function" as const,
          function: {
            name: t.name,
            description: t.description,
            parameters: t.parameters,
          },
        }),
    );

    const stream = await this.client.chat.completions.create({
      model: this.model,
      messages: openaiMessages,
      max_tokens: this.options.maxTokens ?? 4096,
      ...(openaiTools?.length ? { tools: openaiTools } : {}),
      stream: true,
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        yield delta;
      }
    }
  }
}
