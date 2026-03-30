// OpenCrab — A general-purpose agent platform

export { Agent, type AgentOptions, type AgentRunResult } from "./core/agent.js";
export { Runtime } from "./core/runtime.js";
export { Router, type RouteRule } from "./core/router.js";
export { loadConfig, type OpenCrabConfig, type AgentConfig, type ProviderConfig, type ChannelConfig } from "./core/config.js";

export { BaseProvider, type Message, type ToolDefinition, type ToolCall, type ProviderResponse, type ProviderOptions } from "./providers/base.js";
export { AnthropicProvider } from "./providers/anthropic.js";
export { OpenAIProvider } from "./providers/openai.js";
export { createProvider, registerProvider } from "./providers/index.js";

export { BaseSkill } from "./skills/base.js";
export { ShellSkill } from "./skills/builtin/shell.js";
export { FetchSkill } from "./skills/builtin/fetch.js";
export { FilesystemSkill } from "./skills/builtin/filesystem.js";
export { registerSkill, getSkill, getAllSkills, registerBuiltinSkills } from "./skills/index.js";

export { BaseChannel, type IncomingMessage, type OutgoingMessage, type MessageHandler } from "./channels/base.js";
export { CliChannel } from "./channels/cli.js";
export { HttpChannel, type HttpChannelOptions } from "./channels/http.js";
export { registerChannel, getChannel, getAllChannels } from "./channels/index.js";

export { TypedEventEmitter, eventBus, type AgentEvents } from "./utils/events.js";
export { createLogger, logger } from "./utils/logger.js";
