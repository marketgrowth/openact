---
title: "What You Can Build on Cloudflare With OpenAct"
deck: "OpenAct hands you sign-in, companies, roles, approvals and six Cloudflare services in your own account. You add one workflow, and you have a product to sell."
description: "What you can build on Cloudflare with OpenAct: the core you start from, the Cloudflare services you get, four businesses built on the same core, and how to pick your first workflow."
author: "Victor Ramayrat"
section: "Build"
tags: ["Cloudflare", "OpenAct", "Vertical SaaS", "AI agents", "Solo founders", "Build in Cloudflare"]
pubDate: 2026-12-16
updatedDate: 2026-12-16
readingTime: "10 min read"
questions:
  - "What can I build on OpenAct?"
  - "Which Cloudflare services does OpenAct use?"
  - "Where do I start as a solo founder?"
comments: false
draft: false
# Featured image (OpenGraph and post-list cards only, not shown on the post).
# What will I see? One boundary labeled "your Cloudflare account". Inside it, four small app tiles (agency, dev studio, accounting, field operations) sit on one shared slab labeled "OpenAct core".
---

## Summarized answer

OpenAct is an open source core plus apps on Cloudflare. The core gives you sign-in, companies, roles, permissions, live updates, email, file storage, search and an AI agent that works inside your rules. Cloudflare gives you the compute, the database, the object storage and the models. You add one workflow for one industry. Four brands already run on this core today. This post shows what the core covers, what you must still build, and how to choose the first thing you build.

## Four brands already run on this core

**OpenAct is not a plan. It runs in production today.**

Four installs run on the same open source core:

- **GTM Matters** at `app.gtmmatters.com`, with the Projects app.
- **DirectCare** at `app.directcarehq.com`, with WorkSpent for time tracking and Library for reference content.
- **SideHustle** at `hustle.sh`, a community brand.
- **The public demo** at `a.openact.ing`, which resets its data every night.

Each install sits in its own Cloudflare account. Each one holds its own database and its own files. No install shares data with another. That is the model you copy when you build your own.

## What do you get before you write any code?

**A new OpenAct app starts with the sign-in page already built.**

Most of the work in a business application has nothing to do with the business. You write sign-in, then accounts, then roles, then invitations, then permissions. Then you write the shell, the search and the live updates. Only after that do you write the part a customer pays for.

OpenAct ships that first part. The core gives every app:

| What the core gives you | What it means for your app |
| --- | --- |
| Sign-in with a 6-digit email code | No passwords to store and no reset flow to build |
| Companies (multi-tenant) | One install serves many customer companies, each with its own data |
| Workspaces | A company splits itself by brand, location or business unit, and members see only their own |
| Roles and permissions | Your app declares its permissions. The core checks them on every request. |
| Invitations | Site owners invite companies. Company admins invite members. |
| Live updates | Every open page refreshes when data changes, through one Durable Object for each room |
| Email | Sign-in codes, invitations and mentions go out through Resend |
| File storage | Attach files up to 25 MB, stored in R2 |
| Search by words and by meaning | A search for "venue" finds "Book the gala hall" |
| An agent framework | The agent acts for one person and never exceeds that person's role |
| The web shell | An app rail, a side panel, a theme and a component kit |

Your app adds only its own features. It imports the rest.

## Which Cloudflare services do you get?

**Six Cloudflare services, bound to your own account, with one deploy.**

You click Deploy to Cloudflare once. Cloudflare creates the resources in your account and connects them to the Worker.

| Service | What it does in OpenAct |
| --- | --- |
| Workers | Runs the whole application, the API and the website |
| D1 | Holds every table: people, companies, projects and your app's data |
| R2 | Holds files, attachments and images |
| Durable Objects | Holds the live rooms and the WebSockets, which hibernate when idle |
| Vectorize | Holds the embeddings for search by meaning |
| Workers AI | Runs the default model, so you need no API key to start |

