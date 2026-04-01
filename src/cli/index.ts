#!/usr/bin/env node

import readline from "readline";
import { writeFileSync, existsSync, mkdirSync } from "fs";
import { join } from "path";

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

function ask(question: string): Promise<string> {
  return new Promise((resolve) => rl.question(question, resolve));
}

function print(text: string) {
  console.log(text);
}

function bold(text: string) {
  return `\x1b[1m${text}\x1b[0m`;
}

function dim(text: string) {
  return `\x1b[2m${text}\x1b[0m`;
}

function green(text: string) {
  return `\x1b[32m${text}\x1b[0m`;
}

function cyan(text: string) {
  return `\x1b[36m${text}\x1b[0m`;
}

function yellow(text: string) {
  return `\x1b[33m${text}\x1b[0m`;
}

function red(text: string) {
  return `\x1b[31m${text}\x1b[0m`;
}

async function select(question: string, options: string[]): Promise<number> {
  print("");
  options.forEach((opt, i) => print(`  ${cyan(`${i + 1})`)} ${opt}`));
  print("");
  const answer = await ask(`${question} ${dim(`[1-${options.length}]`)}: `);
  const num = parseInt(answer) - 1;
  if (num >= 0 && num < options.length) return num;
  return 0;
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  if (command === "init") {
    await init();
  } else if (command === "check") {
    await checkDomain();
  } else if (command === "validate") {
    await validateEmails();
  } else if (command === "spam") {
    await spamCheck();
  } else {
    printHelp();
  }

  rl.close();
}

function printHelp() {
  print("");
  print(bold("  KOVA MAIL") + dim(" — the last email toolkit you'll ever need"));
  print("");
  print("  " + bold("Commands:"));
  print("");
  print(`  ${cyan("npx kova-mail init")}        ${dim("Interactive setup wizard")}`);
  print(`  ${cyan("npx kova-mail check")}       ${dim("Check domain SPF/DKIM/DMARC")}`);
  print(`  ${cyan("npx kova-mail validate")}    ${dim("Validate email addresses")}`);
  print(`  ${cyan("npx kova-mail spam")}        ${dim("Check email for spam signals")}`);
  print("");
  print("  " + dim("https://github.com/kova-dev/kova-mail"));
  print("");
}

