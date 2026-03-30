import type { Agent } from "./agent.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("router");

export interface RouteRule {
  /** Regex pattern to match against the incoming message content. */
  pattern: RegExp;
  /** Name of the agent to route to. */
  agentName: string;
}

/**
 * Routes incoming messages to the appropriate agent.
 * Supports a default agent and pattern-based routing rules.
 */
export class Router {
  private agents = new Map<string, Agent>();
  private rules: RouteRule[] = [];
  private defaultAgentName: string;

  constructor(defaultAgentName: string) {
    this.defaultAgentName = defaultAgentName;
  }

  /** Register an agent with the router. */
  registerAgent(agent: Agent): void {
    this.agents.set(agent.name, agent);
    log.debug(`Registered agent "${agent.name}"`);
  }

  /** Add a routing rule. Rules are evaluated in order; first match wins. */
  addRule(pattern: RegExp, agentName: string): void {
    if (!this.agents.has(agentName)) {
      throw new Error(`Cannot add rule for unknown agent "${agentName}"`);
    }
    this.rules.push({ pattern, agentName });
  }

  /** Resolve which agent should handle the given message. */
  resolve(messageContent: string): Agent {
    for (const rule of this.rules) {
      if (rule.pattern.test(messageContent)) {
        const agent = this.agents.get(rule.agentName);
        if (agent) {
          log.debug(`Routed to "${rule.agentName}" via pattern ${rule.pattern}`);
          return agent;
        }
      }
    }

    const defaultAgent = this.agents.get(this.defaultAgentName);
    if (!defaultAgent) {
      throw new Error(
        `Default agent "${this.defaultAgentName}" not found. ` +
          `Available agents: ${[...this.agents.keys()].join(", ")}`,
      );
    }

    log.debug(`Routed to default agent "${this.defaultAgentName}"`);
    return defaultAgent;
  }

  /** Route a message and run the resolved agent. */
  async route(messageContent: string) {
    const agent = this.resolve(messageContent);
    return agent.run(messageContent);
  }

  /** Get all registered agent names. */
  getAgentNames(): string[] {
    return [...this.agents.keys()];
  }
}
