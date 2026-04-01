import imapSimple from "imap-simple";
import { simpleParser } from "mailparser";
import { Email, ImapConfig, Receiver } from "../types";

export class ImapReceiver implements Receiver {
  private config: ImapConfig;
  private connection: any = null;

  constructor(config: ImapConfig) {
    this.config = config;
  }

  async connect(): Promise<void> {
    this.connection = await imapSimple.connect({
      imap: {
        user: this.config.auth.user,
        password: this.config.auth.pass,
        host: this.config.host,
        port: this.config.port,
        tls: this.config.tls,
        authTimeout: 10000,
        tlsOptions: { rejectUnauthorized: false },
      },
    });
  }

  async disconnect(): Promise<void> {
    if (this.connection) {
      this.connection.end();
      this.connection = null;
    }
  }

  async fetchInbox(limit = 20, offset = 0): Promise<Email[]> {
    await this.connection.openBox("INBOX");
    const messages = await this.connection.search(["ALL"], {
      bodies: [""],
      markSeen: false,
    });

    const sorted = messages.reverse().slice(offset, offset + limit);
    return this.parseMessages(sorted);
  }

  async fetchUnread(): Promise<Email[]> {
    await this.connection.openBox("INBOX");
    const messages = await this.connection.search(["UNSEEN"], {
      bodies: [""],
      markSeen: false,
    });
    return this.parseMessages(messages);
  }

  async search(query: string): Promise<Email[]> {
    await this.connection.openBox("INBOX");
    const criteria = [["OR", ["SUBJECT", query], ["FROM", query], ["BODY", query]]];
    const messages = await this.connection.search(criteria, {
      bodies: [""],
      markSeen: false,
    });
    return this.parseMessages(messages);
  }

  async markRead(id: string): Promise<void> {
    await this.connection.addFlags(id, ["\\Seen"]);
  }

  async markUnread(id: string): Promise<void> {
    await this.connection.delFlags(id, ["\\Seen"]);
  }

  async delete(id: string): Promise<void> {
    await this.connection.addFlags(id, ["\\Deleted"]);
  }

  async move(id: string, folder: string): Promise<void> {
    await this.connection.moveMessage(id, folder);
  }

  private async parseMessages(messages: any[]): Promise<Email[]> {
    const emails: Email[] = [];
    for (const msg of messages) {
      try {
        const raw = msg.parts.find((p: any) => p.which === "")?.body || "";
        const parsed = await simpleParser(raw);
        emails.push({
          id: msg.attributes?.uid?.toString(),
          from: parsed.from?.text || "",
          to: parsed.to?.text || "",
          subject: parsed.subject || "",
          text: parsed.text,
          html: parsed.html || undefined,
          date: parsed.date,
          read: msg.attributes?.flags?.includes("\\Seen") || false,
          starred: msg.attributes?.flags?.includes("\\Flagged") || false,
          attachments: parsed.attachments?.map((a: any) => ({
            filename: a.filename || "attachment",
            content: a.content,
            contentType: a.contentType,
          })),
        });
      } catch {}
    }
    return emails;
  }
}
