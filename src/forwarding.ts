import { Email, FilterRule, EmailResult } from "./types";
import { EmailFilter } from "./filters";

export interface ForwardingRule {
  name: string;
  filters: FilterRule[];
  forwardTo: string | string[];
  addPrefix?: string; // prefix to add to subject, e.g. "[FWD]"
  includeOriginal: boolean;
  enabled: boolean;
}

export class ForwardingEngine {
  private rules: ForwardingRule[] = [];
  private filter = new EmailFilter();

  addRule(rule: ForwardingRule): void {
    this.rules.push(rule);
  }

  removeRule(name: string): void {
    this.rules = this.rules.filter((r) => r.name !== name);
  }

  getRules(): ForwardingRule[] {
    return [...this.rules];
  }

  // Process emails and return ones that should be forwarded
  getForwards(emails: Email[]): { rule: ForwardingRule; email: Email; forwardEmail: Email }[] {
    const forwards: { rule: ForwardingRule; email: Email; forwardEmail: Email }[] = [];

    for (const email of emails) {
      for (const rule of this.rules) {
        if (!rule.enabled) continue;
        if (!this.filter.matchesAll(email, rule.filters)) continue;

        const prefix = rule.addPrefix || "Fwd:";
        const forwardEmail: Email = {
          from: "", // set by transport
          to: rule.forwardTo,
          subject: `${prefix} ${email.subject}`,
          html: rule.includeOriginal
            ? `<div style="padding:12px;border-left:3px solid #ccc;margin:12px 0;"><p style="color:#666;font-size:12px;">---------- Forwarded message ----------<br>From: ${email.from}<br>Subject: ${email.subject}<br>Date: ${email.date?.toISOString() || "unknown"}</p>${email.html || `<p>${email.text || ""}</p>`}</div>`
            : email.html,
          text: rule.includeOriginal
            ? `---------- Forwarded message ----------\nFrom: ${email.from}\nSubject: ${email.subject}\nDate: ${email.date?.toISOString() || "unknown"}\n\n${email.text || ""}`
            : email.text,
          attachments: email.attachments,
        };

        forwards.push({ rule, email, forwardEmail });
      }
    }

    return forwards;
  }
}
