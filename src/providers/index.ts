import { BaseProvider, type ProviderOptions } from "./base.js";
import { AnthropicProvider } from "./anthropic.js";
import { OpenAIProvider } from "./openai.js";

export { BaseProvider, AnthropicProvider, OpenAIProvider };
export type { ProviderOptions, Message, ToolDefinition, ToolCall, ProviderResponse } from "./base.js";

type ProviderFactory = (options: ProviderOptions) => BaseProvider;

const registry = new Map<string, ProviderFactory>();

registry.set("anthropic", (opts) => new AnthropicProvider(opts));
registry.set("openai", (opts) => new OpenAIProvider(opts));

export function registerProvider(name: string, factory: ProviderFactory): void {
  registry.set(name, factory);
}

export function createProvider(name: string, options: ProviderOptions): BaseProvider {
  const factory = registry.get(name);
  if (!factory) {
    throw new Error(
      `Unknown provider "${name}". Available: ${[...registry.keys()].join(", ")}`,
    );
  }
  return factory(options);
}
