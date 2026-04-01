// Core
export { KovaMail } from "./client";

// Transports
export { SmtpTransport } from "./transports/smtp";
export { GmailTransport } from "./transports/gmail";
export { OutlookTransport } from "./transports/outlook";

// Receivers
export { ImapReceiver } from "./receivers/imap";
export { GmailReceiver } from "./receivers/gmail";

// Features
export { TemplateEngine } from "./templates";
export { EmailFilter } from "./filters";
export { OpenTracker } from "./tracking";
export { ClickTracker } from "./click-tracking";
export { Scheduler } from "./scheduler";
export { SequenceEngine } from "./sequences";
export { BounceDetector } from "./bounce";
export { UnsubscribeManager } from "./unsubscribe";
export { EmailValidator } from "./validation";
export { RetryHandler } from "./retry";
export { HtmlToText } from "./html-to-text";
export { DomainChecker } from "./domain-check";
export { SpamChecker } from "./spam-check";
export { WebhookManager } from "./webhooks";
export { ContactList } from "./contacts";
export { ABTester } from "./ab-testing";
export { EmailPreviewer } from "./preview";
export { RateLimiter } from "./rate-limiter";
export { EmailQueue } from "./queue";
export { CsvHelper } from "./csv";
export { EmailThreader } from "./threading";
export { CalendarInvite } from "./calendar";
export { SignatureManager } from "./signatures";
export { ForwardingEngine } from "./forwarding";
export { SenderLists } from "./lists";
export { Analytics } from "./analytics";

// Types
export type {
  Email, EmailOptions, EmailResult, EmailAttachment,
  TransportConfig, SmtpConfig, GmailConfig, OutlookConfig,
  ReceiverConfig, ImapConfig,
  FilterRule, FilterAction,
  Template, TemplateVars,
  ScheduledEmail,
  AutoReplyRule,
  Transport, Receiver,
} from "./types";
export type { SequenceStep, Sequence } from "./sequences";
export type { BounceResult } from "./bounce";
export type { UnsubscribeOptions } from "./unsubscribe";
export type { ClickEvent } from "./click-tracking";
export type { ValidationResult } from "./validation";
export type { RetryOptions } from "./retry";
export type { DomainCheckResult } from "./domain-check";
export type { SpamCheckResult } from "./spam-check";
export type { WebhookEvent, WebhookPayload, WebhookHandler } from "./webhooks";
export type { Contact } from "./contacts";
export type { ABVariant, ABTestResult } from "./ab-testing";
export type { EmailPreview } from "./preview";
export type { RateLimitConfig } from "./rate-limiter";
export type { QueuedEmail } from "./queue";
export type { EmailThread } from "./threading";
export type { CalendarEvent } from "./calendar";
export type { Signature } from "./signatures";
export type { ForwardingRule } from "./forwarding";
export type { AnalyticsSnapshot, CampaignStats } from "./analytics";
