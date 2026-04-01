import { Email, EmailOptions, EmailResult, TransportConfig, ReceiverConfig, AutoReplyRule, FilterRule, Template, TemplateVars, Transport, Receiver } from "./types";
import { SmtpTransport } from "./transports/smtp";
import { GmailTransport } from "./transports/gmail";
import { OutlookTransport } from "./transports/outlook";
import { ImapReceiver } from "./receivers/imap";
import { GmailReceiver } from "./receivers/gmail";
import { TemplateEngine } from "./templates";
import { EmailFilter } from "./filters";
import { OpenTracker } from "./tracking";
import { Scheduler } from "./scheduler";

export class KovaMail {
  private transport: Transport;
  private receiver: Receiver | null = null;
  private templates: TemplateEngine;
  private filter: EmailFilter;
  private tracker: OpenTracker;
  private scheduler: Scheduler;
  private autoReplies: AutoReplyRule[] = [];
  private replyCooldowns: Map<string, number> = new Map();

  constructor(transportConfig: TransportConfig, receiverConfig?: ReceiverConfig) {
    // Setup transport
    switch (transportConfig.type) {
      case "smtp":
        this.transport = new SmtpTransport(transportConfig.config);
        break;
      case "gmail":
        this.transport = new GmailTransport(transportConfig.config);
        break;
      case "outlook":
        this.transport = new OutlookTransport(transportConfig.config);
        break;
    }

    // Setup receiver
    if (receiverConfig) {
      switch (receiverConfig.type) {
        case "imap":
          this.receiver = new ImapReceiver(receiverConfig.config);
          break;
        case "gmail":
          this.receiver = new GmailReceiver(receiverConfig.config);
          break;
      }
    }

    this.templates = new TemplateEngine();
    this.filter = new EmailFilter();
    this.tracker = new OpenTracker();
    this.scheduler = new Scheduler(this);
  }

  // ─── Sending ───

  async send(email: Email, options?: EmailOptions): Promise<EmailResult> {
    let finalEmail = { ...email };

    // Apply template if specified
    if (options?.template) {
      finalEmail = this.templates.apply(finalEmail, options.template, options.templateVars || {});
    }

    // Add tracking pixel if requested
    if (options?.trackOpens) {
      const trackingId = options.trackingId || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      finalEmail.html = this.tracker.injectPixel(finalEmail.html || "", trackingId);
      options.trackingId = trackingId;
    }

    // Schedule if needed
    if (options?.scheduledAt && options.scheduledAt > new Date()) {
      return this.scheduler.schedule(finalEmail, options);
    }

    return this.transport.send(finalEmail, options);
  }

  async sendBulk(emails: { email: Email; options?: EmailOptions }[]): Promise<EmailResult[]> {
    const processed = emails.map(({ email, options }) => {
      let finalEmail = { ...email };
      if (options?.template) {
        finalEmail = this.templates.apply(finalEmail, options.template, options.templateVars || {});
      }
      if (options?.trackOpens) {
        const trackingId = options.trackingId || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        finalEmail.html = this.tracker.injectPixel(finalEmail.html || "", trackingId);
        if (options) options.trackingId = trackingId;
      }
      return { email: finalEmail, options };
    });

    return this.transport.sendBulk(processed);
  }

  // ─── Receiving ───

  async inbox(limit = 20, offset = 0): Promise<Email[]> {
    if (!this.receiver) throw new Error("No receiver configured");
    await this.receiver.connect();
    const emails = await this.receiver.fetchInbox(limit, offset);
    await this.receiver.disconnect();
    return emails;
  }

  async unread(): Promise<Email[]> {
    if (!this.receiver) throw new Error("No receiver configured");
    await this.receiver.connect();
    const emails = await this.receiver.fetchUnread();
    await this.receiver.disconnect();
    return emails;
  }

  async search(query: string): Promise<Email[]> {
    if (!this.receiver) throw new Error("No receiver configured");
    await this.receiver.connect();
    const emails = await this.receiver.search(query);
    await this.receiver.disconnect();
    return emails;
  }

  // ─── Filtering ───

  filterEmails(emails: Email[], rules: FilterRule[]): Email[] {
    return this.filter.apply(emails, rules);
  }

  // ─── Templates ───

  registerTemplate(name: string, template: Omit<Template, "name">): void {
    this.templates.register(name, template);
  }

  // ─── Auto-Reply ───

  addAutoReply(rule: AutoReplyRule): void {
    this.autoReplies.push(rule);
  }

  removeAutoReply(name: string): void {
    this.autoReplies = this.autoReplies.filter((r) => r.name !== name);
  }

  async processAutoReplies(): Promise<EmailResult[]> {
    if (!this.receiver) throw new Error("No receiver configured");

    const unread = await this.unread();
    const results: EmailResult[] = [];

    for (const email of unread) {
      for (const rule of this.autoReplies) {
        if (!rule.enabled) continue;

        const matches = this.filter.matchesAll(email, rule.filters);
        if (!matches) continue;

        // Check cooldown
        const senderKey = `${rule.name}:${email.from}`;
        const lastReply = this.replyCooldowns.get(senderKey) || 0;
        const cooldownMs = (rule.cooldownMinutes || 60) * 60 * 1000;
        if (Date.now() - lastReply < cooldownMs) continue;

        // Build reply
        let replyEmail: Email = {
          from: "", // will be set by transport
          to: email.from,
          subject: rule.reply.subject || `Re: ${email.subject}`,
          html: rule.reply.html,
          text: rule.reply.text,
        };

        if (rule.reply.template) {
          replyEmail = this.templates.apply(
            replyEmail,
            rule.reply.template,
            { ...rule.reply.templateVars, senderName: email.from, originalSubject: email.subject }
          );
        }

        const result = await this.send(replyEmail);
        results.push(result);

        this.replyCooldowns.set(senderKey, Date.now());
      }
    }

    return results;
  }

  // ─── Tracking ───

  handleTrackingPixel(trackingId: string): { opened: boolean; timestamp: Date } {
    return this.tracker.recordOpen(trackingId);
  }

  getOpenStats(): Map<string, { openedAt: Date; count: number }> {
    return this.tracker.getStats();
  }

  // ─── Scheduler ───

  getScheduled(): Map<string, any> {
    return this.scheduler.getAll();
  }

  cancelScheduled(id: string): boolean {
    return this.scheduler.cancel(id);
  }
}
