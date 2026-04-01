export type WebhookEvent = "send" | "send.success" | "send.fail" | "open" | "click" | "bounce" | "unsubscribe" | "auto-reply";

export interface WebhookPayload {
  event: WebhookEvent;
  timestamp: Date;
  data: Record<string, any>;
}

export type WebhookHandler = (payload: WebhookPayload) => void | Promise<void>;

export class WebhookManager {
  private handlers: Map<WebhookEvent, WebhookHandler[]> = new Map();
  private urls: Map<WebhookEvent, string[]> = new Map();

  // Register a callback handler
  on(event: WebhookEvent, handler: WebhookHandler): void {
    const existing = this.handlers.get(event) || [];
    existing.push(handler);
    this.handlers.set(event, existing);
  }

  // Remove a callback handler
  off(event: WebhookEvent, handler: WebhookHandler): void {
    const existing = this.handlers.get(event) || [];
    this.handlers.set(event, existing.filter((h) => h !== handler));
  }

  // Register a webhook URL to POST to
  addUrl(event: WebhookEvent, url: string): void {
    const existing = this.urls.get(event) || [];
    existing.push(url);
    this.urls.set(event, existing);
  }

  // Remove a webhook URL
  removeUrl(event: WebhookEvent, url: string): void {
    const existing = this.urls.get(event) || [];
    this.urls.set(event, existing.filter((u) => u !== url));
  }

  // Fire an event
  async emit(event: WebhookEvent, data: Record<string, any>): Promise<void> {
    const payload: WebhookPayload = { event, timestamp: new Date(), data };

    // Call handlers
    const handlers = this.handlers.get(event) || [];
    for (const handler of handlers) {
      try {
        await handler(payload);
      } catch (e) {
        console.error(`Webhook handler error for ${event}:`, e);
      }
    }

    // POST to URLs
    const urls = this.urls.get(event) || [];
    for (const url of urls) {
      try {
        await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }).catch(() => {});
      } catch {}
    }
  }
}
