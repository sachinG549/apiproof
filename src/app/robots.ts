import type { MetadataRoute } from "next";
import { getConfig } from "@/lib/config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/projects", "/settings", "/admin", "/share", "/api"] },
    sitemap: `${getConfig().siteUrl}/sitemap.xml`,
  };
}
