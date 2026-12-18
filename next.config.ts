import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // proxy.ts decides about trailing slashes: a school's home page is /s/<code>/.
  skipTrailingSlashRedirect: true,
  // A school's logo is sent with the "New school" form (FAMITENLY panel, step 10).
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  async rewrites() {
    // The other pages link back to the home page by its original file name.
    return [
      { source: "/portal_202627.html", destination: "/" },
      // The web version of the phone app (scripts/build-app-web.mjs): every
      // address under /app that is not one of its files opens the app itself.
      { source: "/app", destination: "/app/index.html" },
      { source: "/app/:path*", destination: "/app/index.html" },
    ];
  },
  async headers() {
    // Same rule as the original site's .htaccess: keep every page and file
    // (including PDFs and images) out of search results.
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
      },
    ];
  },
};

export default nextConfig;