async function init() {
  print("");
  print(bold("  KOVA MAIL") + " — Setup Wizard");
  print(dim("  ─────────────────────────────────"));
  print("");

  // Step 1: Provider
  const providerIdx = await select("Which email provider?", [
    "Gmail (SMTP + App Password)",
    "Gmail (OAuth2)",
    "Outlook / Microsoft 365",
    "Custom SMTP server",
    "SendGrid",
    "Amazon SES",
  ]);

  const providers = ["gmail-smtp", "gmail-oauth", "outlook", "custom-smtp", "sendgrid", "ses"];
  const provider = providers[providerIdx];

  let config: Record<string, string> = {};

  // Step 2: Credentials
  print("");
  print(bold("  Credentials"));
  print(dim("  ─────────────────────────────────"));

  if (provider === "gmail-smtp") {
    print("");
    print(dim("  You need a Gmail App Password."));
    print(dim("  1. Go to https://myaccount.google.com/apppasswords"));
    print(dim("  2. Generate one for 'Mail'"));
    print(dim("  3. Copy the 16-character password"));
    print("");
    config.KOVA_SMTP_HOST = "smtp.gmail.com";
    config.KOVA_SMTP_PORT = "465";
    config.KOVA_SMTP_SECURE = "true";
    config.KOVA_SMTP_USER = await ask("  Gmail address: ");
    config.KOVA_SMTP_PASS = await ask("  App password: ");
    config.KOVA_FROM = config.KOVA_SMTP_USER;
    config.KOVA_IMAP_HOST = "imap.gmail.com";
    config.KOVA_IMAP_PORT = "993";
  } else if (provider === "gmail-oauth") {
    print("");
    print(dim("  You need OAuth2 credentials from Google Cloud Console."));
    print(dim("  1. Create a project at https://console.cloud.google.com"));
    print(dim("  2. Enable Gmail API"));
    print(dim("  3. Create OAuth2 credentials (Web application)"));
    print(dim("  4. Generate a refresh token using the OAuth2 playground"));
    print("");
    config.KOVA_GMAIL_CLIENT_ID = await ask("  Client ID: ");
    config.KOVA_GMAIL_CLIENT_SECRET = await ask("  Client Secret: ");
    config.KOVA_GMAIL_REFRESH_TOKEN = await ask("  Refresh Token: ");
    config.KOVA_FROM = await ask("  Your Gmail address: ");
  } else if (provider === "outlook") {
    print("");
    print(dim("  You need Azure AD app credentials."));
    print(dim("  1. Register an app at https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps"));
    print(dim("  2. Add Mail.Send permission"));
    print(dim("  3. Create a client secret"));
    print("");
    config.KOVA_OUTLOOK_CLIENT_ID = await ask("  Client ID: ");
    config.KOVA_OUTLOOK_CLIENT_SECRET = await ask("  Client Secret: ");
    config.KOVA_OUTLOOK_TENANT_ID = await ask("  Tenant ID: ");
    config.KOVA_OUTLOOK_REFRESH_TOKEN = await ask("  Refresh Token: ");
    config.KOVA_FROM = await ask("  Your email address: ");
  } else if (provider === "sendgrid") {
    print("");
    print(dim("  Get your API key from https://app.sendgrid.com/settings/api_keys"));
    print("");
    config.KOVA_SMTP_HOST = "smtp.sendgrid.net";
    config.KOVA_SMTP_PORT = "465";
    config.KOVA_SMTP_SECURE = "true";
    config.KOVA_SMTP_USER = "apikey";
    config.KOVA_SMTP_PASS = await ask("  SendGrid API Key: ");
    config.KOVA_FROM = await ask("  Verified sender email: ");
  } else if (provider === "ses") {
    print("");
    print(dim("  Get SMTP credentials from AWS SES Console"));
    print("");
    const region = await ask("  AWS Region (e.g. us-east-1): ");
    config.KOVA_SMTP_HOST = `email-smtp.${region}.amazonaws.com`;
    config.KOVA_SMTP_PORT = "465";
    config.KOVA_SMTP_SECURE = "true";
    config.KOVA_SMTP_USER = await ask("  SMTP Username: ");
    config.KOVA_SMTP_PASS = await ask("  SMTP Password: ");
    config.KOVA_FROM = await ask("  Verified sender email: ");
  } else {
    print("");
    config.KOVA_SMTP_HOST = await ask("  SMTP Host: ");
    config.KOVA_SMTP_PORT = await ask("  SMTP Port (465/587): ");
    config.KOVA_SMTP_SECURE = config.KOVA_SMTP_PORT === "465" ? "true" : "false";
    config.KOVA_SMTP_USER = await ask("  Username: ");
    config.KOVA_SMTP_PASS = await ask("  Password: ");
    config.KOVA_FROM = await ask("  From email: ");
  }

  // Step 3: Features
  print("");
  print(bold("  Features"));
  print(dim("  ─────────────────────────────────"));
  print("");

  const wantReceive = await ask("  Enable email receiving? (y/n): ");
  const wantTracking = await ask("  Enable open/click tracking? (y/n): ");
  const wantUnsubscribe = await ask("  Enable unsubscribe management? (y/n): ");

  if (wantTracking.toLowerCase() === "y") {
    config.KOVA_TRACKING_URL = await ask("  Tracking pixel URL (your server): ") || "https://yoursite.com/api/track";
  }
  if (wantUnsubscribe.toLowerCase() === "y") {
    config.KOVA_UNSUBSCRIBE_URL = await ask("  Unsubscribe URL: ") || "https://yoursite.com/unsubscribe";
  }

  // Step 4: Write files
  print("");
  print(bold("  Writing files..."));
  print(dim("  ─────────────────────────────────"));

  const cwd = process.cwd();

  // Write .env
  const envContent = Object.entries(config)
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  writeFileSync(join(cwd, ".env"), envContent + "\n");
  print(green("  ✓") + " .env");

  // Write example file
  const isSmtp = config.KOVA_SMTP_HOST;
  const isGmail = config.KOVA_GMAIL_CLIENT_ID;
  const isOutlook = config.KOVA_OUTLOOK_CLIENT_ID;

  let transportCode = "";
  if (isGmail) {
    transportCode = `{
  type: "gmail",
  config: {
    clientId: process.env.KOVA_GMAIL_CLIENT_ID!,
    clientSecret: process.env.KOVA_GMAIL_CLIENT_SECRET!,
    refreshToken: process.env.KOVA_GMAIL_REFRESH_TOKEN!,
    from: process.env.KOVA_FROM!,
  },
}`;
  } else if (isOutlook) {
    transportCode = `{
  type: "outlook",
  config: {
    clientId: process.env.KOVA_OUTLOOK_CLIENT_ID!,
    clientSecret: process.env.KOVA_OUTLOOK_CLIENT_SECRET!,
    tenantId: process.env.KOVA_OUTLOOK_TENANT_ID!,
    refreshToken: process.env.KOVA_OUTLOOK_REFRESH_TOKEN!,
  },
}`;
  } else {
    transportCode = `{
  type: "smtp",
  config: {
    host: process.env.KOVA_SMTP_HOST!,
    port: parseInt(process.env.KOVA_SMTP_PORT || "465"),
    secure: process.env.KOVA_SMTP_SECURE === "true",
    auth: {
      user: process.env.KOVA_SMTP_USER!,
      pass: process.env.KOVA_SMTP_PASS!,
    },
  },
}`;
  }

  let receiverCode = "";
  if (wantReceive.toLowerCase() === "y" && config.KOVA_IMAP_HOST) {
    receiverCode = `,
  ${isGmail ? `{
    type: "gmail",
    config: {
      clientId: process.env.KOVA_GMAIL_CLIENT_ID!,
      clientSecret: process.env.KOVA_GMAIL_CLIENT_SECRET!,
      refreshToken: process.env.KOVA_GMAIL_REFRESH_TOKEN!,
    },
  }` : `{
    type: "imap",
    config: {
      host: process.env.KOVA_IMAP_HOST || "${config.KOVA_IMAP_HOST || "imap.gmail.com"}",
      port: parseInt(process.env.KOVA_IMAP_PORT || "${config.KOVA_IMAP_PORT || "993"}"),
      tls: true,
      auth: {
        user: process.env.KOVA_SMTP_USER!,
        pass: process.env.KOVA_SMTP_PASS!,
      },
    },
  }`}`;
  }

  const exampleTs = `import { KovaMail } from "kova-mail";
import "dotenv/config";

// Initialize
const mail = new KovaMail(
  ${transportCode}${receiverCode}
);

// Register templates
mail.registerTemplate("welcome", {
  subject: "Welcome, {{name}}!",
  html: \`
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
      <h1 style="color: #1a1a1a;">Welcome to {{company}}</h1>
      <p>Hey {{name}}, thanks for joining. We're excited to work with you.</p>
      <a href="{{link}}" style="display: inline-block; padding: 12px 24px; background: #1a1a1a; color: #fff; text-decoration: none; border-radius: 6px;">Get Started</a>
    </div>
  \`,
});

// Send a basic email
async function sendBasic() {
  const result = await mail.send({
    from: process.env.KOVA_FROM!,
    to: "recipient@example.com",
    subject: "Hello from kova-mail",
    html: "<p>This email was sent with kova-mail.</p>",
  });
  console.log("Sent:", result);
}

// Send with template
async function sendTemplate() {
  const result = await mail.send(
    { from: process.env.KOVA_FROM!, to: "client@example.com", subject: "", html: "" },
    { template: "welcome", templateVars: { name: "Alex", company: "KOVA", link: "https://example.com" } }
  );
  console.log("Template sent:", result);
}

// Send with tracking
async function sendTracked() {
  const result = await mail.send(
    { from: process.env.KOVA_FROM!, to: "lead@example.com", subject: "Your Proposal", html: "<p>Here's the proposal we discussed.</p>" },
    { trackOpens: true }
  );
  console.log("Tracked:", result.trackingId);
}

// Run
sendBasic();
`;

  writeFileSync(join(cwd, "example.ts"), exampleTs);
  print(green("  ✓") + " example.ts");

  // Add .env to .gitignore
  const gitignorePath = join(cwd, ".gitignore");
  if (existsSync(gitignorePath)) {
    const content = require("fs").readFileSync(gitignorePath, "utf-8");
    if (!content.includes(".env")) {
      writeFileSync(gitignorePath, content + "\n.env\n.env.local\n");
      print(green("  ✓") + " Updated .gitignore");
    }
  } else {
    writeFileSync(gitignorePath, "node_modules/\ndist/\n.env\n.env.local\n");
    print(green("  ✓") + " .gitignore");
  }

  // Done
  print("");
  print(dim("  ─────────────────────────────────"));
  print(green("  ✓ Setup complete!"));
  print("");
  print("  " + bold("Next steps:"));
  print(`  ${cyan("1.")} Edit ${bold("example.ts")} with real recipient emails`);
  print(`  ${cyan("2.")} Run: ${bold("npx tsx example.ts")}`);
  print(`  ${cyan("3.")} Check your inbox`);
  print("");
  print(dim("  Docs: https://github.com/kova-dev/kova-mail"));
  print("");
}

