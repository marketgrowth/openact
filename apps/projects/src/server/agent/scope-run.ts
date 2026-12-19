import type { Env } from "../env";
import { clefSelector } from "@openact/core/shared";
import type { DecisionRun } from "../util";
import { runModel, type AiSetup } from "./model";
import { devScriptedScope, parseScopeDecision, scopePrompt, type ScopeDecision, type ScopeInput } from "./scope";
import { THRESHOLDS, buildJevRequest, decideScope, type JevAnswers, type JevRequest } from "./scope-jev";

/*
 * Runs the scope check with the best decider that is set up:
 *   1. A decision model, when one can run for this company. Typed answers, fast and low cost.
 *      Clef (Cloudflare) is the default and needs no key: it runs on this deploy's own Workers AI binding, so a
 *      fresh deploy gets typed judgments with nothing to set up.
 *      Jev (TypeSafe) needs a key: the company's, its partner's, or the TYPESAFE_API_KEY secret.
 *      Which one runs comes from decisionModel() in the core: the company's choice, then the site's, then the deploy's.
 *   2. dev-scripted, for local tests without AI.
 *   3. A small language model through AI Gateway (AI_SCOPE_MODEL).
 * Any failure passes the request to the agent. A failed check never blocks work.
 */

export interface ScopeResult {
  decision: ScopeDecision;
  /** What decided, for the activity log: a versioned model id, "llm", "dev-scripted" or "failed". */
  decider: string;
}

const PASS: ScopeDecision = { route: "project", topic: "" };
const TIMEOUT_MS = 3000;

export function scopeDecider(decision: DecisionRun | null, setup: AiSetup): "decision" | "dev-scripted" | "llm" {
  if (decision) return "decision";
  return setup.provider === "dev-scripted" ? "dev-scripted" : "llm";
}

/** Jev, over the TypeSafe HTTP API. The key bills whoever owns it. */
async function runJev(env: Env, decision: DecisionRun, request: JevRequest): Promise<JevAnswers> {
  const base = (env.TYPESAFE_BASE_URL || "https://api.typesafe.ai").replace(/\/+$/, "");
  const res = await fetch(`${base}/v1/systemone`, {
    method: "POST",
    headers: { authorization: `Bearer ${decision.key}`, "content-type": "application/json" },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  const requestId = res.headers.get("x-typesafe-request-id") ?? "none";
  if (!res.ok) {
    // An error is not an answer. Never read a failed call as "no".
    throw new Error(`TypeSafe returned ${res.status} (request ${requestId}): ${(await res.text().catch(() => "")).slice(0, 300)}`);
  }
  const body = (await res.json()) as { answers?: JevAnswers };
  if (!body.answers || typeof body.answers !== "object") throw new Error(`TypeSafe returned no answers (request ${requestId}).`);
  return body.answers;
}

/**
 * Clef, on Workers AI. The request body is the same, plus the model selector that Workers AI expects.
 * With no company key, the AI binding runs it on this deploy's account. With a company key and account id,
 * it runs on that company's account over the REST API, so the company pays for its own requests.
 */
async function runClef(env: Env, decision: DecisionRun, request: JevRequest): Promise<JevAnswers> {
  const body = { ...request, model: clefSelector(decision.model) };
  if (decision.key && decision.accountId) {
    const url = `https://api.cloudflare.com/client/v4/accounts/${decision.accountId}/ai/run/${decision.model}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${decision.key}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    if (!res.ok) throw new Error(`Workers AI returned ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
    const out = (await res.json()) as { result?: { answers?: JevAnswers }; errors?: unknown };
    if (!out.result?.answers) throw new Error(`Workers AI returned no answers: ${JSON.stringify(out.errors ?? {}).slice(0, 300)}`);
    return out.result.answers;
  }
  const out = (await env.AI.run(decision.model as Parameters<Ai["run"]>[0], body as never, {
    gateway: env.AI_GATEWAY_ID ? { id: env.AI_GATEWAY_ID } : undefined
  })) as unknown as { answers?: JevAnswers };
  if (!out?.answers || typeof out.answers !== "object") throw new Error("Workers AI returned no answers.");
  return out.answers;
}

async function runLlm(env: Env, setup: AiSetup, input: ScopeInput): Promise<ScopeResult> {
  const out = await runModel(env, setup, scopePrompt(input), [], 120, "scope");
  return { decision: parseScopeDecision(out.text, input.otherProjects), decider: "llm" };
}

/** Runs the chosen decision model and reads its answers through the truth table for that model's thresholds. */
async function runDecision(env: Env, decision: DecisionRun, input: ScopeInput): Promise<ScopeResult> {
  const { request, options } = buildJevRequest(input, decision.model);
  const answers = decision.provider === "typesafe" ? await runJev(env, decision, request) : await runClef(env, decision, request);
  return { decision: decideScope(answers, options, THRESHOLDS[decision.provider]), decider: decision.model };
}

export async function checkScope(env: Env, setup: AiSetup, input: ScopeInput, decision: DecisionRun | null = null): Promise<ScopeResult> {
  const kind = scopeDecider(decision, setup);
  if (kind === "dev-scripted") return { decision: devScriptedScope(input.message, input.otherProjects), decider: "dev-scripted" };
  try {
    return kind === "decision" && decision ? await runDecision(env, decision, input) : await runLlm(env, setup, input);
  } catch (err) {
    console.warn("[openact] The scope check failed, so the request went to the agent:", err);
    return { decision: PASS, decider: "failed" };
  }
}
