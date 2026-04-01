import { Contact } from "./contacts";
import { BounceResult } from "./bounce";

export class CsvHelper {
  // Export contacts to CSV string
  exportContacts(contacts: Contact[]): string {
    const headers = ["email", "name", "tags", "subscribedAt", "bounced", "unsubscribed"];
    const rows = contacts.map((c) => [
      this.escape(c.email),
      this.escape(c.name || ""),
      this.escape(c.tags.join("; ")),
      this.escape(c.subscribedAt?.toISOString() || ""),
      c.bounced ? "true" : "false",
      c.unsubscribed ? "true" : "false",
    ]);
    return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  }

  // Export bounce list to CSV
  exportBounces(bounces: BounceResult[]): string {
    const headers = ["email", "type", "reason"];
    const rows = bounces.map((b) => [this.escape(b.email), b.type, this.escape(b.reason)]);
    return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  }

  // Export any array of objects to CSV
  exportGeneric(data: Record<string, any>[]): string {
    if (data.length === 0) return "";
    const headers = Object.keys(data[0]);
    const rows = data.map((item) =>
      headers.map((h) => this.escape(String(item[h] ?? "")))
    );
    return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  }

  // Import contacts from CSV string
  importContacts(csv: string): { email: string; name?: string; tags?: string[] }[] {
    const lines = csv.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return [];

    const headers = this.parseLine(lines[0]).map((h) => h.toLowerCase().trim());
    const emailIdx = headers.findIndex((h) => h === "email" || h === "e-mail" || h === "email address");
    const nameIdx = headers.findIndex((h) => h === "name" || h === "full name" || h === "fullname");
    const tagsIdx = headers.findIndex((h) => h === "tags" || h === "labels" || h === "groups");

    if (emailIdx === -1) return [];

    const contacts: { email: string; name?: string; tags?: string[] }[] = [];
    for (let i = 1; i < lines.length; i++) {
      const values = this.parseLine(lines[i]);
      const email = values[emailIdx]?.trim();
      if (!email || !email.includes("@")) continue;

      contacts.push({
        email,
        name: nameIdx >= 0 ? values[nameIdx]?.trim() : undefined,
        tags: tagsIdx >= 0 ? values[tagsIdx]?.split(";").map((t) => t.trim()).filter(Boolean) : undefined,
      });
    }
    return contacts;
  }

  private escape(value: string): string {
    if (value.includes(",") || value.includes('"') || value.includes("\n")) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }

  private parseLine(line: string): string[] {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
        else inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        result.push(current); current = "";
      } else {
        current += ch;
      }
    }
    result.push(current);
    return result;
  }
}
