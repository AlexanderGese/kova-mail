export interface SpamCheckResult {
  score: number; // 0-100, lower is better (0 = no spam signals)
  issues: { rule: string; points: number; description: string }[];
  verdict: "clean" | "suspicious" | "likely_spam";
}

export class SpamChecker {
  check(subject: string, html: string, text?: string): SpamCheckResult {
    const issues: { rule: string; points: number; description: string }[] = [];
    const body = text || html || "";
    const bodyLower = body.toLowerCase();
    const subjectLower = subject.toLowerCase();

    // Subject line checks
    if (subject === subject.toUpperCase() && subject.length > 3) {
      issues.push({ rule: "ALL_CAPS_SUBJECT", points: 15, description: "Subject is all caps" });
    }
    if (/!{2,}/.test(subject)) {
      issues.push({ rule: "EXCESSIVE_EXCLAMATION", points: 10, description: "Multiple exclamation marks in subject" });
    }
    if (/\$\d/.test(subject)) {
      issues.push({ rule: "MONEY_IN_SUBJECT", points: 8, description: "Dollar amounts in subject" });
    }
    if (subjectLower.includes("free") && (subjectLower.includes("click") || subjectLower.includes("act now"))) {
      issues.push({ rule: "FREE_CLICK_COMBO", points: 15, description: "'Free' + urgency words in subject" });
    }
    if (/re:|fw:/i.test(subject) && !subject.includes("Re:")) {
      issues.push({ rule: "FAKE_REPLY", points: 20, description: "Fake reply/forward prefix" });
    }

    // Body content checks
    const spamPhrases = [
      { phrase: "act now", points: 8 },
      { phrase: "limited time", points: 5 },
      { phrase: "click here", points: 8 },
      { phrase: "buy now", points: 10 },
      { phrase: "order now", points: 8 },
      { phrase: "don't delete", points: 12 },
      { phrase: "this is not spam", points: 20 },
      { phrase: "100% free", points: 12 },
      { phrase: "no obligation", points: 5 },
      { phrase: "risk free", points: 8 },
      { phrase: "winner", points: 10 },
      { phrase: "congratulations", points: 8 },
      { phrase: "you've been selected", points: 15 },
      { phrase: "dear friend", points: 10 },
      { phrase: "nigerian", points: 15 },
      { phrase: "wire transfer", points: 15 },
      { phrase: "viagra", points: 25 },
      { phrase: "casino", points: 15 },
      { phrase: "unsubscribe", points: -5 }, // having unsubscribe is good
    ];

    for (const { phrase, points } of spamPhrases) {
      if (bodyLower.includes(phrase)) {
        if (points > 0) {
          issues.push({ rule: `SPAM_PHRASE_${phrase.toUpperCase().replace(/\s/g, "_")}`, points, description: `Contains "${phrase}"` });
        } else {
          issues.push({ rule: "HAS_UNSUBSCRIBE", points, description: "Has unsubscribe link (good)" });
        }
      }
    }

    // HTML checks
    if (html) {
      const imgCount = (html.match(/<img/gi) || []).length;
      const textLength = (text || html.replace(/<[^>]*>/g, "")).length;

      if (imgCount > 0 && textLength < 100) {
        issues.push({ rule: "IMAGE_HEAVY", points: 15, description: "Heavy on images, light on text" });
      }
      if (html.includes("display:none") || html.includes("display: none")) {
        issues.push({ rule: "HIDDEN_TEXT", points: 20, description: "Contains hidden text" });
      }
      if ((html.match(/color:\s*#fff|color:\s*white|color:\s*#ffffff/gi) || []).length > 2) {
        issues.push({ rule: "WHITE_TEXT", points: 15, description: "Possible white text on white background" });
      }
      if (html.includes("font-size:0") || html.includes("font-size: 0")) {
        issues.push({ rule: "ZERO_FONT", points: 20, description: "Zero-size font detected" });
      }

      // Link checks
      const links = html.match(/href="[^"]*"/gi) || [];
      if (links.length > 20) {
        issues.push({ rule: "TOO_MANY_LINKS", points: 10, description: `${links.length} links — too many` });
      }

      const shortenedLinks = links.filter((l) => /bit\.ly|tinyurl|t\.co|goo\.gl|ow\.ly/i.test(l));
      if (shortenedLinks.length > 0) {
        issues.push({ rule: "SHORTENED_URLS", points: 10, description: "Contains shortened URLs" });
      }
    }

    // No unsubscribe link
    if (!bodyLower.includes("unsubscribe")) {
      issues.push({ rule: "NO_UNSUBSCRIBE", points: 10, description: "No unsubscribe option (CAN-SPAM violation)" });
    }

    // Calculate score
    const totalPoints = issues.reduce((sum, i) => sum + i.points, 0);
    const score = Math.max(0, Math.min(100, totalPoints));

    let verdict: "clean" | "suspicious" | "likely_spam" = "clean";
    if (score >= 50) verdict = "likely_spam";
    else if (score >= 20) verdict = "suspicious";

    return { score, issues: issues.filter((i) => i.points > 0), verdict };
  }
}
