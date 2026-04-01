export class HtmlToText {
  convert(html: string): string {
    let text = html;

    // Remove scripts and styles
    text = text.replace(/<script[\s\S]*?<\/script>/gi, "");
    text = text.replace(/<style[\s\S]*?<\/style>/gi, "");

    // Convert common elements
    text = text.replace(/<br\s*\/?>/gi, "\n");
    text = text.replace(/<\/p>/gi, "\n\n");
    text = text.replace(/<\/div>/gi, "\n");
    text = text.replace(/<\/h[1-6]>/gi, "\n\n");
    text = text.replace(/<h[1-6][^>]*>/gi, "");
    text = text.replace(/<li[^>]*>/gi, "  - ");
    text = text.replace(/<\/li>/gi, "\n");
    text = text.replace(/<\/tr>/gi, "\n");
    text = text.replace(/<\/td>/gi, "\t");
    text = text.replace(/<hr[^>]*>/gi, "\n---\n");

    // Convert links: <a href="url">text</a> → text (url)
    text = text.replace(/<a[^>]+href="([^"]*)"[^>]*>(.*?)<\/a>/gi, (_, url, label) => {
      const cleanLabel = label.replace(/<[^>]*>/g, "").trim();
      if (cleanLabel === url || !cleanLabel) return url;
      return `${cleanLabel} (${url})`;
    });

    // Convert bold/strong
    text = text.replace(/<(b|strong)[^>]*>(.*?)<\/(b|strong)>/gi, "*$2*");

    // Convert italic/em
    text = text.replace(/<(i|em)[^>]*>(.*?)<\/(i|em)>/gi, "_$2_");

    // Remove all remaining HTML tags
    text = text.replace(/<[^>]*>/g, "");

    // Decode HTML entities
    text = text.replace(/&amp;/g, "&");
    text = text.replace(/&lt;/g, "<");
    text = text.replace(/&gt;/g, ">");
    text = text.replace(/&quot;/g, '"');
    text = text.replace(/&#39;/g, "'");
    text = text.replace(/&nbsp;/g, " ");
    text = text.replace(/&ldquo;/g, '"');
    text = text.replace(/&rdquo;/g, '"');
    text = text.replace(/&lsquo;/g, "'");
    text = text.replace(/&rsquo;/g, "'");
    text = text.replace(/&mdash;/g, "—");
    text = text.replace(/&ndash;/g, "–");
    text = text.replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code)));

    // Clean up whitespace
    text = text.replace(/[ \t]+/g, " ");
    text = text.replace(/\n{3,}/g, "\n\n");
    text = text.trim();

    return text;
  }
}
