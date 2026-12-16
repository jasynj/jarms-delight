import type { MetadataRoute } from "next";
import { IS_TEST_SITE } from "@/lib/test-site";

/** Test site: ask every search engine to stay out. Live site: normal, staff pages excluded. */
export default function robots(): MetadataRoute.Robots {
  return IS_TEST_SITE
    ? { rules: { userAgent: "*", disallow: "/" } }
    : { rules: { userAgent: "*", allow: "/", disallow: ["/staff", "/track/", "/api/"] } };
}
