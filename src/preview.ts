export interface EmailPreview {
  subject: string;
  previewText: string; // first ~100 chars of text
  fromDisplay: string;
  toDisplay: string;
  htmlSize: number;
  textSize: number;
  hasAttachments: boolean;
  attachmentCount: number;
  linkCount: number;
  imageCount: number;
  wordCount: number;
  estimatedReadTime: string;
  warnings: string[];
}

export class EmailPreviewer {
  preview(email: { subject?: string; html?: string; text?: string; from?: string; to?: string | string[]; attachments?: any[] }): EmailPreview {
    const html = email.html || "";
    const text = email.text || this.stripHtml(html);
    const warnings: string[] = [];

    // Extract metrics
    const linkCount = (html.match(/href="/g) || []).length;
    const imageCount = (html.match(/<img/g) || []).length;
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    const readTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));

    // Subject line checks
    if (!email.subject) {
      warnings.push("No subject line");
    } else {
      if (email.subject.length > 60) warnings.push("Subject line over 60 chars — may get truncated");
      if (email.subject.length < 10) warnings.push("Subject line is very short");
      if (email.subject === email.subject.toUpperCase()) warnings.push("Subject is ALL CAPS — triggers spam filters");
      if (/[!]{2,}/.test(email.subject)) warnings.push("Multiple exclamation marks in subject");
    }

    // Body checks
    if (!html && !text) {
      warnings.push("Email has no body content");
    }
    if (html && !text) {
      warnings.push("No plain text fallback — some email clients won't render HTML");
    }
    if (html.length > 100000) {
      warnings.push("HTML is over 100KB — may be clipped by Gmail");
    }
    if (imageCount > 0 && wordCount < 50) {
      warnings.push("Heavy on images, light on text — may trigger spam filters");
    }
    if (linkCount > 15) {
      warnings.push(`${linkCount} links — too many links can trigger spam filters`);
    }

    return {
      subject: email.subject || "(no subject)",
      previewText: text.slice(0, 100).replace(/\s+/g, " ").trim() + (text.length > 100 ? "..." : ""),
      fromDisplay: email.from || "(not set)",
      toDisplay: Array.isArray(email.to) ? email.to.join(", ") : email.to || "(not set)",
      htmlSize: html.length,
      textSize: text.length,
      hasAttachments: (email.attachments?.length || 0) > 0,
      attachmentCount: email.attachments?.length || 0,
      linkCount,
      imageCount,
      wordCount,
      estimatedReadTime: `${readTimeMinutes} min`,
      warnings,
    };
  }

  private stripHtml(html: string): string {
    return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  }
}