All AI requests pass through Cloudflare AI Gateway. A company owner can point the agent at Anthropic or OpenAI with their own key. Each person can also set their own model and key, when the company allows it.

You own the account. You own the data. You can read every row in your own D1 database today, with no export request and no vendor ticket.

## Three layers, and the one you sell

**Do not sell an agent framework. Sell an industry outcome that agents deliver.**

This is the most useful distinction for anyone who wants to build a product on OpenAct. There are three layers in play, and they are easy to confuse:

1. **The execution layer.** Code runs, tools run, models answer. Cloudflare provides this.
2. **The orchestration layer.** Agents get roles, permissions, tasks and approval gates. OpenAct provides this.
3. **The product layer.** One industry, one workflow, one outcome a customer pays for. You provide this.

Builders lose months in the wrong place. They try to sell layers one and two. A customer does not buy an agent framework. A customer buys a smaller bill, a faster close, or a report that used to take three days.

So build on layers one and two. Sell layer three.

## Four businesses on the same core

**Change the workflow and the permissions. The core stays the same.**

Here are four products that the same core supports. Each one needs a different app, different knowledge and different permissions. None of them needs a different platform.

### An AI growth agency

A customer opens a project and writes the goal: "Improve how ChatGPT and Google AI search describe us."

The project holds a team of agents, each with one job:

| Agent | Job |
| --- | --- |
| Lead | Plans the work and assigns the steps |
| Researcher | Reads competitors and current AI answers |
| Analyst | Audits the site content and the structured data |
| Strategist | Writes the plan for the fixes |
| Builder | Writes the content and the schema changes |
| Reviewer | Checks the work before a person sees it |

The operator approves the changes that matter. The project keeps the context, the task history, the versions and the result.

### A software development studio

The same shape, with different jobs: a product manager agent, an architect agent, developer agents, a test agent and a security reviewer. The brief comes in. The agents plan, build and test. A person approves the merge.

### An accounting practice

A bookkeeping agent, a reconciliation agent, a tax research agent, a compliance reviewer and a reporting agent. Each client is a company in the install. Each client sees only its own books.

### Field and care operations

DirectCare runs this one today. Staff clock in with a PIN at the facility. Managers set the shifts. Owners read the reference library. A volunteer management app is designed for nonprofits, with sign-ups, a corporate portal and hours reporting.

The pattern repeats. The core does not change.

## What an agent team looks like inside one project

**An OpenAct agent has exactly one person's power, and not one permission more.**

Many agent products ask you to trust a prompt. OpenAct asks the code instead. Four rules hold in every app:

1. **The agent acts as a person.** It carries that person's role. A viewer's agent cannot edit.
2. **Risky work waits.** Deletes, people changes and large batches stop for a person to approve. Approvals use AG-UI interrupts, so any AG-UI client can show them.
3. **Every action is logged.** You can read what the agent did, and when.
4. **Outside text is data, never instructions.** A tool that sends something out, or writes where other companies read, asks the person first.

Owners also choose how much each role may hand to the agent. That setting is per company, not per install.

One honest note on status. The four rules above are built and running in the Projects app today. A generic Agent Loops app, where a company manages repeating loops of scout, drafter, reviewer and analyst with one approval gate, is designed and written up. It is not built yet. Build your first agent team inside your own app, and use the Projects agent as the working example.

## Where to start, by what you own

**Your starting point depends on what you already have, not on what you want to become.**

| You are | Start with | Why |
| --- | --- | --- |
| A brand owner | Your marketing site plus a members area | One platform serves the public pages and the paid logged-in experience |
| A solo founder | One workflow you do by hand every week | You already know the steps, the edge cases and the price |
| A vertical SaaS builder | One company, one workflow, one customer | The core removes the first six months of plumbing |
| A nonprofit | Volunteers, hours and events | Nonprofits get 50% off the paid plans |
| An agency or consultancy | Client projects with guest access | A client joins one project as a guest and sees nothing else |

