export interface ClickEvent {
  trackingId: string;
  originalUrl: string;
  clickedAt: Date;
  count: number;
}

export class ClickTracker {
  private clicks: Map<string, ClickEvent> = new Map();

  // Rewrite all links in HTML to go through tracking
  rewriteLinks(html: string, trackingId: string, baseUrl?: string): string {
    const base = baseUrl || "{{CLICK_TRACKING_URL}}";

    return html.replace(
      /href="(https?:\/\/[^"]+)"/g,
      (match, url) => {
        // Don't track unsubscribe links
        if (url.includes("unsubscribe")) return match;
        const linkId = `${trackingId}-${Buffer.from(url).toString("base64url").slice(0, 20)}`;
        const trackUrl = `${base}?id=${linkId}&url=${encodeURIComponent(url)}`;
        this.registerLink(linkId, url);
        return `href="${trackUrl}"`;
      }
    );
  }

  private registerLink(linkId: string, originalUrl: string): void {
    if (!this.clicks.has(linkId)) {
      this.clicks.set(linkId, {
        trackingId: linkId,
        originalUrl,
        clickedAt: new Date(0),
        count: 0,
      });
    }
  }

  // Handle a click — returns the original URL to redirect to
  recordClick(linkId: string): string | null {
    const event = this.clicks.get(linkId);
    if (!event) return null;
    event.count++;
    event.clickedAt = new Date();
    return event.originalUrl;
  }

  getClickStats(): Map<string, ClickEvent> {
    return new Map(this.clicks);
  }

  getClickCount(linkId: string): number {
    return this.clicks.get(linkId)?.count || 0;
  }

  getTotalClicks(trackingIdPrefix: string): number {
    let total = 0;
    for (const [id, event] of this.clicks) {
      if (id.startsWith(trackingIdPrefix)) total += event.count;
    }
    return total;
  }
}
