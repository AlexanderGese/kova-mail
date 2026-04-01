import { Email, EmailOptions, EmailResult } from "./types";
import { writeFileSync, readFileSync, existsSync, mkdirSync } from "fs";
import { join } from "path";

export interface QueuedEmail {
  id: string;
  email: Email;
  options?: EmailOptions;
  status: "queued" | "processing" | "sent" | "failed";
  attempts: number;
  maxAttempts: number;
  error?: string;
  queuedAt: Date;
  processedAt?: Date;
}

export class EmailQueue {
  private queue: Map<string, QueuedEmail> = new Map();
  private processing = false;
  private persistPath: string | null;

  constructor(persistPath?: string) {
    this.persistPath = persistPath || null;
    if (this.persistPath) {
      this.load();
    }
  }

  // Add email to queue
  enqueue(email: Email, options?: EmailOptions, maxAttempts = 3): string {
    const id = `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const queued: QueuedEmail = {
      id,
      email,
      options,
      status: "queued",
      attempts: 0,
      maxAttempts,
      queuedAt: new Date(),
    };
    this.queue.set(id, queued);
    this.persist();
    return id;
  }

  // Process all queued emails
  async process(
    sendFn: (email: Email, options?: EmailOptions) => Promise<EmailResult>,
    concurrency = 5,
    delayMs = 200
  ): Promise<{ sent: number; failed: number }> {
    if (this.processing) return { sent: 0, failed: 0 };
    this.processing = true;

    let sent = 0;
    let failed = 0;
    const pending = Array.from(this.queue.values()).filter(
      (q) => q.status === "queued" || (q.status === "failed" && q.attempts < q.maxAttempts)
    );

    // Process in batches
    for (let i = 0; i < pending.length; i += concurrency) {
      const batch = pending.slice(i, i + concurrency);
      const results = await Promise.all(
        batch.map(async (item) => {
          item.status = "processing";
          item.attempts++;

          const result = await sendFn(item.email, item.options);

          if (result.success) {
            item.status = "sent";
            item.processedAt = new Date();
            sent++;
          } else {
            item.error = result.error;
            if (item.attempts >= item.maxAttempts) {
              item.status = "failed";
              failed++;
            } else {
              item.status = "queued"; // retry later
            }
          }

          return result;
        })
      );

      this.persist();
      if (i + concurrency < pending.length) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }

    this.processing = false;
    return { sent, failed };
  }

  // Get queue status
  status(): { queued: number; processing: number; sent: number; failed: number; total: number } {
    const all = Array.from(this.queue.values());
    return {
      queued: all.filter((q) => q.status === "queued").length,
      processing: all.filter((q) => q.status === "processing").length,
      sent: all.filter((q) => q.status === "sent").length,
      failed: all.filter((q) => q.status === "failed").length,
      total: all.length,
    };
  }

  // Get a specific item
  get(id: string): QueuedEmail | undefined {
    return this.queue.get(id);
  }

  // Remove sent items (cleanup)
  cleanup(): number {
    let removed = 0;
    for (const [id, item] of this.queue) {
      if (item.status === "sent") {
        this.queue.delete(id);
        removed++;
      }
    }
    this.persist();
    return removed;
  }

  // Clear entire queue
  clear(): void {
    this.queue.clear();
    this.persist();
  }

  // Persistence
  private persist(): void {
    if (!this.persistPath) return;
    try {
      const dir = join(this.persistPath, "..");
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
      const data = JSON.stringify(Array.from(this.queue.entries()), null, 2);
      writeFileSync(this.persistPath, data, "utf-8");
    } catch {}
  }

  private load(): void {
    if (!this.persistPath || !existsSync(this.persistPath)) return;
    try {
      const data = readFileSync(this.persistPath, "utf-8");
      const entries = JSON.parse(data);
      this.queue = new Map(entries);
      // Reset any "processing" items back to "queued"
      for (const [, item] of this.queue) {
        if (item.status === "processing") item.status = "queued";
      }
    } catch {}
  }
}