async function checkDomain() {
  print("");
  print(bold("  KOVA MAIL") + " — Domain Check");
  print(dim("  ─────────────────────────────────"));
  print("");

  const domain = await ask("  Domain to check: ");
  if (!domain) { print(red("  No domain provided")); return; }

  print("");
  print(dim("  Checking DNS records..."));

  const { DomainChecker } = require("../domain-check");
  const checker = new DomainChecker();
  const result = await checker.check(domain);

  print("");
  print(`  ${result.mx.found ? green("✓") : red("✗")} ${bold("MX Records")}${result.mx.found ? ` — ${result.mx.records.map((r: any) => r.exchange).join(", ")}` : " — Not found"}`);
  print(`  ${result.spf.found ? green("✓") : red("✗")} ${bold("SPF")}${result.spf.found ? ` — ${dim(result.spf.record.slice(0, 60))}` : " — Not found"}`);
  print(`  ${result.dkim.found ? green("✓") : red("✗")} ${bold("DKIM")}${result.dkim.found ? ` — selector: ${result.dkim.selector}` : " — Not found"}`);
  print(`  ${result.dmarc.found ? green("✓") : red("✗")} ${bold("DMARC")}${result.dmarc.found ? ` — policy: ${result.dmarc.policy}` : " — Not found"}`);
  print("");
  print(`  ${bold("Score:")} ${result.score}/100`);

  if (result.issues.length > 0) {
    print("");
    print(yellow("  Issues:"));
    result.issues.forEach((i: string) => print(`  ${yellow("!")} ${i}`));
  }
  if (result.recommendations.length > 0) {
    print("");
    print(cyan("  Recommendations:"));
    result.recommendations.forEach((r: string) => print(`  ${cyan("→")} ${r}`));
  }
  print("");
}

