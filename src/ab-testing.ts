import { Email, EmailOptions, EmailResult } from "./types";

export interface ABVariant {
  name: string; // "A", "B", "C", etc.
  email: Partial<Email>;
  options?: EmailOptions;
}

export interface ABTestResult {
  testId: string;
  variants: {
    name: string;
    sent: number;
    opened: number;
    clicked: number;
    openRate: number;
    clickRate: number;
  }[];
  winner: string | null; // determined after enough data
  status: "running" | "completed";
}

export class ABTester {
  private tests: Map<string, ABTestResult> = new Map();

  // Split a recipient list and send different variants
  async run(
    testName: string,
    recipients: string[],
    from: string,
    variants: ABVariant[],
    sendFn: (email: Email, options?: EmailOptions) => Promise<EmailResult>
  ): Promise<ABTestResult> {
    const testId = `ab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const result: ABTestResult = {
      testId,
      variants: variants.map((v) => ({
        name: v.name,
        sent: 0,
        opened: 0,
        clicked: 0,
        openRate: 0,
        clickRate: 0,
      })),
      winner: null,
      status: "running",
    };

    // Split recipients evenly
    const chunkSize = Math.ceil(recipients.length / variants.length);

    for (let i = 0; i < variants.length; i++) {
      const chunk = recipients.slice(i * chunkSize, (i + 1) * chunkSize);
      const variant = variants[i];

      for (const to of chunk) {
        const email: Email = {
          from,
          to,
          subject: variant.email.subject || "",
          html: variant.email.html,
          text: variant.email.text,
          ...variant.email,
        };

        const sendResult = await sendFn(email, {
          ...variant.options,
          trackOpens: true,
          trackingId: `${testId}-${variant.name}-${Buffer.from(to).toString("base64url").slice(0, 10)}`,
          tags: [`ab-test:${testId}`, `variant:${variant.name}`],
        });

        if (sendResult.success) {
          result.variants[i].sent++;
        }

        // Rate limit
        await new Promise((r) => setTimeout(r, 100));
      }
    }

    this.tests.set(testId, result);
    return result;
  }

  // Record an open for a specific tracking ID
  recordOpen(trackingId: string): void {
    for (const [, test] of this.tests) {
      for (const variant of test.variants) {
        if (trackingId.includes(`-${variant.name}-`)) {
          variant.opened++;
          variant.openRate = variant.sent > 0 ? variant.opened / variant.sent : 0;
          break;
        }
      }
    }
  }

  // Record a click
  recordClick(trackingId: string): void {
    for (const [, test] of this.tests) {
      for (const variant of test.variants) {
        if (trackingId.includes(`-${variant.name}-`)) {
          variant.clicked++;
          variant.clickRate = variant.sent > 0 ? variant.clicked / variant.sent : 0;
          break;
        }
      }
    }
  }

  // Determine winner
  getWinner(testId: string): string | null {
    const test = this.tests.get(testId);
    if (!test) return null;

    // Need at least 10 opens total to determine
    const totalOpens = test.variants.reduce((sum, v) => sum + v.opened, 0);
    if (totalOpens < 10) return null;

    const best = test.variants.reduce((a, b) => (a.openRate > b.openRate ? a : b));
    test.winner = best.name;
    test.status = "completed";
    return best.name;
  }

  getTest(testId: string): ABTestResult | undefined {
    return this.tests.get(testId);
  }

  getAllTests(): Map<string, ABTestResult> {
    return new Map(this.tests);
  }
}
