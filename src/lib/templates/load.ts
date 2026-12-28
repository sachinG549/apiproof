import { readFileSync } from "fs";
import path from "path";
import { TEMPLATES, type SpecTemplate } from "@/lib/templates/sources";

export function loadTemplate(slug: string): { template: SpecTemplate; specText: string } | null {
  const template = TEMPLATES.find((item) => item.slug === slug);
  if (!template) return null;
  const specText = readFileSync(path.join(process.cwd(), "src/data/templates", `${template.slug}.json`), "utf8");
  return { template, specText };
}

export function listTemplates(): Pick<SpecTemplate, "slug" | "name" | "description" | "tasks">[] {
  return TEMPLATES.map(({ slug, name, description, tasks }) => ({ slug, name, description, tasks }));
}
