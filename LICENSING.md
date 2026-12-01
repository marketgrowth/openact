# OpenAct licensing

This page is the one source of truth for how OpenAct is licensed. It follows one rule: open source where openness helps adoption, proprietary where MarketGrowth sells the work.

Effective date: November 30, 2026. This page is not legal advice. Read the license texts for the exact terms.

## The license map

| Component | License | Where it lives |
| --- | --- | --- |
| OpenAct core platform | Mozilla Public License 2.0 (MPL 2.0) | This repository |
| Developer SDK | Apache License 2.0 | This repository |
| MCP server and agent integration tools | Apache License 2.0 | This repository |
| Public APIs and specifications | Apache License 2.0 | This repository |
| Starter applications | Apache License 2.0 | This repository |
| Premium applications | Proprietary | Private repository |
| Enterprise features | Proprietary | Private repository |
| Alternative core commercial license | Commercial agreement | By request |
| Brand and trademarks | Owned by MarketGrowth | Not licensed with the code |

## Which paths are in each component

The file `REUSE.toml` lists the license of every path. A test checks it. This table gives the plain version.

| Component | Paths |
| --- | --- |
| Core platform | `packages/core` (server, migrations and plan rules), `packages/ui` (shell, theme, hooks and helpers), `src`, `www`, `scripts/license.mjs`, `test`, and every file that has no other license |
| Developer SDK | The public entry points of `@openact/core` and `@openact/ui`: `packages/core/src/shared` (types, permissions, access, AI, AG-UI and agent safety), `packages/core/src/server` (`index.ts`, `apps.ts`, `util.ts`, `env.ts`), `packages/ui/src` (`index.ts`, `apps.tsx`, `api.ts`, `app-paths.ts`, `settings-paths.ts`), and the tools `scripts/openact.mjs`, `scripts/arc.mjs`, `scripts/design.mjs`, `scripts/design-lib.mjs` |
| MCP server and agent tools | `packages/core/src/server` (`mcp-rpc.ts`, `oauth-rules.ts`, `agents.ts`, `agent-grants.ts`) |
| Public APIs and specifications | `docs`, `directory`, `packages/ui/promptbook.json`, `packages/ui/arc.json` |
| Starter applications | `apps/projects`, `apps/library`, `apps/workspent`, `apps/cms`, `examples` |
| Third-party code | `packages/ui/src/components` (shadcn/ui, MIT) and `packages/ui/src/arc` (Arc, MIT) keep their own licenses |

Each Apache file in a folder that is mostly MPL has a line at the top: `SPDX-License-Identifier: Apache-2.0`.

## What each license means for you

### MPL 2.0 (core platform)

- You can use, change and deploy the core, also for a business and also for money.
- You can combine the core with your own code, in any license, including proprietary.
- If you change a file that is under MPL 2.0, and you share the result with other people, you must share the changed file under MPL 2.0.
- Your own new files are yours. You pick the license.
- Running a changed core as a hosted service does not, alone, make you share the changes. Sharing a copy of the code does.

### Apache 2.0 (SDK, MCP tools, specifications, starter apps)

- You can use, change, share and sell the code, including in proprietary products.
- Keep the copyright notice and the license text.
- Apache 2.0 includes a patent license from each contributor.
- An app that you build with the SDK is your work. You pick its license. You can sell it.

### Proprietary (premium apps and enterprise features)

- These components are not open source. They are not in the public repository.
- The OpenAct Director License 1.0 lets a licensee read and change the code of a paid app. It also lets the licensee run the app for development and testing. Production use needs a Director or Producer plan. Read [Plans](https://docs.openact.ing/plans).
- Never copy a premium or enterprise file into the public repository.

### Alternative core commercial license

You can ask MarketGrowth for a commercial agreement for the core. Use it if you cannot follow the MPL 2.0 sharing rule for changed core files. Read [Commercial license](https://github.com/marketgrowth/openact/blob/main/COMMERCIAL-LICENSE.md).

### Brand and trademarks

The names OpenAct, OpenAct Director and OpenAct Producer, and the logo, belong to MarketGrowth. No code license gives you a trademark license. Read [Trademarks](https://github.com/marketgrowth/openact/blob/main/TRADEMARKS.md).

## What did not change

- Every version that MarketGrowth released before November 30, 2026 stays under the Apache License 2.0. This includes the whole repository at that time. MarketGrowth cannot take that license back. You can keep using, changing and sharing those versions under Apache 2.0.
- Docs versions released before November 10, 2026 stay under the Apache License 2.0.
- Third-party code keeps its own license. See `NOTICE`.
- Your apps and your data are yours.

## Governance

MarketGrowth keeps the core and the product open and sellable with these five practices.

| Practice | What it does | Where to read |
| --- | --- | --- |
| Contributor License Agreement | Each outside contributor grants the right to relicense their contribution | [CLA](https://github.com/marketgrowth/openact/blob/main/CLA.md) |
| IP assignment agreements | Employees and contractors assign work to the company | [Template](https://github.com/marketgrowth/openact/blob/main/legal/ip-assignment-template.md) |
| Software Bill of Materials | A list of third-party dependencies and their licenses | [SBOM](https://docs.openact.ing/sbom) |
| Trademark protection | The brand stays apart from the code license | [Trademarks](https://github.com/marketgrowth/openact/blob/main/TRADEMARKS.md) |
| Clear code separation | A fixed boundary between open source and proprietary code | [Code separation](https://docs.openact.ing/code-separation) |

## How to add a file or an app

1. Put the file in the folder of its component. The folder sets the license.
2. If the path is new, add it to `REUSE.toml` in the same pull request.
3. Run `npm test`. The licensing test fails when a path or a `package.json` license does not match.
4. Never add a premium or enterprise file to this repository.

## Questions

Ask in a GitHub issue, or read the [commercial license page](https://github.com/marketgrowth/openact/blob/main/COMMERCIAL-LICENSE.md) for a custom agreement.
