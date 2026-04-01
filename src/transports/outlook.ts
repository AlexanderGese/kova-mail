import { Email, EmailOptions, EmailResult, OutlookConfig, Transport } from "../types";

export class OutlookTransport implements Transport {
  private config: OutlookConfig;
  private accessToken: string | null = null;

  constructor(config: OutlookConfig) {
    this.config = config;
  }

  private async getAccessToken(): Promise<string> {
    if (this.accessToken) return this.accessToken;

    const params = new URLSearchParams({
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
      refresh_token: this.config.refreshToken || "",
      grant_type: "refresh_token",
      scope: "https://graph.microsoft.com/Mail.Send",
    });

    const res = await fetch(
      `https://login.microsoftonline.com/${this.config.tenantId}/oauth2/v2.0/token`,
      { method: "POST", body: params }
    );
    const data = (await res.json()) as { access_token: string };
    this.accessToken = data.access_token;
    return this.accessToken!;
  }

  async send(email: Email, options?: EmailOptions): Promise<EmailResult> {
    try {
      const token = await this.getAccessToken();
      const res = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            subject: email.subject,
            body: {
              contentType: email.html ? "HTML" : "Text",
              content: email.html || email.text || "",
            },
            toRecipients: (Array.isArray(email.to) ? email.to : [email.to]).map((e) => ({
              emailAddress: { address: e },
            })),
            ccRecipients: email.cc
              ? (Array.isArray(email.cc) ? email.cc : [email.cc]).map((e) => ({
                  emailAddress: { address: e },
                }))
              : [],
            attachments: email.attachments?.map((a) => ({
              "@odata.type": "#microsoft.graph.fileAttachment",
              name: a.filename,
              contentBytes: typeof a.content === "string" ? Buffer.from(a.content).toString("base64") : a.content.toString("base64"),
              contentType: a.contentType || "application/octet-stream",
            })),
          },
        }),
      });

      if (res.ok) {
        return { success: true, trackingId: options?.trackingId };
      }
      const errData = (await res.json()) as { error?: { message?: string } };
      return { success: false, error: errData.error?.message || "Failed to send" };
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
