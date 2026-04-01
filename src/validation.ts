import dns from "dns";
import { promisify } from "util";
import net from "net";

const resolveMx = promisify(dns.resolveMx);

export interface ValidationResult {
  email: string;
  valid: boolean;
  reason: string;
  details: {
    syntaxValid: boolean;
    domainExists: boolean;
    mxRecords: boolean;
    disposable: boolean;
    roleAccount: boolean;
  };
}

// Common disposable email domains
const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com", "guerrillamail.com", "tempmail.com", "throwaway.email",
  "yopmail.com", "sharklasers.com", "guerrillamailblock.com", "grr.la",
  "dispostable.com", "trashmail.com", "mailnesia.com", "maildrop.cc",
  "fakeinbox.com", "tempinbox.com", "burnermail.io", "temp-mail.org",
  "10minutemail.com", "minutemail.com", "emailondeck.com", "mohmal.com",
  "getnada.com", "inboxkitten.com", "mailsac.com",
]);

// Common role-based prefixes
const ROLE_PREFIXES = [
  "admin", "info", "support", "sales", "help", "contact", "noreply",
  "no-reply", "webmaster", "postmaster", "abuse", "security", "billing",
  "marketing", "press", "media", "office", "hello", "team",
];

export class EmailValidator {
  // Full validation
  async validate(email: string): Promise<ValidationResult> {
    const result: ValidationResult = {
      email,
      valid: false,
      reason: "",
      details: {
        syntaxValid: false,
        domainExists: false,
        mxRecords: false,
        disposable: false,
        roleAccount: false,
      },
    };

    // 1. Syntax check
    const syntaxRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    if (!syntaxRegex.test(email)) {
      result.reason = "Invalid email syntax";
      return result;
    }
    result.details.syntaxValid = true;

    const [local, domain] = email.split("@");

    // 2. Check for disposable domain
    if (DISPOSABLE_DOMAINS.has(domain.toLowerCase())) {
      result.details.disposable = true;
      result.reason = "Disposable email address";
      return result;
    }

    // 3. Check for role account
    if (ROLE_PREFIXES.includes(local.toLowerCase())) {
      result.details.roleAccount = true;
      // Not invalid, just flagged
    }

    // 4. DNS MX record check
    try {
      const mx = await resolveMx(domain);
      if (mx && mx.length > 0) {
        result.details.mxRecords = true;
        result.details.domainExists = true;
      } else {
        result.reason = "No MX records found";
        return result;
      }
    } catch (err: any) {
      if (err.code === "ENOTFOUND" || err.code === "ENODATA") {
        result.reason = "Domain does not exist";
        return result;
      }
      // DNS might be temporarily unavailable
      result.details.domainExists = true; // assume it exists
    }

    result.valid = true;
    result.reason = result.details.roleAccount ? "Valid (role account)" : "Valid";
    return result;
  }

  // Batch validate
  async validateBatch(emails: string[]): Promise<ValidationResult[]> {
    return Promise.all(emails.map((e) => this.validate(e)));
  }

  // Quick syntax-only check (no DNS)
  isValidSyntax(email: string): boolean {
    return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+\.[a-zA-Z]{2,}$/.test(email);
  }

  // Check if disposable
  isDisposable(email: string): boolean {
    const domain = email.split("@")[1];
    return DISPOSABLE_DOMAINS.has(domain?.toLowerCase() || "");
  }
}
