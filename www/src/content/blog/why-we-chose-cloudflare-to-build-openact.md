---
title: "Why We Chose Cloudflare to Build OpenAct"
deck: "Cloudflare builds security into every server in its network. OpenAct Core uses that base so your business keeps its data and its agents under your control."
description: "Why we chose Cloudflare for OpenAct Core: how Cloudflare designs for security, how OpenAct keeps data in your own account, and how agents work on a platform you own."
author: "Victor Ramayrat"
section: "Infrastructure"
tags: ["Cloudflare", "OpenAct", "Data ownership", "AI agents", "Security", "Vibe coding"]
pubDate: 2026-12-06
updatedDate: 2026-12-06
readingTime: "9 min read"
questions:
  - "What does Cloudflare leave for me to secure?"
  - "Where does my data live with OpenAct Core?"
  - "How does OpenAct compare with Lovable?"
comments: false
draft: false
# Featured image (OpenGraph and post-list cards only, not shown on the post).
# What will I see? One business app with its database, files and agent inside a single boundary labeled "your account".
---

## Summarized answer

We chose Cloudflare because it lets a business own its data and its agents. OpenAct Core runs in your own Cloudflare account. Cloudflare secures the network, the compute, and the storage. You control the data, the access rules, and the model. A comparison with four vibe coding platforms shows where each one runs your app and holds your data.

## Watch: how Cloudflare stops a 31.4 Tbps attack

**One short video shows the security design that made us choose Cloudflare.**

The reel comes from System Thesis. It follows a real attack of 31.4 terabits per second (Tbps) that hit Cloudflare's network in 2025. The attack lasted 35 seconds. Cloudflare reports that no engineer needed to respond.

<figure>
<iframe src="https://www.facebook.com/plugins/video.php?height=314&href=https%3A%2F%2Fwww.facebook.com%2Freel%2F1815708163896731%2F&show_text=false&width=560&t=0" width="560" height="314" style="border:none;overflow:hidden" scrolling="no" frameborder="0" allowfullscreen="true" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowFullScreen="true"></iframe>
<figcaption>Video: System Thesis, on Facebook.</figcaption>
</figure>

The video covers these parts of the design:

- **Anycast and BGP routing.** Many sites announce the same address, so attack traffic spreads across the network.
- **Packet filtering at the network card.** A Linux feature called XDP drops bad packets before the main software sees them. Cloudflare calls its tool l4drop.
- **Autonomous detection.** A program called dosd runs on every server. It finds attack patterns without a central decision.
- **Fast rule sharing.** A system called Quicksilver sends new rules to every server in the network.
- **Load balancing.** A tool called Unimog spreads the clean traffic that remains.

Cloudflare's own engineering posts describe each of these parts. We list them in the sources.

## How does Cloudflare design its infrastructure for security?

**Cloudflare puts security in every server, not in one box in front of the network.**

Cloudflare operates in more than 330 cities in more than 125 countries. It says every server runs both the developer platform and the security services. Your code and the defenses run in the same places.

### The network layer: attacks end where they start

An attack on the network meets the same defenses at every site.

- **Anycast.** One IP address is announced from many sites. Each sender reaches the nearest site, so an attack spreads out instead of piling up in one place.
- **Local decisions.** Each server samples its own traffic. It builds a list of the heaviest senders and shares the list with the other servers in the same data center.
- **Rules at the network card.** A server applies a new rule at once. The rule reaches every server in every data center within seconds.
- **No central scrubbing center.** Cloudflare does not send attack traffic to one cleaning site.
- **Large capacity.** The network has more than 500 Tbps of external capacity. That figure is the total provisioned capacity, not the peak traffic. The part that normal traffic does not use is the budget for attacks.

### The compute layer: tenants stay apart

Cloudflare Workers runs code from many customers on shared servers. The design keeps each customer's code apart.

- **Isolates.** The V8 engine runs each Worker in an isolate. An isolate cannot reach memory outside itself.
- **A second sandbox.** Linux namespaces and seccomp block file access and network access. Outbound web requests pass through a local proxy.
- **Side-channel defenses.** The clock in a Worker does not advance while code runs. Workers cannot use threads or shared memory.
- **Plan separation.** Free-plan Workers do not share a process with Enterprise Workers.
- **Fast patches.** Cloudflare states that a patch for the V8 engine reaches production in less than 24 hours.
- **No access to TLS keys.** The runtime never sees the keys that secure your traffic.

