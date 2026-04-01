import nodemailer from "nodemailer";
import { google } from "googleapis";
import { Email, EmailOptions, EmailResult, GmailConfig, Transport } from "../types";

export class GmailTransport implements Transport {
  private config: GmailConfig;
  private transporter: nodemailer.Transporter | null = null;

  constructor(config: GmailConfig) {
    this.config = config;
  }

  private async getTransporter(): Promise<nodemailer.Transporter> {
    if (this.transporter) return this.transporter;

    const oauth2Client = new google.auth.OAuth2(
      this.config.clientId,
      this.config.clientSecret
    );
    oauth2Client.setCredentials({ refresh_token: this.config.refreshToken });
    const { token } = await oauth2Client.getAccessToken();

    this.transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        type: "OAuth2",
        user: this.config.from || "",
        clientId: this.config.clientId,
        clientSecret: this.config.clientSecret,
        refreshToken: this.config.refreshToken,
        accessToken: token || "",
      },
    });

    return this.transporter;
  }

  async send(email: Email, options?: EmailOptions): Promise<EmailResult> {
    try {
      const transporter = await this.getTransporter();
      const info = await transporter.sendMail({
        from: email.from || this.config.from,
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
        })),
      });

      return { success: true, messageId: info.messageId, trackingId: options?.trackingId };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async sendBulk(emails: { email: Email; options?: EmailOptions }[]): Promise<EmailResult[]> {
    const results: EmailResult[] = [];
    for (const { email, options } of emails) {
      results.push(await this.send(email, options));
      await new Promise((r) => setTimeout(r, 200));
    }
    return results;
  }
}
