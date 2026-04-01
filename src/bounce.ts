import { Email } from "./types";

export interface BounceResult {
  email: string;
  bounced: boolean;
  type: "hard" | "soft" | "unknown";
  reason: string;
}

export class BounceDetector {
  private bounced: Map<string, BounceResult> = new Map();

  // Detect bounces from incoming emails (DSN / bounce notifications)
  detect(emails: Email[]): BounceResult[] {
    const bounces: BounceResult[] = [];

    for (const email of emails) {
      const body = (email.text || email.html || "").toLowerCase();
      const subject = (email.subject || "").toLowerCase();
      const from = (email.from || "").toLowerCase();

      // Check if this is a bounce notification
      const isBounce =
        from.includes("mailer-daemon") ||
        from.includes("postmaster") ||
        from.includes("mail-daemon") ||
        subject.includes("undeliverable") ||
        subject.includes("delivery status") ||
        subject.includes("delivery failed") ||
        subject.includes("returned mail") ||
        subject.includes("mail delivery failed") ||
        subject.includes("failure notice") ||
        body.includes("550 ") || // hard bounce SMTP code
        body.includes("553 ") ||
        body.includes("mailbox not found") ||
        body.includes("user unknown") ||
        body.includes("no such user") ||
        body.includes("does not exist") ||
        body.includes("address rejected") ||
        body.includes("recipient rejected");

      if (!isBounce) continue;

      // Extract the bounced email address
      const emailMatch = body.match(/[\w.+-]+@[\w-]+\.[\w.]+/g);
      const bouncedEmail = emailMatch?.find(
        (e) => !e.includes("mailer-daemon") && !e.includes("postmaster")
      );

      if (!bouncedEmail) continue;

      // Determine bounce type
      let type: "hard" | "soft" | "unknown" = "unknown";
      if (
        body.includes("550 ") ||
        body.includes("553 ") ||
        body.includes("mailbox not found") ||
        body.includes("user unknown") ||
        body.includes("no such user") ||
        body.includes("does not exist")
      ) {
        type = "hard";
      } else if (
        body.includes("452 ") ||
        body.includes("mailbox full") ||
        body.includes("over quota") ||
        body.includes("temporarily") ||
        body.includes("try again")
      ) {
        type = "soft";
      }

      // Extract reason
      let reason = "Unknown bounce";
      if (body.includes("mailbox not found") || body.includes("user unknown")) reason = "Mailbox does not exist";
      else if (body.includes("mailbox full") || body.includes("over quota")) reason = "Mailbox full";
      else if (body.includes("blocked") || body.includes("blacklisted")) reason = "Sender blocked/blacklisted";
      else if (body.includes("spam")) reason = "Marked as spam";
      else if (body.includes("temporarily")) reason = "Temporary failure";

      const result: BounceResult = { email: bouncedEmail, bounced: true, type, reason };
      bounces.push(result);
      this.bounced.set(bouncedEmail, result);
    }

    return bounces;
  }

  isBounced(email: string): boolean {
    return this.bounced.has(email.toLowerCase());
  }

  getBounced(): Map<string, BounceResult> {
    return new Map(this.bounced);
  }

  // Clean a list of emails — remove bounced ones
  cleanList(emails: string[]): { valid: string[]; removed: string[] } {
    const valid: string[] = [];
    const removed: string[] = [];
    for (const email of emails) {
      if (this.isBounced(email.toLowerCase())) {
        removed.push(email);
      } else {
        valid.push(email);
      }
    }
    return { valid, removed };
  }
}