async function validateEmails() {
  print("");
  print(bold("  KOVA MAIL") + " — Email Validator");
  print(dim("  ─────────────────────────────────"));
  print("");

  const input = await ask("  Emails (comma separated): ");
  const emails = input.split(",").map((e) => e.trim()).filter(Boolean);

  if (emails.length === 0) { print(red("  No emails provided")); return; }

  const { EmailValidator } = require("../validation");
  const validator = new EmailValidator();

  print("");
  print(dim("  Validating..."));
  print("");

  for (const email of emails) {
    const result = await validator.validate(email);
    const icon = result.valid ? green("✓") : red("✗");
    const flags: string[] = [];
    if (result.details.disposable) flags.push(yellow("disposable"));
    if (result.details.roleAccount) flags.push(dim("role account"));
    print(`  ${icon} ${bold(email)} — ${result.reason}${flags.length ? ` ${dim(`(${flags.join(", ")})`)}` : ""}`);
  }
  print("");
}

async function spamCheck() {
  print("");
  print(bold("  KOVA MAIL") + " — Spam Checker");
  print(dim("  ─────────────────────────────────"));
  print("");

  const subject = await ask("  Subject line: ");
  const body = await ask("  Email body (text): ");

  const { SpamChecker } = require("../spam-check");
  const checker = new SpamChecker();
  const result = checker.check(subject, `<p>${body}</p>`, body);

  print("");
  const verdictColor = result.verdict === "clean" ? green : result.verdict === "suspicious" ? yellow : red;
  print(`  ${bold("Verdict:")} ${verdictColor(result.verdict.toUpperCase())}`);
  print(`  ${bold("Score:")} ${result.score}/100 ${dim("(lower is better)")}`);

  if (result.issues.length > 0) {
    print("");
    result.issues.forEach((i: any) => {
      print(`  ${yellow(`+${i.points}`)} ${i.description}`);
    });
  } else {
    print(`  ${green("✓")} No spam signals detected`);
  }
  print("");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
