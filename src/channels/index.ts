import { BaseChannel } from "./base.js";
import { CliChannel } from "./cli.js";
import { HttpChannel, type HttpChannelOptions } from "./http.js";

export { BaseChannel, CliChannel, HttpChannel };
export type { IncomingMessage, OutgoingMessage, MessageHandler } from "./base.js";
export type { HttpChannelOptions };

const registry = new Map<string, BaseChannel>();

export function registerChannel(channel: BaseChannel): void {
  registry.set(channel.name, channel);
}

export function getChannel(name: string): BaseChannel | undefined {
  return registry.get(name);
}

export function getAllChannels(): BaseChannel[] {
  return [...registry.values()];
}
