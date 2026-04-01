export interface Signature {
  name: string;
  html: string;
  text: string;
  isDefault: boolean;
}

export class SignatureManager {
  private signatures: Map<string, Signature> = new Map();
  private defaultName: string | null = null;

  create(name: string, html: string, text?: string, isDefault = false): Signature {
    const sig: Signature = {
      name,
      html,
      text: text || html.replace(/<[^>]*>/g, "").trim(),
      isDefault,
    };
    this.signatures.set(name, sig);
    if (isDefault || this.signatures.size === 1) {
      this.defaultName = name;
    }
    return sig;
  }

  get(name: string): Signature | undefined {
    return this.signatures.get(name);
  }

  getDefault(): Signature | undefined {
    return this.defaultName ? this.signatures.get(this.defaultName) : undefined;
  }

  setDefault(name: string): boolean {
    if (!this.signatures.has(name)) return false;
    this.signatures.forEach((s) => (s.isDefault = false));
    const sig = this.signatures.get(name)!;
    sig.isDefault = true;
    this.defaultName = name;
    return true;
  }

  remove(name: string): boolean {
    const result = this.signatures.delete(name);
    if (name === this.defaultName) this.defaultName = null;
    return result;
  }

  list(): Signature[] {
    return Array.from(this.signatures.values());
  }

  // Inject signature into HTML email
  inject(html: string, signatureName?: string): string {
    const sig = signatureName ? this.get(signatureName) : this.getDefault();
    if (!sig) return html;

    const separator = '<div style="margin-top:24px;padding-top:16px;border-top:1px solid #e0e0e0;font-size:13px;">';
    const sigBlock = `${separator}${sig.html}</div>`;

    if (html.includes("</body>")) {
      return html.replace("</body>", `${sigBlock}</body>`);
    }
    return html + sigBlock;
  }

  // Inject into plain text
  injectText(text: string, signatureName?: string): string {
    const sig = signatureName ? this.get(signatureName) : this.getDefault();
    if (!sig) return text;
    return text + "\n\n--\n" + sig.text;
  }

  // Generate a professional signature from data
  static generate(data: {
    name: string;
    title?: string;
    company?: string;
    phone?: string;
    email?: string;
    website?: string;
    linkedin?: string;
  }): { html: string; text: string } {
    const lines: string[] = [];
    const textLines: string[] = [];

    lines.push(`<strong style="font-size:14px;color:#1a1a1a;">${data.name}</strong>`);
    textLines.push(data.name);

    if (data.title) {
      lines.push(`<span style="color:#666;">${data.title}</span>`);
      textLines.push(data.title);
    }
    if (data.company) {
      lines.push(`<span style="color:#666;">${data.company}</span>`);
      textLines.push(data.company);
    }

    const contactParts: string[] = [];
    const textContact: string[] = [];

    if (data.phone) { contactParts.push(data.phone); textContact.push(`Phone: ${data.phone}`); }
    if (data.email) { contactParts.push(`<a href="mailto:${data.email}" style="color:#0066cc;text-decoration:none;">${data.email}</a>`); textContact.push(`Email: ${data.email}`); }
    if (data.website) { contactParts.push(`<a href="${data.website}" style="color:#0066cc;text-decoration:none;">${data.website.replace(/^https?:\/\//, "")}</a>`); textContact.push(`Web: ${data.website}`); }
    if (data.linkedin) { contactParts.push(`<a href="${data.linkedin}" style="color:#0066cc;text-decoration:none;">LinkedIn</a>`); textContact.push(`LinkedIn: ${data.linkedin}`); }

    if (contactParts.length > 0) {
      lines.push(`<span style="font-size:12px;color:#888;">${contactParts.join(" | ")}</span>`);
    }

    const html = `<div style="font-family:sans-serif;line-height:1.6;">${lines.join("<br>")}</div>`;
    const text = [...textLines, ...textContact].join("\n");

    return { html, text };
  }
}
