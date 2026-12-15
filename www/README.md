# OpenAct website

The website at https://openact.ing. It sends people to the demo app at https://a.openact.ing.

This folder is its own project. You can build and deploy it from here. You do not need the rest of the repository to change a page.

## What is here

| Path | What it is |
| --- | --- |
| `src/pages/` | One file for each page. `index.astro` is `/`, `open-source.astro` is `/open-source`, `contribute.astro` is `/contribute`, `design.astro` is `/design`, `oss.astro` is the page at https://oss.openact.ing, `build.astro` is `/build`, `producer.astro` is `/producer`, `404.astro` is the page for an address that does not exist. |
| `src/content/blog/` | One Markdown file for each blog post. `src/content.config.ts` sets the front matter. `src/pages/blog/` builds the list at `/blog` and each post at `/blog/<file name>`. `src/blog.ts` picks the posts for a build. |
| `src/layouts/Site.astro` | The layout for marketing pages: head tags, fonts, the theme, header and footer. |
| `src/components/` | The header, the footer and the logo. `ui/` holds the shadcn/ui-style parts (Button, Badge, Heading, Faq, Window, ThemeSwitcher). `art/` holds the dithered WebGL canvases and line shapes. `home/` has one file for each home page section. `open-source/` has one file for each section of the open source page. `oss/` has one file for each section of the page at oss.openact.ing. `build/` holds the parts that `/build` and `/producer` share, such as `Ideas.astro` ("What you could build"). |
| `src/styles/` | `global.css` holds Tailwind CSS and the theme tokens, in shadcn/ui names (`background`, `foreground`, `muted`, `muted-foreground` and more), for the light and dark themes. `drawer.css` and `contribute.css` belong to one part each. |
| `src/scripts/` | Scripts that components share, such as `tabs.ts`. |
| `scripts/` | `make-art.py` makes the still dithered pictures in `public/images/art/`. `check-orphans.py` checks for orphan words. |
| `src/site.ts` | Links that many pages use, such as the demo and the docs. |
| `public/` | Files that are copied as they are: images, `_headers`, `robots.txt`, `sitemap.xml`, `theme.js`, `contribute.js`, `producer.js`, the Promptbook files. |
| `worker/` | The `openact-site` Worker. It sends www.openact.ing to openact.ing, answers the contribution routes (`/api/contribute`), sends the Producer form (`/api/producer`) and serves the built files. |
| `wrangler.jsonc` | The Worker settings. |

Astro builds the pages into `dist/`. The rules in `public/_headers` allow scripts from this site only, never inline scripts. So `astro.config.mjs` sets `assetsInlineLimit: 0`, and Astro writes every component script to `/_astro/` as a file.

`astro.config.mjs` also sets `compressHTML: false`. Compressed HTML drops the spaces between tags, so the page text reads "ideato" where the screen shows "idea to". Three build steps in `integrations/` work on the finished HTML:

- `no-orphans.mjs` keeps the last two words of a heading or paragraph together.
- `spaced-blocks.mjs` puts a line break between block tags that touch, such as `</li><li>`. Lists made with `.map()` have no space between items. Inside one item, put `{" "}` between two spans that hold separate words.
- `markdown-pages.mjs` writes `index.md`, `build.md`, `producer.md`, `contribute.md` and `llms.txt` for AI agents.

## The open source page at oss.openact.ing

`src/pages/oss.astro` is the open source landing page. The Worker serves it at https://oss.openact.ing, the way it serves the Promptbook at design.openact.ing. The route is in `wrangler.jsonc`, and `worker/index.ts` maps `/` on that host to `/oss`. The address `openact.ing/oss` sends people to the new host.

- The oss host serves the whole site, so the header, footer and drawers work there. Header and footer links to other openact.ing pages use full addresses, because the page passes `host` to `layouts/Site.astro`.
- The header (Build menu) and the footer (Developers) link to the page in a new tab, under Design system. The address is `OSS_URL` in `src/site.ts`.
- The facts on the page come from `README.md`, `LICENSING.md`, `CONTRIBUTING.md` and `AGENTS.md`. Change the page when they change.
- The Markdown copy is `/oss.md`. `llms.txt` lists it.
- The sitemap lists openact.ing pages only. Add oss.openact.ing to Search Console as its own property.

## The header and the AI view

- **Menu.** `Header.astro` holds the menu data. Product and Build open one shared panel that changes size and slides to the menu you point at. On small screens the menu is a sheet with one section for each menu.
- **Human and AI view.** The switch next to the theme switcher shows the page as Markdown. `src/scripts/markdown.mjs` makes the Markdown from `<main>`, in the browser and at build time. Give an element `data-md="skip"` to leave it out. `public/theme.js` applies the saved view before the page paints.
- **Logo strip.** `components/build/LogoMarquee.astro` on `/build`. The logos use `currentColor`, so they follow the theme. A logo from a file goes in `public/images/logos/` as a one-color SVG.

## The look and the themes

The design follows the Buio theme by Lexington Themes: a near black page with white ink, hairlines between sections, two-tone headings and dithered art. The light theme turns it around: white paper and near black ink.

