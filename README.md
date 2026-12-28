# OpenAct

**All The World's A Stage**

OpenAct is an open source platform on Cloudflare. It runs your marketing website and a paid premium app for your members. You can also build your own agentic business apps on it. The core, the UI and the Projects app are free and open source. Paid apps, Docs, Advisory and eSign, come with OpenAct Director and install from the app directory. Add more apps from the app directory, or build your own.

- **A suite of apps.** Projects is ready now, with Kanban, Gantt and calendar views, an AI agent and search. Docs is a company library of paper-size documents, Advisory is a marketplace of approved advisors, and eSign sends PDFs for signature. All three are in the OpenAct Director plan. Official apps for time tracking, contacts, events, support and more are under review in the [app directory](https://docs.openact.app/directory).
- **A framework for your own apps.** Sign-in, companies, roles, permissions, live updates, email, files and the app shell are ready. Your app adds only its own features.
- **Agents that know their limits.** The Projects agent acts for a person and never does more than their role allows. Risky changes wait for approval.
- **Cloudflare from end to end.** Workers, D1, R2, Durable Objects, Vectorize and Workers AI, on your own account.

MarketGrowth makes OpenAct. All the code in this repository is under the Mozilla Public License 2.0. Docs, Advisory and eSign are paid apps under the OpenAct Director License. They are not in this repository. A Director or Producer plan includes them. Read about [plans](https://docs.openact.ing/plans).

Read the documentation at [docs.openact.app](https://docs.openact.app).

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/marketgrowth/openact)

![All The World's A Stage: the OpenAct docs home page, with a theater stage behind the headline](docs/images/hero.jpg)

![The OpenAct board with the app rail and the Projects panel](docs/images/board.png)

## Features

- **Companies (multi-tenant).** One install holds many companies. Switch between them with the company mark at the top of the app rail. Each company has its own projects, people, logo, email domain and AI defaults. Anyone signed in can create a company.
- **Secret projects and access requests.** Company members see every company project. Owners can make a project secret, so only invited people see it. Anyone who opens a link to a project they cannot see can ask for access, and the owners approve or decline.
- **An app rail and a side panel.** The rail on the left shows your company, one icon for each app, settings and your menu. The panel beside it shows the active app. For projects, that is Pinned, Projects and Recent tasks. Collapse the panel to the rail with Ctrl+B or Cmd+B, or open both as a sheet on a phone.
- **Apps and permissions per company.** Company owners and admins turn apps on or off. They choose what each role can do in each app, such as who can create projects. Apps declare their permissions, and the core checks them on every request.
- **Many projects.** Each project has its own board, timeline, people and files.
- **Unlimited people.** There are no seat limits. Invite anyone by email.
- **Kanban board with your own columns.** Add, rename, reorder and delete columns per project. Each column says what it means (not started, in progress, in review or done), so progress and late checks keep working. Drag cards between columns.
- **Gantt timeline.** Drag a bar to move a task. Drag an edge to change its length. Tasks group by phase, with a summary bar for each phase. The header shows days or ISO weeks, and a line marks today.
- **Calendar.** A month view. Each task shows as a card on its start date and as a deadline pill on its end date. Click either to open the task in the side panel. Drag a card to move the task, or drag a pill to change the deadline. Phones get an agenda list.
- **Roles.** In a project, owners manage people and settings, editors change tasks, and viewers only look. In a company, owners and admins manage the company, members see company projects, viewers look and save copies to their own company, and guests see only the projects they are invited to.
- **Sign-in without passwords.** People type their email and get a 6-digit code. [Resend](https://resend.com) sends the email.
- **File attachments.** Attach files up to 25 MB to a task. Files go to R2.
- **Docs (OpenAct Director).** A company library of rich text docs on pages the size of Letter, A4 or Legal paper. Sort docs into folders up to 5 levels deep, give each a category, and add tags. Share a doc with a link that needs no account, or print it to PDF. The pages on screen match the printed pages. Live editing with cursors for each person, and offline changes that sync later. Comment threads on text or on the whole doc, with replies, resolve and @mentions by email. AI writing help improves, shortens, translates or continues selected text, when a company turns it on. Docs needs a Director or Producer plan. A super admin can turn Docs off for the whole site. Read [docs/docs-app.md](docs/docs-app.md).
- **Advisory (OpenAct Director).** A company marketplace of approved advisors. Members book a consult or pay for an offer in advance. Members can also apply to sell their own services. Offers are one-time or monthly retainers. Clients pay through Stripe Connect, and the company keeps a fee that it sets for each advisor. A paid engagement opens a secret project for the advisor and the client. Each company sets its own label, such as Consultant or Coach. Read [docs/advisory-app.md](docs/advisory-app.md).
- **eSign (OpenAct Director).** Send PDFs for signature. Make a template with signer roles and fields, or start from a PDF in Docs. Each signer gets a link by email and needs no account. When everyone signs, eSign makes the signed PDF with a signing certificate and an audit log, and saves a copy to Docs. Read [docs/esign-app.md](docs/esign-app.md).
- **AI agent with role-based access.** Tell the agent what to do in plain words: "Move the late tasks to next week" or "Rename Review to QA". The agent acts for you and never has more power than your role. Owners choose how much each role may hand to the agent. Deletes, people changes and large batches wait for your approval, and every agent action is logged. Read [docs/reference/ag-ui.md](docs/reference/ag-ui.md).
- **Search by words and by meaning.** Press Ctrl+K or Cmd+K to search every project you can see in the company. Search finds "Book the gala hall" when you type "venue". It uses [Vectorize](https://developers.cloudflare.com/vectorize/) and Workers AI embeddings, and falls back to words only when Vectorize is not set up. The task panel shows related tasks, and the agent can search big projects.
- **Clickable links.** Web addresses in a project description or in task notes show as links that open in a new tab. OpenAct never fetches them. Only `http` and `https` links work.
- **Note search, when owners allow it.** Owners can let the agent search task notes, for example for a contact or a location. The agent gets only a short part of each matching note, with email addresses and phone numbers hidden. The filter box on the board also searches notes.
- **The agent stays on topic.** A quick check reads each new request first. A decision model, [Jev](https://typesafe.ai/) or [Clef](https://developers.cloudflare.com/workers-ai/models/clef/), answers typed questions about the request, and code makes the decision. Clef runs on Workers AI, so this works with no key at all. A request for another project gets a link that opens it there. New work gets an offer to start a project for it. Anything else gets a short decline and does not use the main AI model.
- **AI tools.** Draft tasks from a goal, or write a status summary. All AI requests go through [Cloudflare AI Gateway](https://developers.cloudflare.com/ai-gateway/). Workers AI is the default, so you need no extra API key. Anthropic and OpenAI are optional. A company owner can also choose Claude with the company's own Anthropic API key, in Company settings.
- **Agent access over MCP.** Turn on `AGENT_ACCESS`, and AI agents such as Claude can connect with OAuth 2.1 and use the tools of your apps at `/mcp`. An agent acts as one person in one company, never does more than their role allows, and needs the person's consent to change data. Read [docs/agent-access.md](docs/agent-access.md).
- **Built on AG-UI.** The agent speaks [AG-UI](https://docs.ag-ui.com). Approvals use AG-UI interrupts, so any AG-UI client can connect.
- **Themes.** Light, dark, or follow the system setting.
- **Apps.** OpenAct is a core plus apps. The core gives every app sign-in, people, companies, roles, live updates and the web shell. Project management is the first app. Add more from GitHub with one command: `npm run openact -- add github:owner/repo`. See [docs/apps.md](docs/apps.md).
- **Built with shadcn/ui.** The web app uses [shadcn/ui](https://ui.shadcn.com) components, [Tailwind CSS](https://tailwindcss.com) and [Lucide](https://lucide.dev) icons, with the layout of shadcn's dashboard-01 block. Most React developers and coding agents already know these parts.
- **Live updates.** When someone changes a project, every open page updates at once, including changes made by the AI agent. The header shows who else is viewing. Each project has a Durable Object that holds its WebSockets, and idle connections hibernate, so they cost almost nothing. If live updates are not available, pages check for changes every 5 seconds.
- **Contributions.** The public page at [openact.ing/contribute](https://openact.ing/contribute) lets people help build OpenAct, by card through Stripe Checkout or in USDC through [x402](https://www.x402.org). AI agents can pay the same x402 endpoint. The heart icon at the bottom of the app rail opens the page in a new tab. See [docs/contribute.md](docs/contribute.md).
- **Submit issues.** A super admin can add a Submit issues link in Site settings > Branding. A bug icon on the app rail, above the heart, opens it in a new tab.

## Screenshots

The screenshots use example data: a sample team and projects, seen by Lyra, a company owner.

| | |
| --- | --- |
| ![Projects home page that greets Lyra, with Pinned, Projects and Recent in the panel](docs/images/projects.png) | ![Company menu open from the app rail](docs/images/switcher.png) |
| **Projects.** The company's projects, with Pinned, Projects and Recent tasks in the panel. | **Company menu.** Every app's panel names the current company. Select it, or the mark on the app rail, to change company. |
| ![Apps page with the apps in this company and apps from the directory](docs/images/apps-page.png) | ![Apps page in dark theme](docs/images/apps-page-dark.png) |
| **Apps.** The App directory icon, below the divider on the app rail, opens the apps in this company and apps from the directory. Only super admins see it. Company owners turn apps on or off in Company settings. | **Directory.** Official apps that are not ready say "Under review". Apps you can add show their install command. |
| ![Gantt timeline with phases and today line](docs/images/timeline.png) | ![Month calendar with start cards and deadline pills](docs/images/calendar.png) |
| **Timeline.** Drag bars to move tasks. Phases have summary bars. | **Calendar.** Cards show starts. Pills show deadlines. |
| ![Task drawer with dates, assignee and files](docs/images/task.png) | ![Panel collapsed to the app rail](docs/images/collapsed.png) |
| **Task panel.** Edit details and attach files. | **Collapsed panel.** Only the app rail, for more room. |
| ![People tab with an access request](docs/images/people.png) | ![Request access page](docs/images/request-access.png) |
| **People.** Invite by email, and approve access requests. | **Request access.** The page never shows the project's name. |
| ![Company settings with name, logo and email domain](docs/images/company.png) | ![Permissions tab with a box for each role](docs/images/permissions.png) |
| **Company settings.** Name, logo, auto-join domain, people, apps and AI defaults. | **Permissions.** Choose what each role can do in each app. |
| ![Board in dark theme](docs/images/board-dark.png) | ![Sign in with an email code](docs/images/signin.png) |
| **Dark theme.** Or follow the system setting. | **Sign-in.** An email code. No password. |

<p align="center"><img src="docs/images/phone-calendar.png" alt="Calendar on a phone, as an agenda list" width="300"> &nbsp; <img src="docs/images/phone-menu.png" alt="App rail and panel as a sheet on a phone" width="300"></p>
<p align="center"><b>Phones.</b> The calendar becomes an agenda list, and the app rail and panel open as one sheet.</p>

### A second app: the Orbytt mockup

`examples/orbytt` shows how another app sits beside Projects. Companies find remote talent in the US and the Philippines, and hire them as contractors on their projects. It is a mockup with sample data. Each company connects to Orbytt on its own and keeps its own shortlist. Add it with `npm run openact -- add orbytt`, then turn it on in **Company settings > Apps**.

| | |
| --- | --- |
| ![Orbytt talent search with names, match scores, skills and overlap with your workday](docs/images/orbytt-talent.png) | ![A talent profile open in a drawer on the right](docs/images/orbytt-profile.png) |
| **Find talent.** Names, match scores, skills, rates and overlap with your workday. | **Profile.** Select a name to open the full profile in a drawer, then shortlist or ask for an interview. |
| ![Hire dialog that picks the projects a contractor joins](docs/images/orbytt-hire.png) | ![Contractors with their projects, end dates and hours](docs/images/orbytt-contractors.png) |
| **Hire.** Pick the projects, the role and the dates. The contractor joins as a guest. | **Contractors.** Their projects, end dates and hours this week. |
| ![A chat with the Talent scout agent, with talent cards](docs/images/orbytt-chat.png) | ![A new chat with the Onboarding agent and suggested questions](docs/images/orbytt-agent.png) |
| **Agents and recent chats.** Agents find talent, set up interviews and onboard contractors. Names in a chat open the profile drawer. | **A new chat.** Each agent acts for you and can do only what your role in the company allows. |

## Companies and access

Every project belongs to one company. A person can be in many companies and switch between them with the company mark at the top of the app rail.

| Company role | What they can do |
| --- | --- |
| Owner | Manage the company, its people, its owners and every company project. Delete the company. |
| Admin | Manage the company, its people and every company project. |
| Member | See every company project as a viewer. Create projects. A company can change both in **Company settings > Permissions**. |
| Viewer | See company projects and change nothing. Save a copy to their own company. |
| Guest | See only the projects they are invited to. |

| Project visibility | Who can see it |
| --- | --- |
| Company | Every company member, as a viewer. Company owners and admins manage it. People on the project keep their project role. |
| Secret | Only the people on the project. Company owners and admins do not see it unless they are on it. |

- **Invite to the company** from **Company settings > People**. People join as members or admins.
- **Invite to one project** from that project's **People** tab. Someone from outside the company joins as a guest and sees only that project.
- **Email domain auto-join.** Set a domain such as `acme.com` in **Company settings**. People who sign in with that domain join as members. Public domains such as gmail.com are refused, your own email must use the domain, and each domain belongs to one company.
- **Request access.** A person who opens a project link without access sees a request form. The project owners get an email and approve (with a role) or decline in the **People** tab. Approving someone from outside the company makes them a guest. The page never shows the project's name.
- **AI defaults.** Company owners and admins set the AI access, note search and topic scope that new projects start with.
- **Removing someone from a company** removes them from all its projects.
- **Upgrading an older install.** Migration `0003_companies.sql` gives each project owner a company that holds their projects. Everyone else becomes a guest, so nobody can see more than before. Make people members in **Company settings** when you are ready.
- The AI agent only routes requests to projects in the same company.

## Deploy with one click

1. Click **Deploy to Cloudflare** above.
2. Sign in to Cloudflare. Connect GitHub or GitLab. Cloudflare copies this repository to your account.
3. Cloudflare creates the D1 database, the R2 bucket and the Vectorize index for you.
4. Fill in the form:
   - `RESEND_API_KEY`: your [Resend API key](https://resend.com/api-keys).
   - `AUTH_SECRET`: a long random string. Make one with `openssl rand -hex 32`.
   - `EMAIL_FROM`: the sender, for example `OpenAct <no-reply@yourdomain.com>`.
5. Click **Deploy**. The deploy script applies the database migrations, then deploys the Worker.

After the first deploy:

1. In Resend, verify the domain that you use in `EMAIL_FROM`. Without this step, sign-in emails do not arrive.
2. In the Cloudflare dashboard, go to **AI > AI Gateway** and make a gateway named `openact`. If the gateway does not exist, AI requests still work, but without gateway logs and limits.
3. Open your Worker URL. Type your email. The first person can always sign up.
4. Search by meaning needs a Vectorize index with 768 dimensions and a `project_id` metadata index. If search shows "Search by words" only, run `npm run search:setup` once from a copy of the repository. Search by words works without it.

## Deploy by hand

You need Node.js 20 or later and a Cloudflare account.

```sh
git clone https://github.com/marketgrowth/openact.git
cd openact
npm install
npx wrangler login

# Make the database. Copy the database_id from the output into wrangler.jsonc, under d1_databases.
npx wrangler d1 create openact

# Make the file bucket.
npx wrangler r2 bucket create openact-files

# Make the search index (768 dimensions, cosine, with a project_id metadata index).
npm run search:setup

# Add the secrets.
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put AUTH_SECRET

# Set EMAIL_FROM and the other settings in wrangler.jsonc under "vars". Then build and deploy.
npm run build
npm run deploy
```

`npm run deploy` applies new migrations, checks the search index, then deploys. Use it for every update.

## Run it on your computer

```sh
npm install
cp .dev.vars.example .dev.vars   # optional
npm run dev
```

Open http://localhost:8787.

- Without `RESEND_API_KEY`, OpenAct does not send email. It prints each sign-in code in the terminal.
- `npm run dev` runs fully local, so AI assist and search by meaning are off. Search by words still works. To use AI on your computer, run `npx wrangler login`, then `npm run dev:ai`.
- For hot reload of the web app, run `npx wrangler dev --local` in one terminal and `npm run dev:ui` in a second terminal. Then open http://localhost:5173.

Other commands:

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Checks the types of the Worker and the web app |
| `npm test` | Runs the unit tests |
| `npm run test:search` | Runs the search pipeline test: real migrations in SQLite, with fake Vectorize and Workers AI |
| `npm run search:setup` | Creates the Vectorize index and its metadata index. Safe to run again. |
| `npm run build` | Builds the web app into `dist/client` |
| `npm run db:migrate:local` | Applies migrations to the local database |
| `npm run db:migrate:remote` | Applies migrations to the Cloudflare database |

## Settings

Set these under `vars` in `wrangler.jsonc`, or in the Cloudflare dashboard.

| Name | Default | What it does |
| --- | --- | --- |
| `APP_NAME` | `OpenAct` | The name in the app and in emails |
| `APP_URL` | empty | The public URL used in email links. Empty means the URL of the request. |
| `EMAIL_FROM` | `OpenAct <no-reply@example.com>` | The sender address. The domain must be verified in Resend. |
| `SIGNUP_MODE` | `open` | `open`: anyone can sign up. `invite`: only invited people can sign up. |
| `ALLOWED_EMAIL_DOMAINS` | empty | A comma-separated list of domains that can sign up, for example `example.com,example.org` |
| `AI_PROVIDER` | `workers-ai` | `workers-ai`, `anthropic` or `openai`. This is the deploy default. A company owner can choose Claude with their own key in Company settings. |
| `AI_MODEL` | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | The model ID for the provider |
| `AI_EMBED_MODEL` | `@cf/baai/bge-base-en-v1.5` | The Workers AI model for search embeddings. It must make 768-dimension vectors. |
| `AI_SCOPE_MODEL` | (empty) | A small, fast model for the topic check. Empty uses `@cf/meta/llama-3.1-8b-instruct-fast`, `claude-haiku-5-5` or `gpt-6-luna`, by provider. |
| `AI_GATEWAY_ID` | `openact` | The AI Gateway name. Empty turns the gateway off. |
| `CF_ACCOUNT_ID` | empty | Your account ID. Needed for `anthropic` and `openai`. |
| `DECISION_PROVIDER` | `cloudflare` | The decision model for the topic check: `cloudflare` for Clef, or `typesafe` for Jev. Clef is the default because it needs no key. Site settings and a company can replace it. |
| `DECISION_MODEL` | the first model of the provider | A versioned decision model, such as `@cf/cloudflare/clef` or `jev-1.14.0` |
| `TYPESAFE_MODEL` | `jev-1.14.0` | The Jev release for the topic check. Pinned, because the thresholds are set for it. `DECISION_MODEL` replaces it. |
| `TYPESAFE_BASE_URL` | `https://api.typesafe.ai` | Another URL for the TypeSafe API, such as a gateway |
| `STRIPE_PRICE_DIRECTOR` | empty | Plans: the Stripe Price id of the annual Director price. Director is for sale when it and `STRIPE_SECRET_KEY` are set. |
| `OPENACT_STORE_URL` | empty | The Director store that Site settings > Plan buys from and installs from. Empty uses `https://on.openact.ing`. |
| `STRIPE_PRICE_PRODUCER` | empty | Plans: the Stripe Price id of the annual Producer price |
| `PLANS_CONTACT_URL` | empty | Plans: a `https://` or `mailto:` link for questions, such as about Producer |

Set these secrets with `npx wrangler secret put NAME`:

| Secret | Needed | What it does |
| --- | --- | --- |
| `RESEND_API_KEY` | Yes | Sends sign-in codes and invitations |
| `AUTH_SECRET` | Yes | Protects stored sign-in codes and the encrypted AI keys of companies. Use 32 or more random characters. If you change it, company owners must paste their AI keys again. |
| `ANTHROPIC_API_KEY` | For `anthropic` | Anthropic API key, sent through AI Gateway |
| `OPENAI_API_KEY` | For `openai` | OpenAI API key, sent through AI Gateway |
| `AI_GATEWAY_TOKEN` | No | Needed only if your AI Gateway uses authentication |
| `TYPESAFE_API_KEY` | No | Turns on Jev for the topic check. Get a key from TypeSafe. Clef needs no key. |
| `OPENACT_LICENSE` | No | A license key from MarketGrowth. It gives every company on a self-hosted deploy its paid plan. Site settings > Plan can save the key instead. |
| `STRIPE_SECRET_KEY` | No | Sells plans with Stripe, and takes card contributions |
| `STRIPE_WEBHOOK_SECRET` | With plans | The signing secret of the Stripe webhook at `/api/billing/stripe-webhook` |
| `ADVISORY_STRIPE_SECRET_KEY` | For Advisory payments | The Stripe secret key of the Connect platform that takes payments for advisors. Separate from `STRIPE_SECRET_KEY`. |
| `ADVISORY_STRIPE_WEBHOOK_SECRET` | For Advisory payments | The signing secret of the Stripe webhook at `/api/apps/advisory/stripe-webhook` |

The first person to sign in can always make an account, even in `invite` mode. An invitation always lets that email sign up, even when `ALLOWED_EMAIL_DOMAINS` does not include its domain.

## How sign-in works

1. A person types their email. OpenAct makes a random 6-digit code and sends it with Resend.
2. The code works for 10 minutes and for 5 tries. Only the newest code works.
3. When the code is correct, OpenAct sets a session cookie for 30 days. The cookie is `HttpOnly` and `SameSite=Lax`, and `Secure` on HTTPS.
4. Pending project and company invitations for that email become memberships. If a company claimed the email's domain, the person joins it as a member.

OpenAct stores only SHA-256 hashes of codes and session tokens. Each code allows 5 wrong tries. It limits code requests to 5 for each email in 15 minutes and 30 for each IP address in one hour. After 25 wrong tries for one email in 24 hours, that email gets no new code until the oldest tries are 24 hours old. Each limit is checked in the same database statement that changes it, so requests sent at the same time cannot pass it together. A daily cron job deletes old codes and sessions.

## How it is built

For the full list of tools, services, fonts and versions, read the [Colophon](docs/colophon.md). The app shows it at `/colophon`. The page has no icon on the app rail.

| Part | Choice |
| --- | --- |
| Runtime | Cloudflare Workers |
| API | [Hono](https://hono.dev) |
| Web app | React and Vite, served as Workers static assets |
| Database | Cloudflare D1, with SQL migrations from the core and each app, combined by `npm run sync` |
| Files | Cloudflare R2 |
| Email | Resend REST API |
| AI | Workers AI, Anthropic or OpenAI, through Cloudflare AI Gateway |

OpenAct is a core plus apps. Project management is the first app, and it is installed by default. To add another app, run `npm run openact -- add github:owner/repo`. Read [docs/apps.md](docs/apps.md) to build one.

```
packages/core/         @openact/core: the core
  src/server/            Sign-in, sessions, companies, roles, live rooms, email, the app system, the Worker factory
  src/shared/            People, companies and config types, and company access rules
  migrations/            D1 schema for the core (0001 to 0004 also create the projects tables, from before apps)
packages/ui/           @openact/ui: the web shell and UI kit
  src/shell/             App shell, side panel, sign-in, company settings
  src/components/        shadcn/ui components (see components.json)
  src/theme.css          Tailwind and the theme: shadcn tokens plus OpenAct's status, priority and project colors
apps/projects/         The projects app
  src/server/            Projects, tasks, people, AI assist, the AG-UI agent, search by words and by meaning
  src/client/            Projects page, board, timeline, calendar, task panel, AI agent, search
  src/shared/            Project types, access rules, agent policy, AG-UI types
  migrations/            New database changes for this app
src/                   The host: the Worker entry, the web app entry and the colophon
www/                   The website at openact.ing: Astro pages and their Worker, with the Contribute page and its payment routes
openact.apps.json      The installed apps, in order
scripts/openact.mjs    Adds, updates and removes apps, and writes .openact/ (npm run sync)
test/                  Unit tests and the search pipeline test
```

Every request that changes a project raises the project's revision number (`rev`). After the response, the Worker tells the project's Durable Object (`ProjectRoom` in `packages/core/src/server/live.ts`), which sends the new `rev` to every open page over a WebSocket. Pages then reload the project through the normal API, with the normal access checks. WebSocket messages carry only revision numbers and who is viewing, never project data.

- The Worker checks the session, the `Origin` header and the project role before it opens a WebSocket.
- Rooms use the WebSocket Hibernation API, so idle connections do not add duration charges. Keep-alive pings get an automatic answer that does not wake the room.
- A person who is removed from a project is disconnected at once.
- Pages close their socket after a minute in a background tab and reconnect when the tab is visible again. While a socket is down, pages poll `rev` every 5 seconds.

## AI agent access by role

| Role | Highest agent level | What the agent may do |
| --- | --- | --- |
| Viewer | Ask only | Answer questions, open tasks, switch views, go to dates |
| Editor | Ask and edit | Also add and change tasks and columns |
| Owner | Full | Also delete tasks and columns, and invite, remove and change people. Each needs approval. |

Owners can lower any role, down to Off, in **Project settings > AI agent access**. Read [docs/reference/ag-ui.md](docs/reference/ag-ui.md) for the full design.

## Topic scope

Each project agent helps with its own project. Before the agent works on a new message, a small model sorts it:

| The request is about | What happens |
| --- | --- |
| This project, or how to use OpenAct | The agent answers |
| General project management, such as how to run a retro | The agent answers when the scope is Relaxed. Strict declines it. |
| Another of your projects | A card offers to open that project's agent, with your message filled in |
| New work that needs its own project | A card offers to create the project. Nothing is created until you click. |
| Anything else | A short decline. The main AI model does not run. |

### The decision model makes the judgments, code makes the decision

A decision model does not write text. It answers typed questions with probabilities, such as "Is the message about this project?" (yes or no) or "Which of the other projects is it about?" (a choice). A truth table in `apps/projects/src/server/agent/scope-jev.ts` turns the answers into the route. With Jev it reads 0.7 or more as yes and 0.3 or less as no. Anything between is unsettled, and an unsettled request goes to the agent. Clef keeps a wider unsettled band, because its thresholds are not measured yet.

Two models answer the same questions. [Clef](https://developers.cloudflare.com/workers-ai/models/clef/) is the default: it runs on the Workers AI binding this deploy already has, so nobody brings a key and a fresh deploy gets typed judgments with nothing to set up. The requests bill the Cloudflare account that runs the deploy. [Jev](https://typesafe.ai/) runs on the TypeSafe API: set the `TYPESAFE_API_KEY` secret and `DECISION_PROVIDER=typesafe`. A super admin picks one in Site settings, under AI, and a company owner can pick its own in Company settings. Thresholds are set per model and do not carry over, so check your results after you switch. Read [Decision models](docs/decision-models.md).

Without a decision model, a small language model does the check through AI Gateway. A decision model is faster and cheaper for this kind of yes-or-no work, and its answers come with probabilities that code can test. It cannot suggest a project name, so the person types it.

Owners set the scope (Strict or Relaxed) in **Project settings > Topic scope**. You can click **Keep it here** when the check sends a request away by mistake. Declined and routed requests appear in the activity log with a short topic, not the full message.

The check controls focus and cost. It is not a security control. Roles, the AI policy and approvals protect your data, whatever the check decides.

## What AI sees

- **Search** sends each task's title and phase to the Workers AI embedding model. It sends notes too only when the project allows note search. Vectors are stored in one Vectorize namespace per company, and every result is checked again against the projects you can see.
- **The topic check** (to the decision model, or to the small model) sends your new message, the agent's last reply, the project name, description and columns, up to 40 task titles, and the names of your other projects.
- **The agent** sends your message, the earlier messages in the conversation, what you see now (view, date, open task, filter) and the task titles, columns, priorities, phases, dates, assignee names, and member names and roles. It does not send email addresses.
- **Draft tasks** sends the goal you type, the start date and the phase names in the project.
- **Status summary** sends task titles, statuses, priorities, phases, dates and the names of assignees.
- **Note search** is off by default. When an owner turns it on, the agent can search notes for words. The database finds the matches, and the AI provider gets only the matching task titles and a short part of each note, up to 20 tasks. Email addresses and phone numbers in those parts are hidden. The activity log records each search and the number of matches, not the words or the note text.
- Otherwise, AI does not get notes, files or email addresses. Drafted tasks are not saved until you choose them.

## Plans for later

- Comments on tasks
- Task dependencies on the timeline
- Email notices for assignments and due dates
- CSV import and export

## Contribute

Read [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, read [SECURITY.md](SECURITY.md).

To help build OpenAct, open [openact.ing/contribute](https://openact.ing/contribute). See [docs/contribute.md](docs/contribute.md).

## Plans

| Plan | For | What you get |
| --- | --- | --- |
| Free | Everyone | The core, the UI and the Projects app. Open source. |
| Director | Growing organizations | Everything in Free, plus Docs, Advisory and eSign. More paid apps will join it. |
| Producer | Custom apps as a service | Everything in Director. We install and manage OpenAct, and we work with you to build your primary custom app. |

Each paid plan has one annual price. The owner of the site buys a plan in **Site settings > Plan**. A self-hosted deploy can buy Director and install its apps from the same page: the OpenAct store issues the license key, and commits the apps to the deploy's private repository. A key in the `OPENACT_LICENSE` secret still works. When a license key ends, the paid app versions you have keep working. Read [docs/plans.md](docs/plans.md).

## License

OpenAct uses one license for each part. Read [LICENSING.md](LICENSING.md) for the full map.

| Component | License |
| --- | --- |
| Core platform, SDK, MCP server and agent tools, public APIs, specifications and documentation | [Mozilla Public License 2.0](LICENSE) |
| Starter apps (Projects, Library, WorkSpent, CMS) and examples | [Mozilla Public License 2.0](LICENSE) |
| Premium apps and enterprise features | Proprietary. Not in this repository. |
| Core under a commercial agreement | See [COMMERCIAL-LICENSE.md](COMMERCIAL-LICENSE.md) |
| Brand and trademarks | Owned by MarketGrowth. See [TRADEMARKS.md](TRADEMARKS.md) |

The file [REUSE.toml](REUSE.toml) gives the license of every path. Versions that MarketGrowth released before December 2, 2026 stay under the license that they were released under. This includes the Apache License 2.0 for the SDK, the specifications and the starter apps.

The paid apps (Docs, Advisory and eSign) are not in this repository. They are under the OpenAct Director License, in the private repository `marketgrowth/openact-director`. Earlier versions in this repository's history keep the license they were released under: Docs versions released before November 10, 2026 stay under the Apache License 2.0, and later versions stay under the OpenAct Director License.

See [NOTICE](NOTICE). Copyright 2026 MarketGrowth. The [Terms of Service](https://docs.openact.ing/legal/terms-of-service) and the [Terms of Use](https://docs.openact.ing/legal/terms-of-use) cover the hosted services, the website and the demo.