### The data layer: encryption at rest and in transit

- **R2** encrypts all objects and their metadata at rest. The process is automatic.
- **D1** encrypts data with AES-256 at rest and in transit.
- **Durable Objects** encrypt data at rest with AES-256 and disk encryption. They use TLS in transit.

### Independent checks

Cloudflare holds ISO 27001, ISO 27018, and ISO 27701 certifications. It also holds a SOC 2 Type II report and PCI DSS compliance. Eligible customers can download the reports from the Cloudflare dashboard.

| Layer | Design choice | What it means for you |
| --- | --- | --- |
| Network | Anycast, local detection, rules sent to every server | Large attacks do not need a person to respond |
| Compute | Isolates plus a second sandbox | Your code stays apart from other tenants |
| Data | Encryption at rest and in transit | Your stored data is protected by default |
| Assurance | ISO, SOC 2, PCI DSS | A third party checks Cloudflare's controls |

## What does the platform leave to you?

**Cloudflare secures the platform. You secure what you build on it.**

Certifications cover Cloudflare's platform. They do not cover your app, your access rules, or your keys. Every platform also has bugs. In 2026, Check Point Research reported five memory bugs in workerd, the open source runtime under Workers. Cloudflare fixed its managed Workers in production. The researchers also advise teams to treat agent-written code as a code-execution risk.

This is why OpenAct adds its own controls on top of the platform. The next sections explain them.

## What is OpenAct Core?

**OpenAct Core is an open source base for custom business apps. It runs in your own Cloudflare account.**

Core gives you sign-in, companies, roles, and a set of shared services. You add apps on top. Projects is the starter app. You can write other apps yourself. Coding agents such as Claude or Codex can write them too. Each app lists the Cloudflare services it uses, so you can read the list before you install it.

The core is open source under the MPL 2.0 license. Paid apps and a done-for-you build service are optional.

| Job | Cloudflare service | How OpenAct Core uses it |
| --- | --- | --- |
| Business data | D1 | Companies, people, and app tables |
| Files | R2 | Uploads and stored documents |
| Live state | Durable Objects | Real-time rooms and live state |
| Search by meaning | Vectorize | Search across your content |
| Default model | Workers AI | A free model so agents work with no key |
| Agent access | MCP with OAuth 2.1 | Agents call app tools as a signed-in person |

The public pages for OpenAct use Astro and deploy to Cloudflare. The app core runs as a Worker.

## How does OpenAct keep your data under your control?

**In a self-hosted install, your data sits in your account, in your database, under your keys.**

Each install has its own Cloudflare account, its own D1 database, and its own R2 storage. We do not hold the data of a self-hosted install. The table compares this model with a typical SaaS vendor.

| Question | Typical SaaS vendor | OpenAct in your Cloudflare account |
| --- | --- | --- |
| Where does the data live? | In the vendor's cloud | In your D1 and R2 |
| Who sets access rules? | The vendor's role model | You, in settings and code |
| How do you get data out? | The vendor's export tools | Direct access to your own database and storage |
| Which model runs your agents? | The vendor's choice | Your choice, with your own key |
| Who builds new workflows? | The vendor, on its roadmap | You, or an agent you direct |
| Who runs updates and setup? | The vendor | You, or a partner you hire |
| How much setup does it need? | Low | Higher |

The last two rows matter. A SaaS vendor takes work off your hands. OpenAct gives you control and asks for more effort in return.

OpenAct Core also applies these controls:

- Sign-in codes and session tokens are stored only as hashes.
- OAuth requires PKCE (S256), an exact redirect match, and single-use codes.
- AI keys are encrypted with AES-GCM.
- Stripe webhooks are verified with a signature check.
- Every database query uses bound values.
- Session cookies are HttpOnly and SameSite, and writes from other origins are refused.
- A person outside a company gets a "not found" reply, so company IDs reveal nothing.

## How do agents work on a platform you own?

**An agent in OpenAct acts as one person, in one company, with that person's role.**