- **Tokens.** Use Tailwind classes with the tokens in `src/styles/global.css`, such as `bg-background`, `text-muted-foreground` and `border-muted`. Never use fixed colors such as `text-white`. Each token has a light and a dark value.
- **Theme switcher.** `public/theme.js` loads first in `<head>`. It puts `.light` or `.dark` on `<html>` before the page paints, and keeps the choice (Light, Dark or System) in localStorage. Buttons with `data-theme-toggle` or `data-theme-set` need no other script. Without JavaScript, the page follows the system setting.
- **Pictures for one theme.** Give an image the class `only-light` or `only-dark`. The product screenshots in the tour use this.
- **Dithered art.** The canvases in `src/components/art/` and the pictures in `public/images/art/` draw light dots. The `dither` class turns them dark on the light theme.
- **Headings.** Use `ui/Heading.astro`. The first line is in the foreground color. Pass the second line as `muted`.
- **Fonts.** IBM Plex Sans and IBM Plex Mono, the OpenAct website fonts. Buio uses Switzer and Geist Mono.

## Work on the site

```sh
cd www
npm install
npm run dev       # Astro preview at http://localhost:4321
npm run preview   # Build, then run the real Worker at http://localhost:8787
npm run lint:css  # Check the stylesheets
```

`npm run dev` shows the pages only. Use `npm run preview` to test the Contribute payment routes.

## Stylesheet rules

`npm run lint:css` checks `src/styles/*.css` and the `<style>` blocks in components. It reports warnings, never errors, so it does not stop a build.

