import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DECISION_MODELS,
  DECISION_PROVIDERS,
  clefSelector,
  decisionModelLabel,
  decisionProviderOf,
  isDecisionModel,
  isDecisionProvider
} from "../packages/core/src/shared/ai.ts";
import { THRESHOLDS, buildJevRequest, decideScope, projectOptions } from "../apps/projects/src/server/agent/scope-jev.ts";
import { decisionModel } from "../packages/core/src/server/decision.ts";
import { makeDeploy } from "./harness/deploy.ts";

/*
 * Decision models: Jev (TypeSafe) and Clef (Cloudflare).
 * The order for each request is the company's choice, then the site's choice, then the deploy default.
 */

test("only listed providers and their own models are accepted", () => {
  assert.equal(isDecisionProvider("typesafe"), true);
  assert.equal(isDecisionProvider("cloudflare"), true);
  assert.equal(isDecisionProvider("anthropic"), false);
  assert.equal(isDecisionModel("typesafe", "jev-1.14.0"), true);
  // A model belongs to one provider. A pair from two providers is refused.
  assert.equal(isDecisionModel("typesafe", "@cf/cloudflare/clef"), false);
  assert.equal(isDecisionModel("cloudflare", "jev-1.14.0"), false);
  assert.equal(decisionProviderOf("@cf/cloudflare/clef-flash"), "cloudflare");
  assert.equal(decisionProviderOf("jev-1.16.0"), "typesafe");
  assert.equal(decisionProviderOf("made-up"), null);
});

test("every provider lists at least one model, and no id is listed twice", () => {
  const seen = new Set<string>();
  for (const p of DECISION_PROVIDERS) {
    assert.ok(DECISION_MODELS[p].length > 0, `${p} lists no model`);
    for (const m of DECISION_MODELS[p]) {
      assert.equal(seen.has(m.id), false, `${m.id} is listed twice`);
      seen.add(m.id);
      assert.ok(m.label && m.help, `${m.id} needs a label and help text`);
    }
  }
});

test("Workers AI gets the short model selector in the body", () => {
  assert.equal(clefSelector("@cf/cloudflare/clef-flash"), "clef-flash");
  assert.equal(clefSelector("@cf/cloudflare/clef"), "clef");
  assert.equal(clefSelector("jev-1.14.0"), "jev-1.14.0");
  assert.equal(decisionModelLabel("@cf/cloudflare/clef-omni"), "Clef-omni");
});

test("both models answer the same questions, so the request only changes its model id", () => {
  const input = {
    projectName: "Website relaunch",
    projectDescription: "",
    columns: [],
    taskTitles: [],
    otherProjects: [],
    lastReply: "",
    message: "Move the late tasks to next week"
  };
  const jev = buildJevRequest(input, "jev-1.14.0").request;
  const clef = buildJevRequest(input, "@cf/cloudflare/clef-flash").request;
  assert.deepEqual(Object.keys(jev.questions), Object.keys(clef.questions));
  assert.deepEqual(jev.state, clef.state);
  assert.equal(clef.model, "@cf/cloudflare/clef-flash");
});

test("the default model keeps a wider unsettled band, because its thresholds are not measured yet", () => {
  assert.ok(THRESHOLDS.cloudflare.no < THRESHOLDS.typesafe.no, "A lower no cutoff makes a wrong decline harder to reach.");
  const options = projectOptions([]);
  // An answer that Jev's cutoff would call off topic goes to the agent under Clef's cutoff instead.
  const answers = { about_current_project: { type: "noul", noul: 0.25 }, is_project_work: { type: "noul", noul: 0.25 } };
  assert.equal(decideScope(answers, options, THRESHOLDS.typesafe).route, "off_topic");
  assert.equal(decideScope(answers, options, THRESHOLDS.cloudflare).route, "project");
});

test("every provider has thresholds, and an unsettled answer never declines a request", () => {
  const options = projectOptions([]);
  for (const p of DECISION_PROVIDERS) {
    const t = THRESHOLDS[p];
    assert.ok(t.no < t.yes, `${p} thresholds are the wrong way round`);
    // Halfway between the two cutoffs is unsettled. Row 7 of the truth table sends it to the agent.
    const middle = (t.yes + t.no) / 2;
    const answers = { about_current_project: { type: "noul", noul: middle }, is_project_work: { type: "noul", noul: middle } };
    assert.equal(decideScope(answers, options, t).route, "project", `${p} declines an unsettled request`);
  }
});

test("a threshold set for one model is not used for another", () => {
  // The guard is that decideScope takes the thresholds, so a caller cannot read Clef answers with Jev cutoffs by accident.
  const options = projectOptions([]);
  const answers = { about_current_project: { type: "noul", noul: 0.5 }, is_project_work: { type: "noul", noul: 0.5 } };
  assert.equal(decideScope(answers, options, { yes: 0.4, no: 0.2 }).route, "project", "0.5 is above a 0.4 cutoff, so it is this project");
  assert.equal(decideScope(answers, options, { yes: 0.9, no: 0.6 }).route, "off_topic", "0.5 is below a 0.6 cutoff, so it is off topic");
});