The agent never has more access than the person it acts for. These rules apply:

- **Approvals.** Deletes and people changes wait for a person to approve them. So do tools that send messages or share data. Five or more writes in one run also wait.
- **A narrow agent door.** The MCP endpoint (Model Context Protocol, the standard that lets agents call tools) offers tools only when the owner turns agent access on. It offers no deletes and no people changes.
- **Your choice of model.** The default is a free Cloudflare model. A company owner can choose another provider, such as Claude, with the company's own key. People can use a personal key unless the owner turns that option off.

Owning the platform gives you four benefits:

1. **Your data stays in your account.** The agent works where the data already lives.
2. **You set the rules.** Roles and approvals come from your settings, not from a vendor.
3. **You pick and change the model.** A new model needs a new key, not a new contract.
4. **You build what you need.** Agents can write the apps that your workflow requires.

## What is OpenAct built for?

**OpenAct is built for teams that want custom apps they own, with agents that work inside their rules.**

OpenAct is for teams that:

- Want their business data in an account that they control.
- Need workflows that off-the-shelf SaaS does not offer.
- Want agents to work inside their own roles and approvals.
- Want to build on open source code, with coding agents or with their own developers.

## How does OpenAct compare with vibe coding platforms?

**Vibe coding platforms and OpenAct start from different places. One hosts your app for you. The other gives you a base that you own.**

A vibe coding platform turns a prompt into an app and hosts it. OpenAct is an open source base that you deploy to your own Cloudflare account. Agents then build apps on it. Both use AI agents to write code. The difference is who runs the app and who holds the data.

<div class="matrix">

| | OpenAct | Lovable | Base44 | Bolt.new | Replit |
| --- | --- | --- | --- | --- | --- |
| **What it is** | Open source base for custom apps [15] | AI app builder with managed hosting and a built-in backend [2] | AI app builder with a managed backend for data, sign-in, functions, and hosting [3] | AI app builder with Bolt Cloud for database, hosting, and domains [7] | Agent that builds apps, with Replit Deployments for hosting [14] |
| **Where the app runs** | Your Cloudflare account [15] | Lovable hosting by default. The frontend can move to another host [1] | Base44 hosting. Base44 does not support self-hosting [3][4] | Bolt hosting, at a free bolt.host address [6] | Replit Deployments [14] |
| **Where the data lives** | Your D1 database and R2 storage [15] | Lovable's built-in backend by default. It can move to managed or self-hosted Supabase [1] | Base44's managed backend and database [3][4] | A database that Bolt creates. You can connect it to Supabase [6][7] | Replit's built-in managed SQL database [11] |
| **Your code** | Full source in your own repository, open source under MPL 2.0 [15] | Git sync on all plans. ZIP download on paid plans. Database contents and files export separately [1] | ZIP and GitHub sync need the Builder plan or higher. Data exports as CSV, one table at a time [4][5] | GitHub sync and ZIP download [8][9] | ZIP download and GitHub [12] |
| **Moving off the vendor** | Nothing to move. It depends on Cloudflare services [15] | Code moves with Git sync. The editor and agent cannot be self-hosted [1] | Exported code still calls the Base44 backend [4] | Code moves by GitHub or ZIP. Data can connect to Supabase [7][8][9] | Code moves by ZIP or GitHub. A project copy does not include secrets, the database, or deployment settings [12] |
| **How you pay** | Core is free. You pay Cloudflare and your model provider. Paid apps are optional [15] | One credit balance covers building, hosting, backend, and in-app AI [2] | Monthly message credits and integration credits, by plan [5] | Tokens and token usage [10] | Credit-based billing [13] |

</div>

Hosted platforms take infrastructure work off your hands. OpenAct puts the infrastructure in your hands. Your choice depends on which of the two you need.

We took each cell from the vendor's own documentation. Plans and features change. We checked these pages on December 6, 2026. Open the linked page before you decide.

<details class="refs">
<summary>References for the table</summary>

