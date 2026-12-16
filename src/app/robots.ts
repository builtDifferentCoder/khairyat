import type { MetadataRoute } from "next";
import { privatePaths } from "@/lib/private-paths";
import { siteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: privatePaths.map(segment => "/" + segment + (["i","invite","alert","ack","unsubscribe"].includes(segment) ? "/" : "")) },
    sitemap: new URL("/sitemap.xml", siteUrl()).toString(),
  };
}
