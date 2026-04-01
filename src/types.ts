export interface EmailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
  path?: string;
}

export interface Email {
  id?: string;
  from: string;
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject: string;
  text?: string;
  html?: string;
  attachments?: EmailAttachment[];
  headers?: Record<string, string>;
  replyTo?: string;
  date?: Date;
  labels?: string[];
  folder?: string;
  read?: boolean;
  starred?: boolean;
}

export interface EmailOptions {
  trackOpens?: boolean;
  trackingId?: string;
  scheduledAt?: Date;
  template?: string;
  templateVars?: TemplateVars;
  priority?: "high" | "normal" | "low";
  tags?: string[];
}

export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
  trackingId?: string;
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure?: boolean;
  auth: {
    user: string;
    pass: string;
  };
  from?: string;
}

export interface GmailConfig {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  from?: string;
}

export interface OutlookConfig {
  clientId: string;
  clientSecret: string;
  tenantId: string;
  refreshToken?: string;
  from?: string;
}

export type TransportConfig =
  | { type: "smtp"; config: SmtpConfig }
  | { type: "gmail"; config: GmailConfig }
  | { type: "outlook"; config: OutlookConfig };

export interface ImapConfig {
  host: string;
  port: number;
  tls: boolean;
  auth: {
    user: string;
    pass: string;
  };
}

export type ReceiverConfig =
  | { type: "imap"; config: ImapConfig }
  | { type: "gmail"; config: GmailConfig };

export interface Template {
  name: string;
  subject: string;
  html: string;
  text?: string;
}

export type TemplateVars = Record<string, string | number>;

export interface FilterRule {
  field: "from" | "to" | "subject" | "body" | "date" | "labels";
  operator: "contains" | "equals" | "startsWith" | "endsWith" | "before" | "after" | "regex";
  value: string;
}

export interface FilterAction {
  type: "label" | "move" | "delete" | "markRead" | "star" | "forward" | "autoReply";
  value?: string;
}

export interface AutoReplyRule {
  name: string;
  filters: FilterRule[];
  reply: {
    subject?: string;
    html?: string;
    text?: string;
    template?: string;
    templateVars?: TemplateVars;
  };
  enabled: boolean;
  maxRepliesPerSender?: number;
  cooldownMinutes?: number;
}

export interface ScheduledEmail {
  id: string;
  email: Email;
  options: EmailOptions;
  scheduledAt: Date;
  status: "pending" | "sent" | "failed";
  error?: string;
}

export interface Transport {
  send(email: Email, options?: EmailOptions): Promise<EmailResult>;
  sendBulk(emails: { email: Email; options?: EmailOptions }[]): Promise<EmailResult[]>;
}

export interface Receiver {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  fetchInbox(limit?: number, offset?: number): Promise<Email[]>;
  fetchUnread(): Promise<Email[]>;
  search(query: string): Promise<Email[]>;
  markRead(id: string): Promise<void>;
  markUnread(id: string): Promise<void>;
  delete(id: string): Promise<void>;
  move(id: string, folder: string): Promise<void>;
}
