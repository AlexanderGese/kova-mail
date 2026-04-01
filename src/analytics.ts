export interface AnalyticsSnapshot {
  period: string;
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  unsubscribed: number;
  openRate: number;
  clickRate: number;
  bounceRate: number;
  unsubscribeRate: number;
}

export interface CampaignStats {
  campaignId: string;
  name: string;
  sent: number;
  opened: number;
  clicked: number;
  bounced: number;
  openRate: number;
  clickRate: number;
}

export class Analytics {
  private events: { type: string; timestamp: Date; data: Record<string, any> }[] = [];

  // Record events
  recordSend(to: string, subject: string, campaignId?: string): void {
    this.events.push({ type: "send", timestamp: new Date(), data: { to, subject, campaignId } });
  }

  recordOpen(email: string, campaignId?: string): void {
    this.events.push({ type: "open", timestamp: new Date(), data: { email, campaignId } });
  }

  recordClick(email: string, url: string, campaignId?: string): void {
    this.events.push({ type: "click", timestamp: new Date(), data: { email, url, campaignId } });
  }

  recordBounce(email: string, type: string): void {
    this.events.push({ type: "bounce", timestamp: new Date(), data: { email, bounceType: type } });
  }

  recordUnsubscribe(email: string): void {
    this.events.push({ type: "unsubscribe", timestamp: new Date(), data: { email } });
  }

  // Get overview stats
  getOverview(fromDate?: Date, toDate?: Date): AnalyticsSnapshot {
    const filtered = this.filterByDate(fromDate, toDate);
    const sent = filtered.filter((e) => e.type === "send").length;
    const opened = filtered.filter((e) => e.type === "open").length;
    const clicked = filtered.filter((e) => e.type === "click").length;
    const bounced = filtered.filter((e) => e.type === "bounce").length;
    const unsubscribed = filtered.filter((e) => e.type === "unsubscribe").length;
    const delivered = sent - bounced;

    return {
      period: fromDate && toDate ? `${fromDate.toISOString().split("T")[0]} to ${toDate.toISOString().split("T")[0]}` : "all time",
      sent,
      delivered,
      opened,
      clicked,
      bounced,
      unsubscribed,
      openRate: sent > 0 ? opened / sent : 0,
      clickRate: sent > 0 ? clicked / sent : 0,
      bounceRate: sent > 0 ? bounced / sent : 0,
      unsubscribeRate: sent > 0 ? unsubscribed / sent : 0,
    };
  }

  // Get daily breakdown
  getDaily(days = 30): AnalyticsSnapshot[] {
    const result: AnalyticsSnapshot[] = [];
    const now = new Date();

    for (let i = days - 1; i >= 0; i--) {
      const start = new Date(now);
      start.setDate(start.getDate() - i);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setHours(23, 59, 59, 999);

      result.push(this.getOverview(start, end));
    }

    return result;
  }

  // Get campaign-specific stats
  getCampaignStats(campaignId: string): CampaignStats {
    const campaignEvents = this.events.filter((e) => e.data.campaignId === campaignId);
    const sent = campaignEvents.filter((e) => e.type === "send").length;
    const opened = campaignEvents.filter((e) => e.type === "open").length;
    const clicked = campaignEvents.filter((e) => e.type === "click").length;
    const bounced = campaignEvents.filter((e) => e.type === "bounce").length;

    return {
      campaignId,
      name: campaignId,
      sent,
      opened,
      clicked,
      bounced,
      openRate: sent > 0 ? opened / sent : 0,
      clickRate: sent > 0 ? clicked / sent : 0,
    };
  }

  // Get top performing emails by open rate
  getTopEmails(limit = 10): { subject: string; sent: number; opened: number; openRate: number }[] {
    const subjects = new Map<string, { sent: number; opened: number }>();

    for (const event of this.events) {
      if (event.type === "send") {
        const subj = event.data.subject || "unknown";
        const existing = subjects.get(subj) || { sent: 0, opened: 0 };
        existing.sent++;
        subjects.set(subj, existing);
      }
    }

    return Array.from(subjects.entries())
      .map(([subject, data]) => ({
        subject,
        ...data,
        openRate: data.sent > 0 ? data.opened / data.sent : 0,
      }))
      .sort((a, b) => b.openRate - a.openRate)
      .slice(0, limit);
  }

  // Export all events
  exportEvents(): { type: string; timestamp: string; data: Record<string, any> }[] {
    return this.events.map((e) => ({ ...e, timestamp: e.timestamp.toISOString() }));
  }

  // Clear events
  clear(): void {
    this.events = [];
  }

  get totalEvents(): number {
    return this.events.length;
  }

  private filterByDate(from?: Date, to?: Date) {
    return this.events.filter((e) => {
      if (from && e.timestamp < from) return false;
      if (to && e.timestamp > to) return false;
      return true;
    });
  }
}
