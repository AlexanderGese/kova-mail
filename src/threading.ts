import { Email } from "./types";

export interface EmailThread {
  id: string;
  subject: string;
  participants: string[];
  messages: Email[];
  lastMessageAt: Date;
  messageCount: number;
}

export class EmailThreader {
  // Group emails into threads based on subject + participants
  thread(emails: Email[]): EmailThread[] {
    const threads: Map<string, EmailThread> = new Map();

    for (const email of emails) {
      const threadKey = this.getThreadKey(email);
      const existing = threads.get(threadKey);

      if (existing) {
        existing.messages.push(email);
        existing.messageCount++;
        if (email.date && email.date > existing.lastMessageAt) {
          existing.lastMessageAt = email.date;
        }
        const sender = this.extractEmail(email.from);
        if (sender && !existing.participants.includes(sender)) {
          existing.participants.push(sender);
        }
      } else {
        const participants: string[] = [];
        const sender = this.extractEmail(email.from);
        const recipient = this.extractEmail(Array.isArray(email.to) ? email.to[0] : email.to);
        if (sender) participants.push(sender);
        if (recipient && recipient !== sender) participants.push(recipient);

        threads.set(threadKey, {
          id: threadKey,
          subject: this.normalizeSubject(email.subject),
          participants,
          messages: [email],
          lastMessageAt: email.date || new Date(),
          messageCount: 1,
        });
      }
    }

    // Sort threads by last message date (newest first)
    return Array.from(threads.values())
      .map((t) => {
        t.messages.sort((a, b) => (a.date?.getTime() || 0) - (b.date?.getTime() || 0));
        return t;
      })
      .sort((a, b) => b.lastMessageAt.getTime() - a.lastMessageAt.getTime());
  }

  // Find the thread an email belongs to
  findThread(email: Email, threads: EmailThread[]): EmailThread | undefined {
    const key = this.getThreadKey(email);
    return threads.find((t) => t.id === key);
  }

  private getThreadKey(email: Email): string {
    const subject = this.normalizeSubject(email.subject);
    const participants = [
      this.extractEmail(email.from),
      this.extractEmail(Array.isArray(email.to) ? email.to[0] : email.to),
    ].filter(Boolean).sort().join("+");
    return `${subject}::${participants}`;
  }

  private normalizeSubject(subject: string): string {
    return (subject || "")
      .replace(/^(re|fw|fwd|aw|wg):\s*/gi, "")
      .replace(/^(re|fw|fwd|aw|wg)\[\d+\]:\s*/gi, "")
      .trim()
      .toLowerCase();
  }

  private extractEmail(str: string): string {
    if (!str) return "";
    const match = str.match(/<([^>]+)>/);
    if (match) return match[1].toLowerCase();
    return str.toLowerCase().trim();
  }
}
