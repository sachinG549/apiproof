import type { MetadataRoute } from "next";
import { getConfig } from "@/lib/config";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getConfig().siteUrl;
  return ["", "/pricing", "/docs", "/docs/tasks", "/docs/ci", "/docs/api", "/docs/failure-modes", "/contact", "/privacy", "/terms"].map((path) => ({
    url: `${base}${path}`,
    changeFrequency: "weekly",
  }));
}