/* The order: a company follows the site, and the site follows the deploy. */

async function siteOwner(d: ReturnType<typeof makeDeploy>) {
  const root = d.person("root@deploy.test");
  const made = await d.call(root, "POST", "/api/companies", { name: "Root Co" });
  assert.equal(made.status, 201, made.text);
  return { root, companyId: String((made.json as { id?: string }).id ?? (made.json as { company?: { id: string } }).company?.id) };
}

test("with nothing set, the deploy default is Clef, so nobody has to bring a key", async () => {
  const d = makeDeploy({ SUPER_ADMIN_EMAILS: "root@deploy.test" });
  const { root, companyId } = await siteOwner(d);
  const site = await d.call(root, "GET", "/api/site");
  const ai = (site.json as { ai: { decision: { provider: string; effective: { model: string; provider: string; source: string } } } }).ai;
  assert.equal(ai.decision.provider, "default");
  assert.equal(ai.decision.effective.source, "default");
  assert.equal(ai.decision.effective.provider, "cloudflare");
  assert.equal(ai.decision.effective.model, "@cf/cloudflare/clef", "Clef, not the cheaper Clef-flash: this check is out-of-scope detection.");

  const keys = await d.call(root, "GET", `/api/companies/${companyId}/keys`);
  const company = (keys.json as { decision: { provider: string; effective: { source: string } }; keys: Array<{ service: string; keyHint: string | null; source: string }> }).decision;
  assert.equal(company.provider, "default");
  assert.equal(company.effective.source, "default");

  // The point of the default: no key anywhere, and the model still runs on this deploy's own Workers AI.
  const cf = (keys.json as { keys: Array<{ service: string; keyHint: string | null; source: string }> }).keys.find((k) => k.service === "cloudflare")!;
  assert.equal(cf.keyHint, null, "No company key.");
  assert.equal(cf.source, "deploy");
  const picked = await decisionModel(d.env as never, companyId);
  assert.ok(picked, "A deploy with no keys at all must still get a decision model.");
  assert.equal(picked!.provider, "cloudflare");
  assert.equal(picked!.key, null, "Clef on the binding sends no key.");
  assert.equal(picked!.accountId, null);
});

test("Jev still needs a key, so a deploy that switches to it without one gets no model", async () => {
  const d = makeDeploy({ SUPER_ADMIN_EMAILS: "root@deploy.test", DECISION_PROVIDER: "typesafe" });
  const { companyId } = await siteOwner(d);
  assert.equal(await decisionModel(d.env as never, companyId), null, "No TypeSafe key, so the app falls back to a small language model.");

  const withKey = makeDeploy({ SUPER_ADMIN_EMAILS: "root@deploy.test", DECISION_PROVIDER: "typesafe", TYPESAFE_API_KEY: "ts-key-0123456789abcdef" });
  const other = await siteOwner(withKey);
  const picked = await decisionModel(withKey.env as never, other.companyId);
  assert.equal(picked?.provider, "typesafe");
  assert.equal(picked?.key, "ts-key-0123456789abcdef");
  assert.equal(picked?.keySource, "deploy");
});

test("DECISION_PROVIDER and DECISION_MODEL set the deploy default", async () => {
  const d = makeDeploy({ SUPER_ADMIN_EMAILS: "root@deploy.test", DECISION_PROVIDER: "cloudflare", DECISION_MODEL: "@cf/cloudflare/clef" });
  const { root } = await siteOwner(d);
  const site = await d.call(root, "GET", "/api/site");
  const ai = (site.json as { ai: { decision: { effective: { model: string; provider: string } } } }).ai;
  assert.equal(ai.decision.effective.provider, "cloudflare");
  assert.equal(ai.decision.effective.model, "@cf/cloudflare/clef");
});

test("a super admin sets the site decision model, and a company follows it", async () => {
  const d = makeDeploy({ SUPER_ADMIN_EMAILS: "root@deploy.test" });
  const { root, companyId } = await siteOwner(d);

  const saved = await d.call(root, "PATCH", "/api/site/decision", { provider: "cloudflare", model: "@cf/cloudflare/clef-flash" });
  assert.equal(saved.status, 200, saved.text);
  const ai = (saved.json as { ai: { decision: { provider: string; model: string; effective: { source: string } } } }).ai;
  assert.equal(ai.decision.provider, "cloudflare");
  assert.equal(ai.decision.model, "@cf/cloudflare/clef-flash");
  assert.equal(ai.decision.effective.source, "site");

  const keys = await d.call(root, "GET", `/api/companies/${companyId}/keys`);
  const company = (keys.json as { decision: { provider: string; effective: { model: string; source: string } } }).decision;
  assert.equal(company.provider, "default", "The company chose nothing of its own.");
  assert.equal(company.effective.source, "site");
  assert.equal(company.effective.model, "@cf/cloudflare/clef-flash", "The company follows the site.");
});

