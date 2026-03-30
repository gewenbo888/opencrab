import { Agent } from "./agent.js";
import { Router } from "./router.js";
import { loadConfig, type OpenCrabConfig } from "./config.js";
import { createProvider } from "../providers/index.js";
import type { BaseProvider } from "../providers/base.js";
import { registerBuiltinSkills, getSkill, getAllSkills } from "../skills/index.js";
import { BaseChannel } from "../channels/base.js";
import { CliChannel } from "../channels/cli.js";
import { HttpChannel } from "../channels/http.js";
import { eventBus } from "../utils/events.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("runtime");

/**
 * The Runtime initializes agents, channels, and skills from configuration,
 * wires everything together, and manages the lifecycle.
 */
export class Runtime {
  private config!: OpenCrabConfig;
  private providers = new Map<string, BaseProvider>();
  private agents = new Map<string, Agent>();
  private channels: BaseChannel[] = [];
  private router!: Router;
  private running = false;

  /** Initialize the runtime from config (file, object, or defaults). */
  async init(configPathOrObject?: string | OpenCrabConfig): Promise<void> {
    // Load config
    if (typeof configPathOrObject === "string") {
      this.config = await loadConfig(configPathOrObject);
    } else if (configPathOrObject) {
      this.config = configPathOrObject;
    } else {
      this.config = await loadConfig();
    }

    log.info("Initializing OpenCrab runtime...");

    // Register built-in skills
    registerBuiltinSkills();

    // Create providers
    for (const pc of this.config.providers) {
      const apiKey = pc.apiKey ?? "";
      if (!apiKey) {
        log.warn(`Provider "${pc.name}" has no API key; it will fail when called.`);
      }
      const provider = createProvider(pc.name, {
        apiKey,
        model: pc.model,
        maxTokens: pc.maxTokens,
        temperature: pc.temperature,
        baseUrl: pc.baseUrl,
      });
      this.providers.set(pc.name, provider);
      log.debug(`Provider "${pc.name}" created`);
    }

    // Create agents
    this.router = new Router(this.config.defaultAgent);

    for (const ac of this.config.agents) {
      const provider = this.providers.get(ac.provider);
      if (!provider) {
        throw new Error(
          `Agent "${ac.name}" references unknown provider "${ac.provider}". ` +
            `Available: ${[...this.providers.keys()].join(", ")}`,
        );
      }

      // Resolve skills: if empty array, include all; otherwise filter by name
      const skills =
        ac.skills.length === 0
          ? getAllSkills()
          : ac.skills.map((name) => {
              const skill = getSkill(name);
              if (!skill) throw new Error(`Unknown skill "${name}" for agent "${ac.name}"`);
              return skill;
            });

      const agent = new Agent({
        name: ac.name,
        provider,
        skills,
        systemPrompt: ac.systemPrompt,
        maxTurns: ac.maxTurns,
      });

      this.agents.set(ac.name, agent);
      this.router.registerAgent(agent);
      log.info(`Agent "${ac.name}" ready (provider: ${ac.provider}, skills: ${skills.map((s) => s.name).join(", ")})`);
    }

    // Create channels
    for (const cc of this.config.channels) {
      let channel: BaseChannel;

      switch (cc.type) {
        case "cli":
          channel = new CliChannel();
          break;
        case "http":
          channel = new HttpChannel(cc.options as { port?: number; host?: string } | undefined);
          break;
        default:
          throw new Error(`Unknown channel type: ${cc.type}`);
      }

      // Wire up the message handler to route through the router
      channel.onMessage(async (msg) => {
        eventBus.emit("channel:message", {
          channel: channel.name,
          message: msg.content,
          metadata: msg.metadata,
        });

        const result = await this.router.route(msg.content);
        return { content: result.output };
      });

      this.channels.push(channel);
    }

    eventBus.emit("runtime:ready", { agents: [...this.agents.keys()] });
    log.info(`Runtime initialized with ${this.agents.size} agent(s) and ${this.channels.length} channel(s)`);
  }

  /** Start all channels and begin processing messages. */
  async start(): Promise<void> {
    if (this.running) {
      log.warn("Runtime is already running");
      return;
    }

    this.running = true;
    this.setupShutdownHandlers();

    log.info("Starting channels...");

    // Start all channels concurrently
    await Promise.all(this.channels.map((ch) => ch.start()));
  }

  /** Gracefully shut down all channels and clean up. */
  async shutdown(reason = "manual"): Promise<void> {
    if (!this.running) return;
    this.running = false;

    log.info(`Shutting down (reason: ${reason})...`);
    eventBus.emit("runtime:shutdown", { reason });

    await Promise.allSettled(this.channels.map((ch) => ch.stop()));
    eventBus.removeAllListeners();

    log.info("Runtime stopped.");
  }

  /** Get an agent by name. */
  getAgent(name: string): Agent | undefined {
    return this.agents.get(name);
  }

  /** Get the router. */
  getRouter(): Router {
    return this.router;
  }

  private setupShutdownHandlers(): void {
    const shutdown = async (signal: string) => {
      await this.shutdown(signal);
      process.exit(0);
    };

    process.on("SIGINT", () => void shutdown("SIGINT"));
    process.on("SIGTERM", () => void shutdown("SIGTERM"));
  }
}
