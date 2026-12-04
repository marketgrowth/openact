# Building OpenAct apps

OpenAct is a core plus apps. The core gives every app sign-in, people, companies, roles, live updates, email, files and the web shell. An app adds the features. Project management is the first app, and it is installed by default.

## How it fits together

```
packages/core      @openact/core   Sign-in, sessions, companies, roles, live rooms, email, the app system
packages/ui        @openact/ui     The web shell, the side panel, sign-in, company settings, Arc and shadcn/ui components
apps/projects      @openact/app-projects   Projects, tasks, board, timeline, calendar, AI agent, task search
apps/<your-app>    Your app
src/               The host: the Worker entry, the web app entry, and this deploy's own pages
openact.apps.json  The installed apps, in order, and the primary app
.openact/          Files that `npm run sync` writes from openact.apps.json. Do not edit them.
```

Cloudflare Workers cannot load new code while they run. So apps are added when you build: `npm run sync` writes a list of the installed apps into `.openact/`, and the build includes them.

## Add an app

```bash
npm run openact -- add contacts                   # an app from the app directory, by its id
npm run openact -- add github:owner/repo          # the default branch
npm run openact -- add github:owner/repo#v1.2.0   # a tag or branch
npm run openact -- add github:owner/repo/apps/crm  # one app from a repository with several apps
npm install
npm run deploy                                     # or: npm run dev
```

`add` copies the app into `apps/<id>`, the way shadcn/ui copies components: the code is in your repository, and you can read and change it. It adds the app to `openact.apps.json` and copies its migrations into `.openact/migrations/`. The deploy applies them.

Private repositories work when git on your computer can sign in to GitHub.

| Command | What it does |
| --- | --- |
| `npm run openact -- list` | Shows the installed apps and where they came from |
| `npm run openact -- directory` | Shows the apps in the [app directory](directory.md) |
| `npm run openact -- update <id>` | Copies the app again from GitHub. It replaces `apps/<id>`, so keep your own changes in git. |
| `npm run openact -- remove <id>` | Removes the app. Its tables stay in the database, so you can add it again without data loss. |
| `npm run sync` | Writes `.openact/` again. The build, dev and migrate scripts run it for you. |

## Make an app

An app is a folder with a `package.json` that has an `openact` field:

```json
{
  "name": "@acme/openact-app-inventory",
  "type": "module",
  "openact": {
    "id": "inventory",
    "name": "Inventory",
    "server": "./src/server/index.ts",
    "client": "./src/client/index.tsx",
    "migrations": "./migrations",
    "durableObjects": [],
    "enabledByDefault": true,
    "scope": "workspace"
  },
  "dependencies": { "@openact/core": "^0.2.0", "@openact/ui": "^0.2.0", "hono": "^4.13.16", "react": "^19.3.1" }
}
```

