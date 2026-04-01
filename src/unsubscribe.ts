export interface UnsubscribeOptions {
  url?: string; // custom unsubscribe URL
  text?: string; // custom footer text
}

export class UnsubscribeManager {
  private unsubscribed: Set<string> = new Set();
  private baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || "{{UNSUBSCRIBE_URL}}";
  }

  // Inject unsubscribe link into HTML email
  injectLink(html: string, recipientEmail: string, options?: UnsubscribeOptions): string {
    const token = Buffer.from(recipientEmail).toString("base64url");
    const url = options?.url || `${this.baseUrl}?token=${token}`;
    const text = options?.text || "If you no longer wish to receive these emails, you can";

    const footer = `
      <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #e0e0e0; font-size: 11px; color: #999; text-align: center; font-family: sans-serif;">
        ${text} <a href="${url}" style="color: #999; text-decoration: underline;">unsubscribe here</a>.
      </div>
    `;

    if (html.includes("</body>")) {
      return html.replace("</body>", `${footer}</body>`);
    }
    return html + footer;
  }

  // Add List-Unsubscribe headers (RFC 8058 one-click)
  getHeaders(recipientEmail: string, unsubscribeUrl?: string): Record<string, string> {
    const token = Buffer.from(recipientEmail).toString("base64url");
    const url = unsubscribeUrl || `${this.baseUrl}?token=${token}`;
    return {
      "List-Unsubscribe": `<${url}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    };
  }

  // Handle an unsubscribe request
  handleUnsubscribe(token: string): { success: boolean; email: string } {
    try {
      const email = Buffer.from(token, "base64url").toString("utf-8");
      this.unsubscribed.add(email.toLowerCase());
      return { success: true, email };
    } catch {
      return { success: false, email: "" };
    }
  }

  // Check if email is unsubscribed
  isUnsubscribed(email: string): boolean {
    return this.unsubscribed.has(email.toLowerCase());
  }

  // Manually unsubscribe
  add(email: string): void {
    this.unsubscribed.add(email.toLowerCase());
  }

  // Resubscribe
  remove(email: string): void {
    this.unsubscribed.delete(email.toLowerCase());
  }

  // Get all unsubscribed emails
  list(): string[] {
    return Array.from(this.unsubscribed);
  }

  // Clean a list — remove unsubscribed
  cleanList(emails: string[]): { valid: string[]; removed: string[] } {
    const valid: string[] = [];
    const removed: string[] = [];
    for (const email of emails) {
      if (this.isUnsubscribed(email)) {
        removed.push(email);
      } else {
        valid.push(email);
      }
    }
    return { valid, removed };
  }
}