1. Lovable Docs, "Deployment, hosting, and ownership": https://docs.lovable.dev/tips-tricks/deployment-hosting-ownership
2. Lovable Docs, "Cloud" (built-in backend and credits): https://docs.lovable.dev/features/cloud
3. Base44 Docs, "Backend features": https://docs.base44.com/developers/backend/overview/features
4. Base44 Docs, "Developer tools" (export, GitHub, self-hosting): https://docs.base44.com/documentation/building-your-app/developer-tools
5. Base44, "Pricing": https://base44.com/pricing
6. Bolt Docs, "Bolt Cloud": https://support.bolt.new/cloud/bolt-cloud
7. Bolt Docs, "Introduction" (database, hosting, Supabase): https://support.bolt.new/building/intro-bolt
8. Bolt Docs, "GitHub for version control": https://support.bolt.new/integrations/git
9. Bolt Docs, "Download a local copy of your project": https://support.bolt.new/building/using-bolt/rollback-backup
10. Bolt Docs, "Getting started" (token pricing): https://support.bolt.new/docs/getting-started
11. Replit Docs, "Connect your app to a SQL database": https://docs.replit.com/getting-started/quickstarts/database-connection
12. Replit Docs, "Projects and files": https://docs.replit.com/help/projects-and-files
13. Replit Docs, "Pricing and plans": https://docs.replit.com/help/pricing-and-plans
14. Replit Docs, "Deployment pricing" (deployment types): https://docs.replit.com/billing/deployment-pricing
15. OpenAct, repository and site: https://github.com/marketgrowth/openact and https://openact.ing

</details>

## Your take-aways

**Five points to keep from this post.**

- **Cloudflare builds security into its network.** Every server runs the same protections. The network, the compute, and the storage layers each have their own, and independent audits check them.
- **You secure your part.** Certifications cover Cloudflare's platform. You decide who gets access, what agents may do, and which model runs.
- **OpenAct Core runs in your own Cloudflare account.** Your data stays in your D1 database and R2 storage. A vendor does not hold it.
- **Agents work inside your rules.** An agent acts as one person with that person's role. Deletes, people changes, and tools that send or share wait for a person to approve them.
- **Compare where your app runs and where your data lives.** Hosted vibe coding platforms run the app and hold the data for you. OpenAct puts both in your account. Check each vendor's own page before you decide.

## Common questions

### Does OpenAct run only on Cloudflare?

Yes. OpenAct Core uses Cloudflare services such as D1, R2, and Durable Objects. It is built for Cloudflare.

### Does Cloudflare see my data?

Your data sits on Cloudflare's infrastructure, in your account. Cloudflare encrypts it at rest. You still trust Cloudflare as your infrastructure provider. Read its privacy policy and data processing addendum before you decide.

### Can an agent delete my data?

Not through the MCP endpoint, which offers no deletes. Inside the app, a delete needs a person to approve it.

### Which model do the agents use?

The default is a free Cloudflare model. Your company owner can set a different provider and key.

### Is OpenAct free?

The core is open source under the MPL 2.0 license. Paid apps and a done-for-you build service are optional. See the pricing page at [openact.ing/pricing](https://openact.ing/pricing).

## Sources

- Cloudflare blog, "500 Tbps of capacity: 16 years of scaling our global network," April 10, 2026: https://blog.cloudflare.com/500-tbps-of-capacity/
- Cloudflare blog, "A deep-dive into Cloudflare's autonomous edge DDoS protection": https://blog.cloudflare.com/deep-dive-cloudflare-autonomous-edge-ddos-protection/
- Cloudflare blog, "How Cloudflare auto-mitigated world record 3.8 Tbps DDoS attack" (Anycast): https://blog.cloudflare.com/how-cloudflare-auto-mitigated-world-record-3-8-tbps-ddos-attack/
- Cloudflare Docs, Workers security model: https://developers.cloudflare.com/workers/reference/security-model/
- Cloudflare Docs, data security for R2, D1, and Durable Objects: https://developers.cloudflare.com/r2/reference/data-security/
- Cloudflare Trust Hub and ISO certifications: https://www.cloudflare.com/trust-hub/
- Check Point Research, "When agentic glue melts," August 6, 2026: https://research.checkpoint.com/2026/when-agentic-glue-melts/
- System Thesis, reel on the 31.4 Tbps attack (Facebook): https://www.facebook.com/reel/1815708163896731
