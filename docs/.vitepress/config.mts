import { defineConfig } from "vitepress";

/*
 * The OpenAct docs site, published at https://docs.openact.app. The demo branch publishes it at https://docs.openact.ing.
 * The pages are the Markdown files in this folder, so they also read well on GitHub.
 */
export default defineConfig({
  title: "OpenAct",
  description: "An open source framework for agentic business apps on Cloudflare. Start with the Projects app, add apps from the directory, or build your own.",
  lang: "en-US",
  cleanUrls: true,
  lastUpdated: true,
  srcExclude: ["README.md"],
  ignoreDeadLinks: "localhostLinks",
  sitemap: { hostname: "https://docs.openact.ing" },
  head: [
    ["link", { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" }],
    ["link", { rel: "preconnect", href: "https://fonts.googleapis.com" }],
    ["link", { rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: "" }],
    ["link", { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=IBM+Plex+Mono:wght@400;500&family=Playfair+Display:ital,wght@0,700;0,800;0,900;1,700&display=swap" }],
    ["meta", { property: "og:site_name", content: "OpenAct docs" }]
  ],
  themeConfig: {
    logo: { light: "/logo.svg", dark: "/logo-dark.svg", alt: "OpenAct" },
    siteTitle: "OpenAct",
    nav: [
      { text: "Guide", link: "/getting-started", activeMatch: "^/(getting-started|companies|onboarding|invitations|workspaces|partners|apps|permissions|agent-access|decision-models|docs-app|advisory-app|esign-app|cms-app|workspent-app|library-app|components|design-system|plans|security|naming)" },
      { text: "App directory", link: "/directory" },
      { text: "Reference", link: "/reference/sdk", activeMatch: "^/reference/" },
      { text: "Colophon", link: "/colophon" }
    ],
    sidebar: [
      {
        text: "Guide",
        items: [
          { text: "Get started", link: "/getting-started" },
          { text: "Companies and access", link: "/companies" },
          { text: "Onboarding", link: "/onboarding" },
          { text: "Invitations", link: "/invitations" },
          { text: "Workspaces", link: "/workspaces" },
          { text: "Partner domains", link: "/partners" },
          { text: "Plans", link: "/plans" },
          { text: "Security and company isolation", link: "/security" }
        ]
      },
      {
        text: "Apps",
        items: [
          { text: "App directory", link: "/directory" },
          { text: "Docs (Director)", link: "/docs-app" },
          { text: "Advisory (Director)", link: "/advisory-app" },
          { text: "eSign (Director)", link: "/esign-app" },
          { text: "CMS", link: "/cms-app" },
          { text: "Library", link: "/library-app" },
          { text: "WorkSpent", link: "/workspent-app" },
          { text: "Build an app", link: "/apps" },
          { text: "Naming rules for data", link: "/naming" },
          { text: "Components", link: "/components" },
          { text: "Design system", link: "/design-system" },
          { text: "Permissions", link: "/permissions" },
          { text: "Agent access (MCP)", link: "/agent-access" },
          { text: "Decision models", link: "/decision-models" }
        ]
      },
      {
        text: "Reference",
        items: [
          { text: "SDK", link: "/reference/sdk" },
          { text: "AG-UI agent protocol", link: "/reference/ag-ui" }
        ]
      },
      {
        text: "Legal",
        items: [
          { text: "Licensing", link: "/licensing" },
          { text: "Code separation", link: "/code-separation" },
          { text: "Software Bill of Materials", link: "/sbom" },
          { text: "Terms of Service", link: "/legal/terms-of-service" },
          { text: "Terms of Use", link: "/legal/terms-of-use" },
          { text: "Trademark policy", link: "/legal/trademark-policy" },
          { text: "Contributor License Agreement", link: "/legal/cla" },
          { text: "Commercial license", link: "/legal/commercial-license" }
        ]
      },
      { text: "About", items: [{ text: "Contributions", link: "/contribute" }, { text: "Colophon", link: "/colophon" }] }
    ],
    socialLinks: [{ icon: "github", link: "https://github.com/marketgrowth/openact" }],
    editLink: { pattern: "https://github.com/marketgrowth/openact/edit/main/docs/:path", text: "Edit this page on GitHub" },
    search: { provider: "local" },
    outline: { level: [2, 3], label: "On this page" },
    footer: { message: "Open source under the MPL 2.0. Made by MarketGrowth.", copyright: "Copyright 2026 MarketGrowth" }
  }
});
