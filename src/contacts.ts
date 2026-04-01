export interface Contact {
  email: string;
  name?: string;
  tags: string[];
  metadata: Record<string, string>;
  subscribedAt: Date;
  lastEmailedAt?: Date;
  bounced: boolean;
  unsubscribed: boolean;
}

export class ContactList {
  private contacts: Map<string, Contact> = new Map();

  add(email: string, data?: { name?: string; tags?: string[]; metadata?: Record<string, string> }): Contact {
    const existing = this.contacts.get(email.toLowerCase());
    if (existing) {
      // Update existing
      if (data?.name) existing.name = data.name;
      if (data?.tags) existing.tags = [...new Set([...existing.tags, ...data.tags])];
      if (data?.metadata) existing.metadata = { ...existing.metadata, ...data.metadata };
      return existing;
    }

    const contact: Contact = {
      email: email.toLowerCase(),
      name: data?.name || "",
      tags: data?.tags || [],
      metadata: data?.metadata || {},
      subscribedAt: new Date(),
      bounced: false,
      unsubscribed: false,
    };

    this.contacts.set(email.toLowerCase(), contact);
    return contact;
  }

  remove(email: string): boolean {
    return this.contacts.delete(email.toLowerCase());
  }

  get(email: string): Contact | undefined {
    return this.contacts.get(email.toLowerCase());
  }

  // Get all active (non-bounced, non-unsubscribed) contacts
  getActive(): Contact[] {
    return Array.from(this.contacts.values()).filter((c) => !c.bounced && !c.unsubscribed);
  }

  // Get contacts by tag
  getByTag(tag: string): Contact[] {
    return this.getActive().filter((c) => c.tags.includes(tag));
  }

  // Get contacts by segment (multiple tags, AND logic)
  getBySegment(tags: string[]): Contact[] {
    return this.getActive().filter((c) => tags.every((t) => c.tags.includes(t)));
  }

  // Search contacts
  search(query: string): Contact[] {
    const q = query.toLowerCase();
    return Array.from(this.contacts.values()).filter(
      (c) => c.email.includes(q) || (c.name && c.name.toLowerCase().includes(q))
    );
  }

  // Tag management
  addTag(email: string, tag: string): void {
    const contact = this.contacts.get(email.toLowerCase());
    if (contact && !contact.tags.includes(tag)) contact.tags.push(tag);
  }

  removeTag(email: string, tag: string): void {
    const contact = this.contacts.get(email.toLowerCase());
    if (contact) contact.tags = contact.tags.filter((t) => t !== tag);
  }

  // Bulk import
  import(contacts: { email: string; name?: string; tags?: string[] }[]): { imported: number; skipped: number } {
    let imported = 0;
    let skipped = 0;
    for (const c of contacts) {
      if (!c.email || !c.email.includes("@")) { skipped++; continue; }
      this.add(c.email, { name: c.name, tags: c.tags });
      imported++;
    }
    return { imported, skipped };
  }

  // Export as array
  export(): Contact[] {
    return Array.from(this.contacts.values());
  }

  // Stats
  stats(): { total: number; active: number; bounced: number; unsubscribed: number; tags: Record<string, number> } {
    const all = Array.from(this.contacts.values());
    const tagCounts: Record<string, number> = {};
    for (const c of all) {
      for (const t of c.tags) {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
      }
    }
    return {
      total: all.length,
      active: all.filter((c) => !c.bounced && !c.unsubscribed).length,
      bounced: all.filter((c) => c.bounced).length,
      unsubscribed: all.filter((c) => c.unsubscribed).length,
      tags: tagCounts,
    };
  }

  size(): number {
    return this.contacts.size;
  }
}
