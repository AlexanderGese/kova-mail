import { Email, EmailOptions, EmailResult, ScheduledEmail } from "./types";

export class Scheduler {
  private scheduled: Map<string, { email: ScheduledEmail; timer: NodeJS.Timeout }> = new Map();
  private client: any;

  constructor(client: any) {
    this.client = client;
  }

  schedule(email: Email, options: EmailOptions): EmailResult {
    const id = `sched-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const scheduledAt = options.scheduledAt!;
    const delay = scheduledAt.getTime() - Date.now();

    const scheduledEmail: ScheduledEmail = {
      id,
      email,
      options: { ...options, scheduledAt: undefined },
      scheduledAt,
      status: "pending",
    };

    const timer = setTimeout(async () => {
      try {
        await this.client.send(email, { ...options, scheduledAt: undefined });
        scheduledEmail.status = "sent";
      } catch (error: any) {
        scheduledEmail.status = "failed";
        scheduledEmail.error = error.message;
      }
    }, Math.max(delay, 0));

    this.scheduled.set(id, { email: scheduledEmail, timer });

    return {
      success: true,
      trackingId: id,
    };
  }

  cancel(id: string): boolean {
    const entry = this.scheduled.get(id);
    if (!entry) return false;
    clearTimeout(entry.timer);
    this.scheduled.delete(id);
    return true;
  }

  getAll(): Map<string, any> {
    const result = new Map();
    for (const [id, entry] of this.scheduled) {
      result.set(id, {
        ...entry.email,
      });
    }
    return result;
  }
}
