import { Email, EmailOptions, EmailResult } from "./types";

export interface RetryOptions {
  maxRetries: number;        // default: 3
  initialDelayMs: number;    // default: 1000 (1 second)
  maxDelayMs: number;        // default: 30000 (30 seconds)
  backoffMultiplier: number; // default: 2
  retryableErrors?: string[]; // error substrings that are retryable
}

const DEFAULT_RETRY_OPTIONS: RetryOptions = {
  maxRetries: 3,
  initialDelayMs: 1000,
  maxDelayMs: 30000,
  backoffMultiplier: 2,
  retryableErrors: [
    "timeout",
    "ETIMEDOUT",
    "ECONNRESET",
    "ECONNREFUSED",
    "rate limit",
    "too many",
    "temporarily",
    "try again",
    "421 ",
    "450 ",
    "451 ",
    "452 ",
  ],
};

export class RetryHandler {
  private options: RetryOptions;

  constructor(options?: Partial<RetryOptions>) {
    this.options = { ...DEFAULT_RETRY_OPTIONS, ...options };
  }

  async sendWithRetry(
    sendFn: (email: Email, options?: EmailOptions) => Promise<EmailResult>,
    email: Email,
    options?: EmailOptions
  ): Promise<EmailResult & { attempts: number }> {
    let lastResult: EmailResult = { success: false, error: "No attempts made" };
    let delay = this.options.initialDelayMs;

    for (let attempt = 1; attempt <= this.options.maxRetries + 1; attempt++) {
      const result = await sendFn(email, options);

      if (result.success) {
        return { ...result, attempts: attempt };
      }

      lastResult = result;

      // Check if error is retryable
      if (attempt <= this.options.maxRetries && this.isRetryable(result.error || "")) {
        await this.sleep(delay);
        delay = Math.min(delay * this.options.backoffMultiplier, this.options.maxDelayMs);
        // Add jitter (10-30% random)
        delay += delay * (0.1 + Math.random() * 0.2);
      } else {
        break;
      }
    }

    return { ...lastResult, attempts: this.options.maxRetries + 1 };
  }

  private isRetryable(error: string): boolean {
    const lower = error.toLowerCase();
    return (this.options.retryableErrors || []).some((e) => lower.includes(e.toLowerCase()));
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