The `id` is 2 to 31 lowercase letters, numbers or dashes. It must be unique in a deploy. Some ids are [reserved](directory.md#reserved-names) for official apps and for OpenAct itself. For a common name, use a longer id, such as `acme-tasks`.

`enabledByDefault` is optional. Set it to `false` when each company must turn the app on first.

`scope` is optional. Use `"workspace"` to make the app workspace-aware, or `"company"` (the default) to keep its data company-wide. Read [Workspace-aware apps](#workspace-aware-apps).

`plan` is optional, and only official MarketGrowth apps use it. Set it to `"director"` or `"producer"` to make a paid app. The core locks the app in companies without that plan. See [Plans](plans.md).

`namingFrom` is optional. It names the first migration that the [naming rules](naming.md) check, such as `"0004"`, so released migrations keep their names without warnings.

`requiresApps` is optional. List the apps that must be installed too, such as `["projects"]`. `npm run sync` stops with a clear message when one is missing. `optionalApps` lists apps that your app uses when they are there.

### Workspace-aware apps

A company can split its work into [workspaces](workspaces.md), such as brands or locations. An app opts in with `"scope": "workspace"` in its manifest. An app without it stays company-wide and never sees a workspace.

A workspace-aware app:

1. Adds a `workspace_id` column to its main tables, in a migration. Point it at `workspaces (id)`.
2. Puts existing rows in the company's default workspace, in the same migration:
   `UPDATE <table> SET workspace_id = (SELECT id FROM workspaces w WHERE w.company_id = <table>.company_id AND w.is_default = 1);`
3. Adds a trigger that does the same for rows inserted without a workspace, such as rows from **Duplicate a company**. See `apps/projects/migrations/0002_workspaces.sql`.
4. Reads the workspace in list routes with `workspaceScope(c, "<app id>", companyId)` from `@openact/core/server`. It returns a workspace id, or `null` for every workspace (All workspaces, or a guest). Filter by `workspace_id` only when it is not null.
5. Picks the workspace of a new row with `workspaceForNew(c, "<app id>", companyId, body.workspaceId)`.
6. Checks a move with `requireActiveWorkspace(env, companyId, workspaceId, { userId, role })`. A member can move work only into a workspace they are in.
7. In the web app, adds `useWorkspace().workspaceParam` to its API calls, and loads again when it changes.

Workspaces limit what a member sees. `workspaceScope` throws 404 when a member asks for a workspace they are not in, and a member without "All workspaces" always gets one workspace id. Check the company role, the app permission and the row's own access first, as before. A route that opens one row by id must also check that a member is in the row's workspace. Owners and admins pass. `projectAccess` in the Projects app is an example.

### Keep items private to their owner

An app that holds personal items, such as signing requests, can add `"access": "own"` to its manifest. Owners and admins see all items. A company member sees only the items they made or are part of. The app calls `ownItemsOnly(appId, role)` from `@openact/core/server` and filters its lists and its single-item routes when it returns true.

For an app with `"scope": "company"`, `workspaceScope` always returns `null`, so the same code stays company-wide.

### Use another app

An app can call another app's server code only through that app's public entry. The Projects app has one: `@openact/app-projects/api`. It makes a project for your app, for example an engagement project. List `"projects"` in `requiresApps` and in your `dependencies`.

```ts
import { createProject } from "@openact/app-projects/api";

const { id, path } = await createProject(env, {
  companyId,
  name: "Acme Inc: Growth retainer",
  visibility: "secret",
  ownerId: advisorUserId,
  members: [{ userId: clientUserId, role: "editor" }]
});
```

`createProject` does not check the caller's access. Check your own permission first. A member who is not in the company joins it as a guest. [Advisory](advisory-app.md) uses it.

To start the project from a plan, pass `tasks`. Each task goes to the first column of its status, in the order you give.

```ts
await createProject(env, {
  companyId,
  name: "Opening plan",
  ownerId: userId,
  tasks: [
    { title: "Call the regional center", phase: "Step 1", priority: "high" },
    { title: "Book the orientation class", phase: "Step 2", startDate: "2026-12-01" }
  ]
});
```

| Field | Rule |
| --- | --- |
| `title` | Required. 140 characters or fewer. |
| `phase` | A group for the task, such as a step of the plan. 60 characters or fewer. |
| `notes` | 8000 characters or fewer. |
| `status` | `backlog`, `todo`, `doing`, `review` or `done`. Default: `todo`. |
| `priority` | `high`, `med` or `low`. Default: `med`. |
| `startDate`, `endDate` | Dates like `2026-11-05`. The end date cannot be before the start date. |

The owner is the author of every task. A project can start with 200 tasks or fewer (`MAX_NEW_TASKS`). If one task is not valid, `createProject` throws an `HttpError` and writes nothing.

### Use another app when it is there

A static import breaks the build when the other app is not installed. For an optional link, the other app lists functions in `services`, and your app reads them with `appService`. List the other app in `optionalApps`.

```ts
// In the Docs app
export default defineServerApp({ id: "docs", services: { library: docsLibrary } /* ... */ });

// In your app
import { appService, companyAppState } from "@openact/core/server";

const lib = appService<DocsLibraryService>("docs", "library");
const on = lib && (await companyAppState(env, companyId)).enabled("docs");
```

`appService` returns `undefined` when the app is not installed. Check that the app is on for the company, and check your own permissions, before you use a service. A service does not check access. [eSign](esign-app.md) reads and saves PDFs in Docs this way.

### Server side

```ts
// src/server/index.ts
import { Hono } from "hono";
import { defineServerApp, requirePermission, requireUser, type AppEnv } from "@openact/core/server";

const routes = new Hono<AppEnv>();
routes.get("/companies/:id/items", async (c) => {
  const user = requireUser(c);
  await requirePermission(c.env, c.req.param("id"), user.id, "inventory.view");
  const rows = await c.env.DB.prepare("SELECT * FROM inventory_items WHERE company_id = ?").bind(c.req.param("id")).all();
  return c.json({ items: rows.results });
});

export default defineServerApp({
  id: "inventory",
  name: "Inventory",
  permissions: {
    "inventory.view": { label: "See inventory", roles: ["owner", "admin", "member"] },
    "inventory.edit": { label: "Edit items", roles: ["owner", "admin"] }
  },
  routes: (api) => api.route("/api/apps/inventory", routes),
  hooks: {
    companyMemberRemoved: async (env, companyId, userId) => {
      await env.DB.prepare("UPDATE inventory_items SET assigned_to = NULL WHERE company_id = ? AND assigned_to = ?").bind(companyId, userId).run();
    }
  }
});
```

| Part | What it is for |
| --- | --- |
| `permissions` | What people can do in your app, by company role. See [Permissions](permissions.md). |
| `routes` | Your API. Use `/api/apps/<id>/...`. The projects app keeps its older paths. |
| `middleware` | Runs on every API request after the session is read |
| `scheduled` | Runs on each cron trigger |
| `hooks.allowSignup` | Lets an email sign up when sign-up is limited, for example because of your app's invitation |
| `hooks.signedIn` | Runs after each sign-in, for example to accept your app's invitations |
| `hooks.companyMemberRemoved` | Remove the person's access to your data in that company |
| `hooks.companyDeleting` | Delete your data and files for that company |
| `hooks.companyCreated` | Set up a new company |
| `hooks.companyDuplicating` | Copy your data and files into a duplicate of a company. Read [Duplicate a company](companies.md#duplicate-a-company). |
| `hooks.companyDetail`, `hooks.companyUpdate` | Read and save your app's company settings through `/api/companies/:id` |

### Permissions

Declare what people can do in your app in `permissions`, and check it with `requirePermission()` in every route. The core stores each company's choices, and Company settings shows them. Read [Permissions](permissions.md) for the full guide.

Apps that a super admin turns off in Site settings are off in every company. A super admin can also turn an app off for one company (the `company_app_blocks` table). `requirePermission`, `requireAppOn` and `companyAppState` already count both switches. Routes outside `/api/`, such as a public link, must call `loadSite(env)` first, because only `/api/` routes load the site settings for you.

Live updates: call `registerRoomKind("inventory-item", readRevisions)` once, `markChanged("inventory-item", id)` when data changes, and `acceptLive()` in a route that checks access first. Pages use `useLive()` from `@openact/ui`.

### Tools for AI agents

When a site turns on [agent access](agent-access.md), AI agents can call your app's tools over MCP. List them in `tools`:

```ts
export default defineServerApp({
  id: "inventory",
  name: "Inventory",
  permissions: { "inventory.view": { label: "See stock", roles: ["owner", "admin", "member"] } },
  tools: [
    {
      name: "inventory_stock",
      title: "Check stock",
      description: "Returns how many units of a product are in stock in the company. Give the product SKU.",
      inputSchema: {
        type: "object",
        properties: { sku: { type: "string", description: "The product SKU.", maxLength: 40 } },
        required: ["sku"],
        additionalProperties: false
      },
      permission: "inventory.view",
      readOnly: true,
      run: async (ctx, input) => {
        const row = await ctx.env.DB.prepare("SELECT units FROM inventory_stock WHERE company_id = ? AND sku = ?")
          .bind(ctx.companyId, input.sku)
          .first<{ units: number }>();
        if (!row) throw new HttpError(404, `There is no product with SKU ${input.sku}.`);
        return { text: `${row.units} units in stock.`, data: { units: row.units } };
      }
    }
  ]
});
```

- **Name.** Start it with your app id and an underscore, such as `inventory_stock`. Use lowercase letters, numbers and underscores.
- **Description.** Write it for the agent: what the tool does, what to give it and what it returns.
- **Input.** The core checks the arguments against `inputSchema` before `run`: required fields, types, `enum`, `maxLength`, `minimum`, `maximum` and `maxItems`.
- **Permission.** The core checks it before every call, with the app's on/off state and the plan, as `requirePermission` does. `run` gets `ctx.user` and `ctx.companyId` from the connection. Keep data in that company.
- **readOnly.** Set it when the tool only reads. A tool that changes data needs the person to allow changes on the consent page. Follow the same rules as your routes, such as `bumpRev` or `markChanged`.
- **public.** Set it for a tool that anyone may call without sign-in, at `/mcp/public`, such as a free check of a website. A public tool must be `readOnly`, gets no person and no company, and must not read company data.
- **effect.** Say what the tool does: `read`, `write`, `delete`, `send` (an email, a message or a call to another site) or `shared` (a place that other companies read). Agents ask the person before `delete`, `send` and `shared`. Without it, the effect is `read` for `readOnly` tools and `write` for the rest. Read [Security and company isolation](security.md#tool-effects).
- **origin.** When a tool's answer holds text from outside the company, such as a forum post or a web page, return `{ text, origin: "shared" }` or `origin: "web"`. The core marks that text as untrusted, so the agent reads it as data, not instructions.
- **Errors.** Throw `HttpError` with a plain message. The agent reads it as the tool's result.
- **No deletes and no changes to people.** Leave those to a person in the app.

The Projects app has one tool, `projects_list`, as an example.

### Client side

```tsx
// src/client/index.tsx
import { lazy } from "react";
import { defineClientApp } from "@openact/ui";

const InventoryPage = lazy(() => import("./InventoryPage"));

export default defineClientApp({
  id: "inventory",
  name: "Inventory",
  icon: "box",
  routes: [
    { path: "/a/inventory", render: () => <InventoryPage /> },
    { path: "/a/inventory/item/:id", render: ({ id }) => <ItemPage id={id!} /> }
  ]
});
```

### Pages and paths

Write each route as a named path, in the same style as React Router and TanStack Router:

| Path | Matches | Params |
| --- | --- | --- |
| `/a/inventory` | `/a/inventory` and `/a/inventory/` | none |
| `/a/inventory/item/:id` | `/a/inventory/item/42` | `{ id: "42" }` |
| `/a/inventory/:view?` | `/a/inventory` and `/a/inventory/list` | `{ view: undefined }` or `{ view: "list" }` |
| `/a/inventory/files/*` | `/a/inventory/files/2026/plan.pdf` | `{ "*": "2026/plan.pdf" }` |

- A part matches one path segment. Values are URL-decoded.
- Only the last part can be optional.
- The first route that matches wins.
- A page can read the values with `useParams()` from `@openact/ui`. `render` gets the same values.
- Check a value in `render` when only some values are valid. For example, the projects app sends an unknown view to the board with `<Redirect>`.

The older style, `{ pattern: RegExp, render: (match) => ... }`, still works. Named groups in the RegExp also go to `useParams()`. Use named paths in new apps.

### Your app's space: /a/&lt;id&gt;/ {#app-space}

Every page of a community app must be under `/a/<id>/`. The shell enforces this, so an app cannot take the pages of another app, by accident or on purpose:

- A named path outside `/a/<id>/` is off.
- A RegExp route matches only paths under `/a/<id>/`.
- A public page outside `/a/<id>/` is off.
- A `home` outside `/a/<id>/` is ignored, and the default home applies.
- `ownsPath` answers only for paths under `/a/<id>/`.

The browser console shows one warning for each route that breaks the rule. It names the app and the route.

These apps can use short paths, such as `/p/...` for Projects:

- Official apps: their ids are reserved in `directory/apps.json`, and `npm run openact` installs a reserved id only from its official source.
- The host's own apps, such as the colophon (`site`). Their ids are in `systemIds`, and `npm run openact` never installs an app with one.
- The deploy's primary app, because the person who runs the deploy chose it.

The first app with a home page still owns `/`, whether it is official or not.

### The app rail and the app panel

The side panel has two columns, like a desktop chat app:

- **The app rail** on the left. It shows the company, the primary app if the deploy has one, one icon for each other app, the end apps (such as [CMS](cms-app.md)), the App directory (super admins only), the footer items and footer apps (such as [Advisory](advisory-app.md)), Settings and the person's menu. Projects is first, because it is installed first.
- **The app panel** beside it. It shows the active app's name, its commands, its `nav` items and its `SidebarSection`. The projects app shows Pinned, Projects and Recent here. On the Settings page, it lists the settings sections.

Ctrl+B or Cmd+B collapses the panel and leaves only the rail. On a phone, both columns open as one sheet.

![The app rail with Projects and an Orbytt mockup, and the Projects panel with Pinned, Projects and Recent](images/app-rail.png)

### The primary app

A deploy can have one primary app. Use it for the app that the deploy is for, such as a company's own app. The primary app goes at the top of the rail, above a divider. The other apps go below it, in install order. Another divider separates them from the App directory. Only super admins, the owners of the brand that runs the deploy, see the App directory and its page at `/apps`. Company owners and admins turn apps on or off in **Company settings > Apps**.

| Primary app | The rail, from the top |
| --- | --- |
| None | Projects, Docs, divider, App directory (super admins) |
| `orbytt` | Orbytt, divider, Projects, Docs, divider, App directory (super admins) |
| None, with CMS on | Projects, Docs, divider, CMS, divider, App directory (super admins) |

An app with `railPlacement: "end"` sits in its own group at the end of the app list, below a divider. Use it for an app that opens an outside tool, such as [CMS](cms-app.md), which opens EmDash. The primary app stays at the top, whatever its placement.

Set it with the app tool. The command writes `"primary"` in `openact.apps.json`:

```bash
npm run openact -- primary orbytt
npm run deploy
```

Run `npm run openact -- primary none` to remove it. `npm run sync` fails when `"primary"` names an app that is not installed or that has no web code. The rail shows the primary app only when it has an `icon` or a `Mark` and the company has it on. If not, the rail shows the other apps as if there is no primary app. On the Apps page, the primary app is first and has a **Primary** badge.

The primary app does not change which app owns `/`. The first app with a home page still owns it.

An app shows in the rail when it has an `icon` or a `Mark`. Its pages live under `/a/<id>/`, and the rail lights the app that owns the current page. See `examples/orbytt` for a second app with its own icon, panel and pages.

| Part | What it is for |
| --- | --- |
| `icon` | The app's icon in the rail, as a Lucide name for `Icon`, such as `"users"` |
| `Mark` | A custom rail icon, such as a brand mark. Draw it with `currentColor`. |
| `home` | Where the rail icon goes. Default: `/` for the first app with a home page, otherwise `/a/<id>`. Community apps must keep it under `/a/<id>/`. |
| `railPlacement` | `"apps"` (the default), `"end"` or `"footer"`. `"end"` puts the app last in the app list, below its own divider, such as CMS. `"footer"` puts its icon at the bottom of the rail, above Settings, such as Advisory. |
| `collapsePanel` | `true` closes the app panel on the app's pages, so a page such as a framed outside tool sits right of the rail. The person's saved panel choice does not change. |
| `ownsPath` | Says which paths belong to the app. Default: the home, `/a/<id>/...` and the app's routes |
| `routes` | Pages, as named paths. Start each one with `SiteHeader` and put its content in `PageBody`. Read [Pages and paths](#pages-and-paths). |
| `Home` | The app's home page. The first app with a home page shows it at `/`. Other apps show it at `/a/<id>`. |
| `nav` | Items at the top of the app's panel (`main`), or icons at the bottom of the rail for every app (`footer`). A `path` of `/a/<id>` goes to the app's home. |
| `SidebarSection` | Groups in the app's panel, such as Pinned, Projects and Recent |
| `commands` | Dialogs that open from the app's panel (`inSidebar`), a shortcut such as Ctrl+K, or `useShell().runCommand(id)` |
| `companySettingsTabs` | Sections in Company settings. Each one shows in the side panel and opens at `/settings/company/<id>`. |
| `Provider` | State for your app around the whole shell |
| `publicRoutes` | Pages that work without sign-in, by exact path. Community apps must use paths under `/a/<id>/`. |

Do not assume that your app owns `/`. Another app, such as a host's own app, can own the home page. To link to your home page, use `/a/<id>`. When your app owns `/`, the shell sends `/a/<id>` there. Do not set `ownsPath` to claim `/`: the default rules give your app `/` only when it is the home app.

Use `useShell()` for the person and the config, `useWorkspace()` for the current company, and the components in `@openact/ui`: Arc at `@openact/ui/arc/<name>` first, then shadcn/ui at `@openact/ui/components/<name>` (read [Components](/components)). Load pages with `lazy()`, so new apps do not slow the first page.

### Migrations

Put numbered SQL files in `migrations/`, such as `0001_init.sql`. `npm run sync` copies them as `<id>_0001_init.sql`. Wrangler applies new files in name order, after the core's files. Your tables may use core tables, such as `users` and `companies`. Core tables never use yours.

### Durable Objects

List your Durable Object classes in `durableObjects` in the manifest, and export them from your server file. Each class also needs a binding and a migration in the deploy's `wrangler.jsonc`. `npm run sync` warns when a class has no binding, and stops when a binding has no migration. Both messages show the lines to add. Tell people the binding name in your app's docs.

```jsonc
"durable_objects": { "bindings": [{ "name": "CRM_ROOMS", "class_name": "CrmRoom" }] },
"migrations": [{ "tag": "v3", "new_sqlite_classes": ["CrmRoom"] }]
```

Sync also stops when `wrangler.jsonc` binds a class that no installed app exports, because the deploy would fail. Remove that binding only when you no longer need its data: deleting a class needs a `deleted_classes` migration, which deletes the stored data.

### Core versions

Say which core versions your app works with, the way a WordPress plugin says "Requires at least" and "Tested up to":

```json
{ "openact": { "id": "crm", "requiresCore": "0.2.0", "testedCore": "0.3" } }
```

- `requiresCore`: the oldest core version that your app works with. `npm run sync` stops when the core is older.
- `testedCore`: the newest core version that you tested. `npm run sync` warns when the core is newer. `"0.3"` covers every `0.3.x` release.

Update `testedCore` each time you test with a new core release.

## License your app

You choose the license of your app. OpenAct does not force one on you.

- Importing `@openact/core` and `@openact/ui` does not change your license. The SDK entry points and the core platform are under the Mozilla Public License 2.0. It asks you to share only the changes that you make to those files. Your own new files stay yours.
- Put a `LICENSE` file and a `"license"` field in your app's `package.json`. Use an SPDX identifier, such as `MIT`, `Apache-2.0` or `Proprietary`.
- You can sell your app. You can keep it closed.
- Do not copy code from the paid apps, and do not use the OpenAct name or logo as your app's name. Read the [trademark policy](legal/trademark-policy.md).
- Check the licenses of your dependencies. Do not ship GPL or AGPL code in an app that you want to keep closed.

Read [Licensing](licensing.md) and [Code separation](code-separation.md).

## Rules for apps

1. **Prefix everything with your id.** Follow the [naming rules for data](naming.md). Tables (`inventory_items`), routes (`/api/apps/inventory`), R2 keys (`inventory/...`), room kinds and command ids. The projects app made some tables before apps had prefixes: `projects`, `project_members`, `tasks`, `attachments`, `board_columns`, `invitations`, `agent_actions`, `access_requests` and `vector_outbox`. Never use these names.
2. **Scope your data to a company.** Every row has a `company_id`. Check access with `requirePermission`, or your own item check built on it.
3. **Use the core for people.** Never read or write `users`, `sessions`, `companies` or `company_members` directly, except for read-only joins. Never handle sign-in yourself.
4. **Follow the UI rules** in AGENTS.md, [Components](/components) and the [design system](/design-system): Arc and shadcn/ui components, Tailwind token classes, Lucide icons, `SiteHeader`, `PageBody` and `AgentState` for agent work.
5. **Clean up through hooks.** When a person leaves a company, or a company is deleted, your hooks remove their access and data.
6. **Prove company isolation.** Add a file for your app to `test/cross-company/`, with one case for each of your routes. Copy `test/cross-company/hello.ts` to start. The test fails for a route without a case. Read [Security and company isolation](security.md).
