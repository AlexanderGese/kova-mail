export interface CalendarEvent {
  title: string;
  description?: string;
  location?: string;
  start: Date;
  end: Date;
  organizer: { name: string; email: string };
  attendees?: { name?: string; email: string }[];
  url?: string;
  reminder?: number; // minutes before
}

export class CalendarInvite {
  // Generate .ics file content
  generate(event: CalendarEvent): string {
    const uid = `${Date.now()}-${Math.random().toString(36).slice(2)}@kova-mail`;
    const now = this.formatDate(new Date());

    let ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//KOVA//kova-mail//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:REQUEST",
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTAMP:${now}`,
      `DTSTART:${this.formatDate(event.start)}`,
      `DTEND:${this.formatDate(event.end)}`,
      `SUMMARY:${this.escapeIcs(event.title)}`,
      `ORGANIZER;CN=${this.escapeIcs(event.organizer.name)}:mailto:${event.organizer.email}`,
    ];

    if (event.description) {
      ics.push(`DESCRIPTION:${this.escapeIcs(event.description)}`);
    }
    if (event.location) {
      ics.push(`LOCATION:${this.escapeIcs(event.location)}`);
    }
    if (event.url) {
      ics.push(`URL:${event.url}`);
    }

    if (event.attendees) {
      for (const a of event.attendees) {
        const cn = a.name ? `;CN=${this.escapeIcs(a.name)}` : "";
        ics.push(`ATTENDEE;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION${cn}:mailto:${a.email}`);
      }
    }

    if (event.reminder) {
      ics.push("BEGIN:VALARM");
      ics.push("ACTION:DISPLAY");
      ics.push(`DESCRIPTION:${this.escapeIcs(event.title)}`);
      ics.push(`TRIGGER:-PT${event.reminder}M`);
      ics.push("END:VALARM");
    }

    ics.push("END:VEVENT");
    ics.push("END:VCALENDAR");

    return ics.join("\r\n");
  }

  // Generate as a Buffer attachment
  toAttachment(event: CalendarEvent): { filename: string; content: Buffer; contentType: string } {
    return {
      filename: "invite.ics",
      content: Buffer.from(this.generate(event)),
      contentType: "text/calendar; method=REQUEST",
    };
  }

  private formatDate(date: Date): string {
    return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  }

  private escapeIcs(text: string): string {
    return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  }
}
