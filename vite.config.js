import { defineConfig } from "vite";

// Social previews need absolute URLs. Vercel provides the production domain at
// build time; set SITE_URL yourself if you host the game somewhere else.
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const siteUrl = process.env.SITE_URL ?? (vercelHost ? `https://${vercelHost}` : "");

export default defineConfig({
  plugins: [
    {
      name: "site-url",
      transformIndexHtml: (html) => html.replaceAll("__SITE_URL__", siteUrl),
    },
  ],
});
