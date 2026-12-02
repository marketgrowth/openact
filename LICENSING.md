# OpenAct licensing

This page is the one source of truth for how OpenAct is licensed. It follows one rule: all the code that MarketGrowth publishes here is under one open source license, the MPL 2.0. The paid apps are proprietary.

Effective date: December 2, 2026. This page is not legal advice. Read the license texts for the exact terms.

## The license map

| Component | License | Where it lives |
| --- | --- | --- |
| OpenAct core platform, SDK, MCP server and agent tools, public APIs, specifications, documentation | Mozilla Public License 2.0 (MPL 2.0) | This repository |
| Starter applications and examples | Mozilla Public License 2.0 (MPL 2.0) | This repository |
| Third-party UI code (shadcn/ui and Arc) | MIT, kept as it is | This repository |
| Premium applications | Proprietary | Private repository |
| Enterprise features | Proprietary | Private repository |
| Alternative core commercial license | Commercial agreement | By request |
| Brand and trademarks | Owned by MarketGrowth | Not licensed with the code |

## Which paths are in each component

The file `REUSE.toml` lists the license of every path. A test checks it. This table gives the plain version.

| Component | Paths |
| --- | --- |
| MPL 2.0 | Every path, except the third-party code below. This includes `packages/core`, `packages/ui`, `apps`, `examples`, `docs`, `directory`, `src`, `www`, `scripts` and `test` |
| Third-party code | `packages/ui/src/components` (shadcn/ui, MIT) and `packages/ui/src/arc` (Arc, MIT) keep their own licenses |

No file needs an SPDX line at the top. A file with no line is under MPL 2.0.

## What each license means for you

### MPL 2.0

- You can use, change and deploy the code, also for a business and also for money.
- You can combine the code with your own code, in any license, including proprietary.
- If you change a file that is under MPL 2.0, and you share the result with other people, you must share the changed file under MPL 2.0.
- Your own new files are yours. You pick the license.
- Running changed code as a hosted service does not, alone, make you share the changes. Sharing a copy of the code does.

### The SDK, the starter apps and the examples

- These are under MPL 2.0 too. The rules above apply to them.
- An app that you build with the SDK is your work. You pick its license. Your own files can be proprietary.
- If you copy a starter app or an example into your own repository and change its files, those changed files stay under MPL 2.0. Share a changed file when you share the code.
- New files that you add next to them are yours.

### Proprietary (premium apps and enterprise features)

- These components are not open source. They are not in the public repository.
- The OpenAct Director License 1.0 lets a licensee read and change the code of a paid app. It also lets the licensee run the app for development and testing. Production use needs a Director or Producer plan. Read [Plans](https://docs.openact.ing/plans).
- Never copy a premium or enterprise file into the public repository.

### Alternative core commercial license

You can ask MarketGrowth for a commercial agreement for the core. Use it if you cannot follow the MPL 2.0 sharing rule for changed core files. Read [Commercial license](https://github.com/marketgrowth/openact/blob/main/COMMERCIAL-LICENSE.md).

### Brand and trademarks

The names OpenAct, OpenAct Director and OpenAct Producer, and the logo, belong to MarketGrowth. No code license gives you a trademark license. Read [Trademarks](https://github.com/marketgrowth/openact/blob/main/TRADEMARKS.md).

## What did not change

- Every version that MarketGrowth released before December 2, 2026 stays under the license that it was released under. This includes the Apache License 2.0 for the SDK, the MCP tools, the specifications, the documentation, the starter apps and the examples. MarketGrowth cannot take that license back. You can keep using, changing and sharing those versions under Apache 2.0.
- Before November 30, 2026, the whole repository was under the Apache License 2.0. Those versions stay under it.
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
2. Do not add an Apache or other license to your own files. Every file that MarketGrowth writes is under MPL 2.0. Only third-party code keeps its own license, and it is listed in `REUSE.toml`.
3. Run `npm test`. The licensing test fails when a path or a `package.json` license does not match.
4. Never add a premium or enterprise file to this repository.

## Questions

Ask in a GitHub issue, or read the [commercial license page](https://github.com/marketgrowth/openact/blob/main/COMMERCIAL-LICENSE.md) for a custom agreement.
