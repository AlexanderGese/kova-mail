import nodemailer from "nodemailer";
import { Email, EmailOptions, EmailResult, SmtpConfig, Transport } from "../types";

export class SmtpTransport implements Transport {
  private transporter: nodemailer.Transporter;
  private defaultFrom: string;

  constructor(config: SmtpConfig) {
    this.transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure ?? config.port === 465,
      auth: config.auth,
    });
    this.defaultFrom = config.from || config.auth.user;
  }

  async send(email: Email, options?: EmailOptions): Promise<EmailResult> {
    try {
      const info = await this.transporter.sendMail({
        from: email.from || this.defaultFrom,
        to: Array.isArray(email.to) ? email.to.join(", ") : email.to,
        cc: email.cc ? (Array.isArray(email.cc) ? email.cc.join(", ") : email.cc) : undefined,
        bcc: email.bcc ? (Array.isArray(email.bcc) ? email.bcc.join(", ") : email.bcc) : undefined,
        subject: email.subject,
        text: email.text,
        html: email.html,
        replyTo: email.replyTo,
        attachments: email.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content,
          contentType: a.contentType,
          path: a.path,
        })),
        priority: options?.priority,
        headers: email.headers,
      });

      return {
        success: true,
        messageId: info.messageId,
        trackingId: options?.trackingId,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async sendBulk(emails: { email: Email; options?: EmailOptions }[]): Promise<EmailResult[]> {
    const results: EmailResult[] = [];
    for (const { email, options } of emails) {
      const result = await this.send(email, options);
      results.push(result);
      // Small delay to avoid rate limits
      await new Promise((r) => setTimeout(r, 100));
    }
    return results;
  }
}
