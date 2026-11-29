import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.BETTER_AUTH_URL || "http://localhost:3000";
  const paths = ["", "/services", "/api-docs", "/terms", "/privacy", "/cookies", "/refunds", "/acceptable-use", "/sign-in", "/sign-up"];
  return paths.map((path) => ({
    url: `${base}${path || "/"}`,
    changeFrequency: path === "" || path === "/services" ? "daily" : "monthly",
    priority: path === "" ? 1 : 0.6,
  }));
}
