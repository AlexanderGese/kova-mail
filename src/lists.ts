export class SenderLists {
  private whitelist: Set<string> = new Set();
  private blacklist: Set<string> = new Set();
  private domainWhitelist: Set<string> = new Set();
  private domainBlacklist: Set<string> = new Set();

  // Whitelist
  allowSender(email: string): void { this.whitelist.add(email.toLowerCase()); }
  allowDomain(domain: string): void { this.domainWhitelist.add(domain.toLowerCase()); }

  // Blacklist
  blockSender(email: string): void { this.blacklist.add(email.toLowerCase()); }
  blockDomain(domain: string): void { this.domainBlacklist.add(domain.toLowerCase()); }

  // Remove
  removeAllow(email: string): void { this.whitelist.delete(email.toLowerCase()); }
  removeAllowDomain(domain: string): void { this.domainWhitelist.delete(domain.toLowerCase()); }
  removeBlock(email: string): void { this.blacklist.delete(email.toLowerCase()); }
  removeBlockDomain(domain: string): void { this.domainBlacklist.delete(domain.toLowerCase()); }

  // Check
  isAllowed(email: string): boolean {
    const lower = email.toLowerCase();
    const domain = lower.split("@")[1];

    // Blacklist takes priority
    if (this.blacklist.has(lower)) return false;
    if (domain && this.domainBlacklist.has(domain)) return false;

    // If whitelist is empty, allow all (that aren't blacklisted)
    if (this.whitelist.size === 0 && this.domainWhitelist.size === 0) return true;

    // Check whitelist
    if (this.whitelist.has(lower)) return true;
    if (domain && this.domainWhitelist.has(domain)) return true;

    return false;
  }

  isBlocked(email: string): boolean {
    return !this.isAllowed(email);
  }

  // Filter an array of emails
  filterAllowed(emails: string[]): { allowed: string[]; blocked: string[] } {
    const allowed: string[] = [];
    const blocked: string[] = [];
    for (const email of emails) {
      if (this.isAllowed(email)) allowed.push(email);
      else blocked.push(email);
    }
    return { allowed, blocked };
  }

  // Get lists
  getWhitelist(): string[] { return Array.from(this.whitelist); }
  getBlacklist(): string[] { return Array.from(this.blacklist); }
  getDomainWhitelist(): string[] { return Array.from(this.domainWhitelist); }
  getDomainBlacklist(): string[] { return Array.from(this.domainBlacklist); }

  // Bulk operations
  importBlacklist(emails: string[]): void { emails.forEach((e) => this.blockSender(e)); }
  importWhitelist(emails: string[]): void { emails.forEach((e) => this.allowSender(e)); }

  // Stats
  stats(): { whitelisted: number; blacklisted: number; domainsWhitelisted: number; domainsBlacklisted: number } {
    return {
      whitelisted: this.whitelist.size,
      blacklisted: this.blacklist.size,
      domainsWhitelisted: this.domainWhitelist.size,
      domainsBlacklisted: this.domainBlacklist.size,
    };
  }
}
