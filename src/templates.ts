import { Email, Template, TemplateVars } from "./types";

export class TemplateEngine {
  private templates: Map<string, Template> = new Map();

  register(name: string, template: Omit<Template, "name">): void {
    this.templates.set(name, { name, ...template });
  }

  apply(email: Email, templateName: string, vars: TemplateVars): Email {
    const template = this.templates.get(templateName);
    if (!template) throw new Error(`Template "${templateName}" not found`);

    const result = { ...email };
    result.subject = this.interpolate(template.subject, vars);
    result.html = this.interpolate(template.html, vars);
    if (template.text) result.text = this.interpolate(template.text, vars);

    return result;
  }

  private interpolate(str: string, vars: TemplateVars): string {
    return str.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      return vars[key]?.toString() || `{{${key}}}`;
    });
  }

  list(): Template[] {
    return Array.from(this.templates.values());
  }

  get(name: string): Template | undefined {
    return this.templates.get(name);
  }

  remove(name: string): boolean {
    return this.templates.delete(name);
  }
}
