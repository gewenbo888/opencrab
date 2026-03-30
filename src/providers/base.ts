export interface Message {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ProviderResponse {
  content: string;
  toolCalls: ToolCall[];
  stopReason: "end" | "tool_use" | "max_tokens";
  usage?: { inputTokens: number; outputTokens: number };
}

export interface ProviderOptions {
  apiKey: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
  baseUrl?: string;
}

export abstract class BaseProvider {
  readonly name: string;
  protected options: ProviderOptions;

  constructor(name: string, options: ProviderOptions) {
    this.name = name;
    this.options = options;
  }

  abstract chat(
    messages: Message[],
    tools?: ToolDefinition[],
    systemPrompt?: string,
  ): Promise<ProviderResponse>;

  abstract chatStream(
    messages: Message[],
    tools?: ToolDefinition[],
    systemPrompt?: string,
  ): AsyncIterable<string>;
}
