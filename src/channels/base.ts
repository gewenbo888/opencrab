export interface IncomingMessage {
  content: string;
  sender?: string;
  metadata?: Record<string, unknown>;
}

export interface OutgoingMessage {
  content: string;
  metadata?: Record<string, unknown>;
}

export type MessageHandler = (message: IncomingMessage) => Promise<OutgoingMessage>;

export abstract class BaseChannel {
  abstract readonly name: string;

  protected handler: MessageHandler | null = null;

  /** Register the callback that processes incoming messages and returns responses. */
  onMessage(handler: MessageHandler): void {
    this.handler = handler;
  }

  /** Start listening for messages on this channel. */
  abstract start(): Promise<void>;

  /** Gracefully stop the channel. */
  abstract stop(): Promise<void>;

  protected async dispatch(message: IncomingMessage): Promise<OutgoingMessage> {
    if (!this.handler) {
      throw new Error(`No message handler registered for channel "${this.name}"`);
    }
    return this.handler(message);
  }
}
