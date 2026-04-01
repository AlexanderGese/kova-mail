import { Email, EmailOptions, EmailResult, TemplateVars } from "./types";

export interface SequenceStep {
  delayMs: number; // delay from previous step (or from start for first step)
  email: Partial<Email>;
  options?: EmailOptions;
  condition?: (previousResults: EmailResult[]) => boolean; // skip if returns false
}

export interface Sequence {
  name: string;
  steps: SequenceStep[];
  status: "running" | "paused" | "completed" | "cancelled";
  currentStep: number;
  results: EmailResult[];
  startedAt: Date;
}

export class SequenceEngine {
  private sequences: Map<string, { sequence: Sequence; timers: NodeJS.Timeout[] }> = new Map();
  private sendFn: (email: Email, options?: EmailOptions) => Promise<EmailResult>;

  constructor(sendFn: (email: Email, options?: EmailOptions) => Promise<EmailResult>) {
    this.sendFn = sendFn;
  }

  start(
    name: string,
    to: string | string[],
    from: string,
    steps: SequenceStep[]
  ): string {
    const id = `seq-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const sequence: Sequence = {
      name,
      steps,
      status: "running",
      currentStep: 0,
      results: [],
      startedAt: new Date(),
    };

    const timers: NodeJS.Timeout[] = [];
    let totalDelay = 0;

    for (let i = 0; i < steps.length; i++) {
      totalDelay += steps[i].delayMs;
      const stepIndex = i;

      const timer = setTimeout(async () => {
        const entry = this.sequences.get(id);
        if (!entry || entry.sequence.status !== "running") return;

        const step = steps[stepIndex];

        // Check condition
        if (step.condition && !step.condition(entry.sequence.results)) {
          entry.sequence.results.push({ success: false, error: "Condition not met — skipped" });
          entry.sequence.currentStep = stepIndex + 1;
          if (stepIndex === steps.length - 1) entry.sequence.status = "completed";
          return;
        }

        const email: Email = {
          from,
          to,
          subject: step.email.subject || "",
          html: step.email.html,
          text: step.email.text,
          ...step.email,
        };

        const result = await this.sendFn(email, step.options);
        entry.sequence.results.push(result);
        entry.sequence.currentStep = stepIndex + 1;

        if (stepIndex === steps.length - 1) {
          entry.sequence.status = "completed";
        }
      }, totalDelay);

      timers.push(timer);
    }

    this.sequences.set(id, { sequence, timers });
    return id;
  }

  pause(id: string): boolean {
    const entry = this.sequences.get(id);
    if (!entry || entry.sequence.status !== "running") return false;
    entry.sequence.status = "paused";
    entry.timers.forEach(clearTimeout);
    return true;
  }

  resume(id: string): boolean {
    const entry = this.sequences.get(id);
    if (!entry || entry.sequence.status !== "paused") return false;
    entry.sequence.status = "running";
    // Re-schedule remaining steps
    const remaining = entry.sequence.steps.slice(entry.sequence.currentStep);
    let totalDelay = 0;
    const newTimers: NodeJS.Timeout[] = [];

    for (let i = 0; i < remaining.length; i++) {
      totalDelay += remaining[i].delayMs;
      const stepIndex = entry.sequence.currentStep + i;

      const timer = setTimeout(async () => {
        if (!entry || entry.sequence.status !== "running") return;
        const step = entry.sequence.steps[stepIndex];
        const email: Email = {
          from: "",
          to: "",
          subject: step.email.subject || "",
          html: step.email.html,
          text: step.email.text,
          ...step.email,
        };
        const result = await this.sendFn(email, step.options);
        entry.sequence.results.push(result);
        entry.sequence.currentStep = stepIndex + 1;
        if (stepIndex === entry.sequence.steps.length - 1) entry.sequence.status = "completed";
      }, totalDelay);

      newTimers.push(timer);
    }

    entry.timers = newTimers;
    return true;
  }

  cancel(id: string): boolean {
    const entry = this.sequences.get(id);
    if (!entry) return false;
    entry.sequence.status = "cancelled";
    entry.timers.forEach(clearTimeout);
    return true;
  }

  get(id: string): Sequence | undefined {
    return this.sequences.get(id)?.sequence;
  }

  getAll(): Map<string, Sequence> {
    const result = new Map<string, Sequence>();
    this.sequences.forEach((v, k) => result.set(k, v.sequence));
    return result;
  }
}
