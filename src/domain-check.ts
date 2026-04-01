import dns from "dns";
import { promisify } from "util";

const resolveTxt = promisify(dns.resolveTxt);
const resolveMx = promisify(dns.resolveMx);

export interface DomainCheckResult {
  domain: string;
  spf: { found: boolean; record: string; valid: boolean; issues: string[] };
  dkim: { found: boolean; record: string; valid: boolean; selector: string };
  dmarc: { found: boolean; record: string; policy: string; valid: boolean };
  mx: { found: boolean; records: { exchange: string; priority: number }[] };
  score: number; // 0-100
  issues: string[];
  recommendations: string[];
}

export class DomainChecker {
  async check(domain: string, dkimSelector = "default"): Promise<DomainCheckResult> {
    const result: DomainCheckResult = {
      domain,
      spf: { found: false, record: "", valid: false, issues: [] },
      dkim: { found: false, record: "", valid: false, selector: dkimSelector },
      dmarc: { found: false, record: "", policy: "", valid: false },
      mx: { found: false, records: [] },
      score: 0,
      issues: [],
      recommendations: [],
    };

    // Check MX
    try {
      const mx = await resolveMx(domain);
      if (mx && mx.length > 0) {
        result.mx.found = true;
        result.mx.records = mx.sort((a, b) => a.priority - b.priority);
        result.score += 20;
      } else {
        result.issues.push("No MX records found — domain cannot receive email");
      }
    } catch {
      result.issues.push("Failed to resolve MX records");
    }

    // Check SPF
    try {
      const txt = await resolveTxt(domain);
      const spfRecords = txt.flat().filter((r) => r.startsWith("v=spf1"));
      if (spfRecords.length > 0) {
        result.spf.found = true;
        result.spf.record = spfRecords[0];
        result.score += 25;

        if (spfRecords.length > 1) {
          result.spf.issues.push("Multiple SPF records found — only one is allowed");
        }
        if (spfRecords[0].includes("-all")) {
          result.spf.valid = true;
        } else if (spfRecords[0].includes("~all")) {
          result.spf.valid = true;
          result.spf.issues.push("SPF uses soft fail (~all) — consider hard fail (-all)");
        } else if (spfRecords[0].includes("?all") || spfRecords[0].includes("+all")) {
          result.spf.issues.push("SPF is too permissive — use -all or ~all");
        }
      } else {
        result.issues.push("No SPF record found");
        result.recommendations.push("Add an SPF record: v=spf1 include:_spf.google.com ~all");
      }
    } catch {
      result.issues.push("Failed to check SPF");
    }

    // Check DKIM
    try {
      const selectors = [dkimSelector, "google", "selector1", "selector2", "k1", "s1", "mail", "dkim"];
      for (const sel of selectors) {
        try {
          const txt = await resolveTxt(`${sel}._domainkey.${domain}`);
          const dkimRecord = txt.flat().join("");
          if (dkimRecord.includes("v=DKIM1") || dkimRecord.includes("k=rsa")) {
            result.dkim.found = true;
            result.dkim.record = dkimRecord;
            result.dkim.selector = sel;
            result.dkim.valid = true;
            result.score += 25;
            break;
          }
        } catch {}
      }
      if (!result.dkim.found) {
        result.issues.push("No DKIM record found");
        result.recommendations.push("Set up DKIM signing with your email provider");
      }
    } catch {}

    // Check DMARC
    try {
      const txt = await resolveTxt(`_dmarc.${domain}`);
      const dmarcRecord = txt.flat().find((r) => r.startsWith("v=DMARC1"));
      if (dmarcRecord) {
        result.dmarc.found = true;
        result.dmarc.record = dmarcRecord;
        result.dmarc.valid = true;
        result.score += 30;

        const policyMatch = dmarcRecord.match(/p=(\w+)/);
        result.dmarc.policy = policyMatch?.[1] || "none";

        if (result.dmarc.policy === "none") {
          result.recommendations.push("DMARC policy is 'none' — consider upgrading to 'quarantine' or 'reject'");
        }
      } else {
        result.issues.push("No DMARC record found");
        result.recommendations.push("Add a DMARC record: v=DMARC1; p=quarantine; rua=mailto:dmarc@" + domain);
      }
    } catch {
      result.issues.push("Failed to check DMARC");
    }

    return result;
  }
}
