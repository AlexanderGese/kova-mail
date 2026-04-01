export class OpenTracker {
  private opens: Map<string, { openedAt: Date; count: number }> = new Map();

  injectPixel(html: string, trackingId: string): string {
    const pixel = `<img src="{{TRACKING_URL}}?id=${trackingId}" width="1" height="1" style="display:none" alt="" />`;
    if (html.includes("</body>")) {
      return html.replace("</body>", `${pixel}</body>`);
    }
    return html + pixel;
  }

  recordOpen(trackingId: string): { opened: boolean; timestamp: Date } {
    const existing = this.opens.get(trackingId);
    const now = new Date();
    if (existing) {
      existing.count++;
      return { opened: true, timestamp: now };
    }
    this.opens.set(trackingId, { openedAt: now, count: 1 });
    return { opened: true, timestamp: now };
  }

  getStats(): Map<string, { openedAt: Date; count: number }> {
    return new Map(this.opens);
  }

  isOpened(trackingId: string): boolean {
    return this.opens.has(trackingId);
  }

  getOpenCount(trackingId: string): number {
    return this.opens.get(trackingId)?.count || 0;
  }
}