The rules come from [Lumos for Astro](https://github.com/lumosframework/lumos-for-astro) (MIT). We took the rules, not the framework: this site stays on Tailwind CSS v4. `stylelint.lumos.mjs` is a byte-identical copy of the upstream plugin, so you can replace it from a newer Lumos release and keep going. Every change this site needs is in `stylelint.config.mjs`, which says why each rule is on or off. Our own breakpoint rule is `stylelint.openact.mjs`.

What it catches:

| Rule | What it wants |
| --- | --- |
| `lumos/rem-instead-of-px` | rem for lengths. 0px and 1px pass, so a 1px border is fine. |
| `lumos/font-from-variable` | A font family or weight comes from a variable, such as `var(--font-sans)`. |
| `lumos/no-hex-outside-swatches` | A hex color belongs in a variable in `:root`. The palette is oklch. |
| `function-disallowed-list` | No `rgb`, `rgba`, `hsl`, `hsla` or `hwb`. oklch is allowed on purpose. |
| `openact/breakpoints` | A `@media` width is one of Tailwind's screens. |

Stylelint reads CSS, so it does not see Tailwind utility classes in markup. The generated `src/pages/design.astro` is skipped.

## Add a page

1. Make `src/pages/<name>.astro`. The page is at `https://openact.ing/<name>`.
2. Wrap it in the layout:

   ```astro
   ---
   import Site from "../layouts/Site.astro";
   import Wrapper from "../components/ui/Wrapper.astro";
   ---
   <Site title="..." description="..." path="/<name>">
     <Wrapper class="pt-32 pb-24">...</Wrapper>
   </Site>
   ```

3. Style the page with Tailwind classes and the tokens in `src/styles/global.css`. Reuse the parts in `src/components/ui/` first.
4. Add the address to `public/sitemap.xml`.
5. A script goes in a component `<script>` tag, which Astro writes to a file. Never use `is:inline` with code inside it: the page rules block inline scripts. A page that calls an API or posts a form needs its own rule in `public/_headers`, like the ones for `/contribute` and `/producer`.

The Promptbook page (`design.astro`) has its own look and does not use the layout. `npm run design -- build` (from the repository root) writes the parts between its `promptbook` markers. Do not edit those parts by hand.

## The Producer form

"Book a scoping call" on `/producer` opens a side drawer with a form (`src/components/build/ScopingDrawer.astro`). The form posts to `/api/producer` (`worker/producer.ts`). The Worker emails the request through [Resend](https://resend.com). Reply-To is the visitor, so you answer them with a plain reply.

Set these on the `openact-site` Worker. Until all three are set, the form says that it is not set up yet.

| Setting | What it does |
| --- | --- |
| `RESEND_API_KEY` | Secret. A Resend API key that can send email. |
| `PRODUCER_TO` | Where requests go. Separate more than one address with commas. |
| `PRODUCER_FROM` | The sender, such as `OpenAct <hello@openact.ing>`. Verify its domain in Resend first. |

```sh
npx wrangler secret put RESEND_API_KEY --config www/wrangler.jsonc
npx wrangler secret put PRODUCER_TO --config www/wrangler.jsonc
npx wrangler secret put PRODUCER_FROM --config www/wrangler.jsonc
```

The form has a honeypot box and a limit of 5 posts per hour from one IP address. Without JavaScript, the drawer still opens and the form still posts.

## The home page hero A/B test

The home page hero has two versions. The Worker (`worker/ab.ts`) serves one to each visitor, 50 / 50, and keeps it in the `oa_hero` cookie for 30 days. The cookie holds only `a` or `b`.

| Version | Headline |
| --- | --- |
| A | The open source kit to build your vertical SaaS. |
| B | The open source kit to build your vertical SaaS. |

- Both versions come from `src/components/home/Hero.astro`. They share one headline and one first paragraph now, so only the second paragraph differs. Version A is `/`. Version B is built at `/v/hero-b`, and the Worker sends anyone who opens that address to `/`.
- Add `?hero=a` or `?hero=b` to `/` to see one version and keep it.
- Search engines and AI crawlers always get version A, with no cookie.
- Each event carries the version: `home_view`, `demo_click` and `deploy_click` (`src/scripts/track.ts`, `worker/event.ts`). Compare click rates for each version in Workers Logs, or in Analytics Engine when the `EVENTS` binding exists. The version is the fourth blob.
- To end the test, set the winner in `src/pages/index.astro` and `Hero.astro`. Then delete `worker/ab.ts`, `src/pages/v/hero-b.astro` and the two lines in `worker/index.ts`.

## The Contact drawer

"Contact" in the header opens a side drawer on every page (`src/components/ContactDrawer.astro`, script `public/contact.js`). The form posts to `/api/contact` (`worker/contact.ts`). The Worker emails the message through [Resend](https://resend.com). Reply-To is the visitor.

The form uses `RESEND_API_KEY`. It sends to `CONTACT_TO` and from `CONTACT_FROM`. When those are not set, it uses `PRODUCER_TO` and `PRODUCER_FROM`, so one setup serves both forms.

```sh
npx wrangler secret put CONTACT_TO --config www/wrangler.jsonc
npx wrangler secret put CONTACT_FROM --config www/wrangler.jsonc
```

The form has a honeypot box and a limit of 5 posts per hour from one IP address. Without JavaScript, the drawer still opens and the form still posts.

## Deploy

Workers Builds deploys this folder to the `openact-site` Worker when the `main` branch changes:

| Setting | Value |
| --- | --- |
| Root directory | `/www` |
| Build command | `npm run build` |
| Deploy command | `test "$WORKERS_CI_BRANCH" = main && npx wrangler deploy` |
| Build watch paths | include `www/*` and `src/shared/contribute.ts` |

To deploy by hand from your computer:

```sh
cd www
npm install
npx wrangler login
npm run deploy
```

The Worker also uses `src/shared/contribute.ts` from the repository root. Contribution settings are secrets on the `openact-site` Worker. Read `docs/contribute.md`.

## The journal at journal.openact.ing

The journal is the blog. A post is a Markdown file in `src/content/blog/`. `src/content.config.ts` sets the front matter. `src/pages/blog/` builds the list and each post at `/blog/<file name>`. `src/blog.ts` picks the posts for a build.

- The Worker shows the list at https://journal.openact.ing. The route is in `wrangler.jsonc`, and `worker/index.ts` maps `/` on that host to `/blog`. Posts stay at `/blog/<file name>` on that host. On openact.ing, `/blog` sends people to the journal host.
- Journal pages pass `host` to `layouts/Site.astro`, so the header and footer link to openact.ing pages with full addresses. They have no Markdown copy.
- A post with `draft: true` stays out of the live build. A build with `SHOW_DRAFTS=1` (`SHOW_DRAFTS=1 npm run build`) shows drafts, marks the pages `noindex` and labels them "Draft". Use it to preview. To publish, remove `draft: true`.
- Only `/blog/*` allows the Facebook video frame (`public/_headers`).
- The journal is not in `public/sitemap.xml` yet.

### Ask on the journal

Every journal page has an Ask button in the header. It opens a chat panel (`src/components/blog/AskPanel.astro`, `src/scripts/ask.ts`). A question goes to `POST /api/ask` (`worker/ask.ts`).

- The build writes `/ask-index.json` (`src/pages/ask-index.json.ts`): every section of every published post as plain text.
- The Worker ranks the sections for the question (`worker/ask-search.ts`) and sends the best three, with the question and the last six chat turns, to Workers AI. It answers with the text and links to the sections it used.
- The AI binding is `ai` in `wrangler.jsonc`. The model is one line in `worker/ask.ts`. Workers AI bills by use on the account that owns `openact-site`.
- The limit is 30 questions an hour for each IP address, counted in each data center's cache. It slows abuse. It is not strict. Add an AI Gateway spend limit for a hard cap.
- The Worker never stores or logs a question. Suggested questions for a post are the `questions` list in its front matter.

## Writing rules

ASD-STE100 style: short sentences, active voice, one idea per sentence. American spelling. No em dashes.

No orphan words: a heading or a paragraph never ends with a single word alone on its last line. `src/styles/global.css` sets `text-wrap: balance` on headings and `text-wrap: pretty` on text. `integrations/no-orphans.mjs` also binds the last two words of each heading, paragraph and list item with a no-break space when the site builds. Do not turn these off. If a heading still leaves one word alone at some width, shorten it or set a narrower `max-width` on it. Run `npm run build`, then `python3 scripts/check-orphans.py`. It opens every page at ten widths and fails when a block of text ends with one word alone.