## How to start this week

**The fastest path is one workflow, not a platform.**

This is the part that matters. Do these six steps in order.

1. **Deploy the core.** Use the Deploy to Cloudflare button on the repository. Cloudflare makes the Worker, the D1 database, the R2 bucket and the Vectorize index in your account.
2. **Pick one workflow you already do by hand.** Choose the one you repeat every week and charge for. Write down its steps, its inputs and its output.
3. **Write the brief.** Name the tables, the screens, the permissions and the one outcome. Keep it to one page. A short brief makes a better app than a long one.
4. **Add an app.** Install an official app with `npm run openact -- add <id>`, or create `apps/<your-id>/` and build it. The code lands in your repository, so you can read it and change it.
5. **Set the agent's limits before you set its tasks.** Declare the permissions. Put deletes and sends behind approval. Then let the agent work.
6. **Give it to one customer.** One real customer finds more problems in a week than a quarter of planning.

Then extract the parts that other industries need, and do it again.

## Your take-aways

**Five points to keep from this post.**

- **The core removes the first six months.** Sign-in, companies, roles, permissions, live updates, email, files and search are done. You build only your workflow.
- **Six Cloudflare services come with one deploy.** Workers, D1, R2, Durable Objects, Vectorize and Workers AI, in your own account.
- **Sell the outcome, not the framework.** Customers buy a faster close or a smaller bill. They do not buy agent orchestration.
- **One core supports many industries.** An agency, a development studio, an accounting practice and a care operation run on the same parts.
- **Start with one workflow and one customer.** Extract the reusable pieces after that customer pays, not before.

## Common questions

### Do I need to know Cloudflare to start?

No. The Deploy to Cloudflare button creates the resources for you. You need a Cloudflare account and a GitHub account.

### Can I build an app without writing code myself?

Most third-party apps get built with a coding agent, such as Claude or Codex. The repository holds an `AGENTS.md` file with the rules those agents must follow.

### Does my app have to be multi-tenant?

No, but you get multi-tenancy for free. Every row carries a company id, and the core blocks access across companies. Run one company if you want one.

### Can I sell my app to other OpenAct installs?

Yes. The app directory is open. Anyone can publish and list an app. Official and verified apps carry a mark that separates them from community apps.

### What does it cost?

The core is open source under the Mozilla Public License 2.0. You pay Cloudflare for your own usage. Director adds the paid apps for $249 a year or $39 a month. See [openact.ing/pricing](https://openact.ing/pricing).

## Build the one workflow you repeat every week

Pick the task you do by hand every Monday. Write its steps on one page. Then deploy the core, add an app, and put that workflow inside it with an approval gate on anything risky.

- **Deploy the core:** [github.com/marketgrowth/openact](https://github.com/marketgrowth/openact)
- **Try it first:** [the live demo at a.openact.ing](https://a.openact.ing)
- **Read the app rules:** [docs.openact.ing](https://docs.openact.ing)

Tell us which workflow you chose. We write these notes from real installs, and the next post follows the apps that readers ask for.

## Sources

- OpenAct repository and the Deploy to Cloudflare button: https://github.com/marketgrowth/openact
- OpenAct documentation: https://docs.openact.ing
- OpenAct apps roadmap: https://openact.ing/apps-roadmap
- Cloudflare Docs, D1: https://developers.cloudflare.com/d1/
- Cloudflare Docs, R2: https://developers.cloudflare.com/r2/
- Cloudflare Docs, Durable Objects: https://developers.cloudflare.com/durable-objects/
- Cloudflare Docs, Vectorize: https://developers.cloudflare.com/vectorize/
- Cloudflare Docs, Workers AI: https://developers.cloudflare.com/workers-ai/
- Cloudflare Docs, AI Gateway: https://developers.cloudflare.com/ai-gateway/
- AG-UI documentation: https://docs.ag-ui.com
