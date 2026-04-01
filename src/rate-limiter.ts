export interface RateLimitConfig {
  maxPerSecond?: number;
  maxPerMinute?: number;
  maxPerHour?: number;
  maxPerDay?: number;
}

const PROVIDER_LIMITS: Record<string, RateLimitConfig> = {
  gmail: { maxPerDay: 500, maxPerMinute: 20 },
  outlook: { maxPerDay: 300, maxPerMinute: 30 },
  yahoo: { maxPerDay: 500, maxPerMinute: 20 },
  sendgrid: { maxPerSecond: 100 },
  ses: { maxPerSecond: 14 },
  default: { maxPerMinute: 30, maxPerDay: 1000 },
};

export class RateLimiter {
  private timestamps: number[] = [];
  private config: RateLimitConfig;
  private dailyCount = 0;
  private dailyReset: number;

  constructor(provider?: string, customConfig?: RateLimitConfig) {
    this.config = customConfig || PROVIDER_LIMITS[provider || "default"] || PROVIDER_LIMITS.default;
    this.dailyReset = Date.now() + 86400000;
  }

  async waitForSlot(): Promise<void> {
    const now = Date.now();

    // Reset daily counter
    if (now > this.dailyReset) {
      this.dailyCount = 0;
      this.dailyReset = now + 86400000;
    }

    // Check daily limit
    if (this.config.maxPerDay && this.dailyCount >= this.config.maxPerDay) {
      throw new Error(`Daily rate limit reached (${this.config.maxPerDay}/day)`);
    }

    // Clean old timestamps
    this.timestamps = this.timestamps.filter((t) => now - t < 3600000);

    // Check per-hour
    if (this.config.maxPerHour) {
      const hourCount = this.timestamps.filter((t) => now - t < 3600000).length;
      if (hourCount >= this.config.maxPerHour) {
        const oldestInHour = this.timestamps.find((t) => now - t < 3600000)!;
        const waitMs = 3600000 - (now - oldestInHour) + 100;
        await this.sleep(waitMs);
      }
    }

    // Check per-minute
    if (this.config.maxPerMinute) {
      const minuteCount = this.timestamps.filter((t) => now - t < 60000).length;
      if (minuteCount >= this.config.maxPerMinute) {
        const oldestInMinute = this.timestamps.find((t) => now - t < 60000)!;
        const waitMs = 60000 - (now - oldestInMinute) + 100;
        await this.sleep(waitMs);
      }
    }

    // Check per-second
    if (this.config.maxPerSecond) {
      const secondCount = this.timestamps.filter((t) => now - t < 1000).length;
      if (secondCount >= this.config.maxPerSecond) {
        await this.sleep(1100);
      }
    }

    this.timestamps.push(Date.now());
    this.dailyCount++;
  }

  getRemaining(): { perMinute: number; perHour: number; perDay: number } {
    const now = Date.now();
    const minuteCount = this.timestamps.filter((t) => now - t < 60000).length;
    const hourCount = this.timestamps.filter((t) => now - t < 3600000).length;

    return {
      perMinute: (this.config.maxPerMinute || Infinity) - minuteCount,
      perHour: (this.config.maxPerHour || Infinity) - hourCount,
      perDay: (this.config.maxPerDay || Infinity) - this.dailyCount,
    };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
