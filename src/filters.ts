import { Email, FilterRule } from "./types";

export class EmailFilter {
  apply(emails: Email[], rules: FilterRule[]): Email[] {
    return emails.filter((email) => this.matchesAll(email, rules));
  }

  matchesAll(email: Email, rules: FilterRule[]): boolean {
    return rules.every((rule) => this.matches(email, rule));
  }

  matchesAny(email: Email, rules: FilterRule[]): boolean {
    return rules.some((rule) => this.matches(email, rule));
  }

  private matches(email: Email, rule: FilterRule): boolean {
    let fieldValue = "";

    switch (rule.field) {
      case "from":
        fieldValue = email.from;
        break;
      case "to":
        fieldValue = Array.isArray(email.to) ? email.to.join(", ") : email.to;
        break;
      case "subject":
        fieldValue = email.subject;
        break;
      case "body":
        fieldValue = email.text || email.html || "";
        break;
      case "date":
        fieldValue = email.date?.toISOString() || "";
        break;
      case "labels":
        fieldValue = email.labels?.join(", ") || "";
        break;
    }

    switch (rule.operator) {
      case "contains":
        return fieldValue.toLowerCase().includes(rule.value.toLowerCase());
      case "equals":
        return fieldValue.toLowerCase() === rule.value.toLowerCase();
      case "startsWith":
        return fieldValue.toLowerCase().startsWith(rule.value.toLowerCase());
      case "endsWith":
        return fieldValue.toLowerCase().endsWith(rule.value.toLowerCase());
      case "regex":
        return new RegExp(rule.value, "i").test(fieldValue);
      case "before":
        return new Date(fieldValue) < new Date(rule.value);
      case "after":
        return new Date(fieldValue) > new Date(rule.value);
      default:
        return false;
    }
  }
}