test("a company's own choice wins over the site, and clearing it follows the site again", async () => {
  const d = makeDeploy({ SUPER_ADMIN_EMAILS: "root@deploy.test" });
  const { root, companyId } = await siteOwner(d);
  await d.call(root, "PATCH", "/api/site/decision", { provider: "cloudflare", model: "@cf/cloudflare/clef-flash" });

  const mine = await d.call(root, "PUT", `/api/companies/${companyId}/decision`, { provider: "typesafe", model: "jev-1.16.0" });
  assert.equal(mine.status, 200, mine.text);
  let decision = (mine.json as { decision: { provider: string; effective: { model: string; source: string } } }).decision;
  assert.equal(decision.effective.source, "company");
  assert.equal(decision.effective.model, "jev-1.16.0");

  const cleared = await d.call(root, "PUT", `/api/companies/${companyId}/decision`, { provider: "default" });
  decision = (cleared.json as { decision: { provider: string; effective: { model: string; source: string } } }).decision;
  assert.equal(decision.provider, "default");
  assert.equal(decision.effective.source, "site");
  assert.equal(decision.effective.model, "@cf/cloudflare/clef-flash");
});

test("a mismatched provider and model is refused", async () => {
  const d = makeDeploy({ SUPER_ADMIN_EMAILS: "root@deploy.test" });
  const { root, companyId } = await siteOwner(d);
  const bad = await d.call(root, "PATCH", "/api/site/decision", { provider: "typesafe", model: "@cf/cloudflare/clef" });
  assert.equal(bad.status, 400, bad.text);
  const worse = await d.call(root, "PUT", `/api/companies/${companyId}/decision`, { provider: "made-up", model: "x" });
  assert.equal(worse.status, 400, worse.text);
});

test("a Cloudflare key needs its account id, and Clef still runs without either", async () => {
  const d = makeDeploy({ SUPER_ADMIN_EMAILS: "root@deploy.test" });
  const { root, companyId } = await siteOwner(d);

  const noAccount = await d.call(root, "PUT", `/api/companies/${companyId}/keys/cloudflare`, { apiKey: "cf-token-0123456789abcdef" });
  assert.equal(noAccount.status, 400, "A key for an unknown account cannot be used.");

  const badAccount = await d.call(root, "PUT", `/api/companies/${companyId}/keys/cloudflare`, { apiKey: "cf-token-0123456789abcdef", accountId: "nope" });
  assert.equal(badAccount.status, 400, badAccount.text);

  const ok = await d.call(root, "PUT", `/api/companies/${companyId}/keys/cloudflare`, {
    apiKey: "cf-token-0123456789abcdef",
    accountId: "7ba24483701aad5568d7f9db0d81c3f7"
  });
  assert.equal(ok.status, 200, ok.text);
  const keys = (ok.json as { keys: Array<{ service: string; accountId: string | null; keyHint: string | null; source: string }> }).keys;
  const cf = keys.find((k) => k.service === "cloudflare")!;
  assert.equal(cf.accountId, "7ba24483701aad5568d7f9db0d81c3f7");
  assert.equal(cf.keyHint, "cdef", "Only the last 4 characters come back.");
  assert.equal(cf.source, "company");
  // The key itself never comes back, and the plain text is never stored.
  assert.equal(ok.text.includes("cf-token-0123456789abcdef"), false);
  const row = d.one<{ key_cipher: string }>("SELECT key_cipher FROM company_keys WHERE company_id = ? AND service = 'cloudflare'", companyId);
  assert.equal(row.key_cipher.includes("cf-token"), false);

  const gone = await d.call(root, "DELETE", `/api/companies/${companyId}/keys/cloudflare`);
  const after = (gone.json as { keys: Array<{ service: string; source: string }> }).keys.find((k) => k.service === "cloudflare")!;
  assert.equal(after.source, "deploy", "With no company key, Clef runs on this site's own Cloudflare account.");
});

test("only a super admin changes the site decision model, and only an owner changes the company's", async () => {
  const d = makeDeploy({ SUPER_ADMIN_EMAILS: "root@deploy.test" });
  const { root, companyId } = await siteOwner(d);
  const member = d.person("member@deploy.test");
  await d.join(root, companyId, member, "member");

  const site = await d.call(member, "PATCH", "/api/site/decision", { provider: "cloudflare", model: "@cf/cloudflare/clef" });
  assert.equal(site.status, 403, site.text);
  const company = await d.call(member, "PUT", `/api/companies/${companyId}/decision`, { provider: "cloudflare", model: "@cf/cloudflare/clef" });
  assert.ok([401, 403, 404].includes(company.status), `a member must not choose it: ${company.status}`);
});
