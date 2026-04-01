import { google } from "googleapis";
import { Email, GmailConfig, Receiver } from "../types";

export class GmailReceiver implements Receiver {
  private config: GmailConfig;
  private gmail: any = null;

  constructor(config: GmailConfig) {
    this.config = config;
  }

  async connect(): Promise<void> {
    const oauth2Client = new google.auth.OAuth2(
      this.config.clientId,
      this.config.clientSecret
    );
    oauth2Client.setCredentials({ refresh_token: this.config.refreshToken });
    this.gmail = google.gmail({ version: "v1", auth: oauth2Client });
  }

  async disconnect(): Promise<void> {
    this.gmail = null;
  }

  async fetchInbox(limit = 20, offset = 0): Promise<Email[]> {
    const res = await this.gmail.users.messages.list({
      userId: "me",
      maxResults: limit,
      q: "in:inbox",
    });
    return this.fetchMessageDetails(res.data.messages || []);
  }

  async fetchUnread(): Promise<Email[]> {
    const res = await this.gmail.users.messages.list({
      userId: "me",
      q: "is:unread in:inbox",
      maxResults: 50,
    });
    return this.fetchMessageDetails(res.data.messages || []);
  }

  async search(query: string): Promise<Email[]> {
    const res = await this.gmail.users.messages.list({
      userId: "me",
      q: query,
      maxResults: 50,
    });
    return this.fetchMessageDetails(res.data.messages || []);
  }

  async markRead(id: string): Promise<void> {
    await this.gmail.users.messages.modify({
      userId: "me",
      id,
      requestBody: { removeLabelIds: ["UNREAD"] },
    });
  }

  async markUnread(id: string): Promise<void> {
    await this.gmail.users.messages.modify({
      userId: "me",
      id,
      requestBody: { addLabelIds: ["UNREAD"] },
    });
  }

  async delete(id: string): Promise<void> {
    await this.gmail.users.messages.trash({ userId: "me", id });
  }

  async move(id: string, folder: string): Promise<void> {
    await this.gmail.users.messages.modify({
      userId: "me",
      id,
      requestBody: { addLabelIds: [folder] },
    });
  }

  private async fetchMessageDetails(messageRefs: { id: string }[]): Promise<Email[]> {
    const emails: Email[] = [];
    for (const ref of messageRefs) {
      try {
        const msg = await this.gmail.users.messages.get({
          userId: "me",
          id: ref.id,
          format: "full",
        });

        const headers = msg.data.payload?.headers || [];
        const getHeader = (name: string) => headers.find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value || "";

        let body = "";
        const parts = msg.data.payload?.parts || [];
        if (parts.length > 0) {
          const htmlPart = parts.find((p: any) => p.mimeType === "text/html");
          const textPart = parts.find((p: any) => p.mimeType === "text/plain");
          const part = htmlPart || textPart;
          if (part?.body?.data) {
            body = Buffer.from(part.body.data, "base64").toString("utf-8");
          }
        } else if (msg.data.payload?.body?.data) {
          body = Buffer.from(msg.data.payload.body.data, "base64").toString("utf-8");
        }

        emails.push({
          id: ref.id,
          from: getHeader("From"),
          to: getHeader("To"),
          subject: getHeader("Subject"),
          html: body,
          date: new Date(getHeader("Date")),
          read: !msg.data.labelIds?.includes("UNREAD"),
          starred: msg.data.labelIds?.includes("STARRED") || false,
          labels: msg.data.labelIds || [],
        });
      } catch {}
    }
    return emails;
  }
}
