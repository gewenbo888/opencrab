import { EventEmitter } from "node:events";

export interface AgentEvents {
  "agent:start": { agentName: string; input: string };
  "agent:response": { agentName: string; output: string };
  "agent:error": { agentName: string; error: Error };
  "agent:tool_call": { agentName: string; toolName: string; params: unknown };
  "agent:tool_result": { agentName: string; toolName: string; result: unknown };
  "runtime:ready": { agents: string[] };
  "runtime:shutdown": { reason: string };
  "channel:message": { channel: string; message: string; metadata?: Record<string, unknown> };
}

type EventName = keyof AgentEvents;

export class TypedEventEmitter {
  private emitter = new EventEmitter();

  on<K extends EventName>(event: K, listener: (payload: AgentEvents[K]) => void): this {
    this.emitter.on(event, listener);
    return this;
  }

  once<K extends EventName>(event: K, listener: (payload: AgentEvents[K]) => void): this {
    this.emitter.once(event, listener);
    return this;
  }

  off<K extends EventName>(event: K, listener: (payload: AgentEvents[K]) => void): this {
    this.emitter.off(event, listener);
    return this;
  }

  emit<K extends EventName>(event: K, payload: AgentEvents[K]): boolean {
    return this.emitter.emit(event, payload);
  }

  removeAllListeners(event?: EventName): this {
    this.emitter.removeAllListeners(event);
    return this;
  }
}

/** Shared global event bus for the OpenCrab runtime. */
export const eventBus = new TypedEventEmitter();
