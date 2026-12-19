# Decision models

A decision model answers typed questions about a piece of text and returns a probability for each allowed answer. It never writes prose. Apps use one for fast judgments, such as whether a message is about the current project, so the app does not pay a language model to write a sentence that code then has to parse.

OpenAct supports two. **Clef is the default**, because it runs on the Workers AI binding that every OpenAct deploy already has. Nobody brings a key, so the judgment checks work on a fresh deploy and in every company on it. The requests bill the Cloudflare account that runs the deploy, and they go through your AI Gateway when `AI_GATEWAY_ID` is set, so your spend limits apply.

| | Clef (default) | Jev |
| --- | --- | --- |
| Maker | Cloudflare | TypeSafe |
| Model ids | `@cf/cloudflare/clef`, `@cf/cloudflare/clef-flash`, `@cf/cloudflare/clef-omni` | `jev-1.14.0`, `jev-1.16.0` |
| Runs on | Workers AI, on your own Cloudflare account | The TypeSafe API |
| Key | None, unless you want to bill another account | A TypeSafe key, always |
| Weights | Apache 2.0, so you can self-host | Closed |

Both take the same request, so an app writes its questions once and either model answers them. Only the transport differs.

The default model is Clef, not the cheaper Clef-flash. A scope check decides whether a request is out of scope, and Cloudflare's own figures put Clef-flash at 66.8 on CLINC150 with its out-of-scope class, against 97.4 for Clef. The figures are the vendor's own, so measure your own traffic. Clef-flash is one setting away if you want the lower cost.

## Judgments from the model, decisions in code

The model makes the judgments. Your code makes the decision, in a truth table you can read and test. A question such as "Should this ticket be escalated?" is at the wrong layer: break it into the judgments it rests on, and write the rule in code.

The projects app follows this. Its questions and thresholds are in `apps/projects/src/server/agent/scope-jev.ts`, and the truth table is `decideScope()` in the same file. A failed call is never read as an answer: the request goes to the agent instead.

## Which model runs

Three places can set it. The first one that is set wins.

1. **The company**, in Company settings, under AI provider, in Other services. A company owner sets it, because the choice decides which service the company pays for.
2. **The site**, in Site settings, under AI, in Other services. A super admin sets it. Every company that has not chosen follows it.
3. **The deploy**, from `DECISION_PROVIDER` and `DECISION_MODEL`. With neither set, the default is Clef `@cf/cloudflare/clef`.

A company that chooses "Default" follows the site again. A site that chooses "Default" follows the deploy again.

## Which key runs

The key follows the same order as every other service key: the company's own key, then the key of its partner for a client company, then the deploy's key. Read [Partner domains](partners.md).

- **Jev** needs a key. Without one, the app falls back to a small language model for the same check.
- **Clef** needs none. With no company key, it runs on the Workers AI binding of this deploy, so a fresh deploy gets typed judgments with nothing to set up. A company that wants its own Cloudflare account billed adds a Cloudflare API token and its account id in Company settings. Both are needed: a token for an account we do not know cannot be used.

Keys are encrypted with AES-GCM, bound to the company id. They never go back to the web app, and only their last four characters show.

## Thresholds do not carry over

A threshold set for one model does not work for another. Two models can both be right about a request and still put the probability in different places, so a cutoff set for one reads the other wrong.

The thresholds in `THRESHOLDS` in `scope-jev.ts` were set for Jev. Clef starts with the same pair, because an unsettled answer sends the request to the agent, which is the safe direction. Measure them on your own data before you trust them, and change only that map.

When you switch a company or a site to a different decision model, check the activity log of a few real requests. The log records which model decided.

## Settings for a deploy

| Setting | Default | What it does |
| --- | --- | --- |
| `DECISION_PROVIDER` | `cloudflare` | `cloudflare` for Clef, or `typesafe` for Jev |
| `DECISION_MODEL` | the first model of the provider | A versioned model id, such as `@cf/cloudflare/clef` or `jev-1.14.0` |
| `TYPESAFE_API_KEY` | (secret, empty) | Turns on Jev for a deploy. A company key replaces it. |
| `TYPESAFE_BASE_URL` | `https://api.typesafe.ai` | Another URL for the TypeSafe API, such as a gateway |

`TYPESAFE_MODEL` still works for Jev, and `DECISION_MODEL` replaces it.

## For app builders

Ask the core which model to call, and send the same request either way:

```ts
import { decisionModel } from "@openact/core/server";

const picked = await decisionModel(env, companyId);
if (!picked) {
  // No decision model can run for this company. Fall back, or skip the check.
  // Never read "no model" as a "no" answer.
}
```

`decisionModel()` returns the provider, the model id, the key to send and the Cloudflare account id, or null when the chosen model cannot run. Null happens when Jev is chosen with no key anywhere, or when a partner brings its own AI and has not added one.
