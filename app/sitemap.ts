import type { MetadataRoute } from "next";

const baseUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://mikaai.in";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/features",
    "/features/ai-teacher",
    "/features/adaptive-learning",
    "/features/progress",
    "/features/quizzes",
    "/boards",
    "/boards/cbse",
    "/try-mika",
    "/pricing",
    "/about",
    "/contact",
    "/help",
    "/privacy",
    "/terms",
    "/refund-policy",
    "/login",
  ];

  const now = new Date();

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "" || route === "/boards" ? "weekly" : "monthly",
    priority: route === "" ? 1 : route === "/try-mika" || route === "/boards" ? 0.9 : 0.7,
  }));
}
