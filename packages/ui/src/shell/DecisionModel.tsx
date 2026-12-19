import { useEffect, useState } from "react";
import {
  DECISION_MODELS,
  DECISION_PROVIDERS,
  DECISION_PROVIDER_LABELS,
  decisionModelLabel,
  type DecisionProvider,
  type DecisionSettings
} from "@openact/core/shared";
import { errorText } from "../api";
import { Field, Notice } from "../ui";
import { Button } from "@openact/ui/components/button";
import { NativeSelect, NativeSelectOption } from "@openact/ui/components/native-select";

/*
 * The decision model picker. Site settings > AI and Company settings > AI provider both show it.
 *
 * A decision model answers typed questions and returns probabilities, never prose. Apps use one for fast judgments,
 * such as whether a message is about the current project. Jev runs on the TypeSafe API and needs a key. Clef runs on
 * Workers AI, so it works on any deploy with no key at all.
 *
 * "Default" follows the next choice in the order: a company follows the site, and the site follows the deploy.
 */

type Choice = DecisionProvider | "default";

export function DecisionModelForm({
  settings,
  help,
  onSave
}: {
  settings: DecisionSettings;
  help: string;
  /** Saves the choice. provider null clears it, so this scope follows the next one. */
  onSave: (provider: DecisionProvider | null, model: string | null) => Promise<void>;
}) {
  const [choice, setChoice] = useState<Choice>(settings.provider);
  const [model, setModel] = useState(settings.model ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setChoice(settings.provider);
    setModel(settings.model ?? "");
  }, [settings]);

  const pick = (v: Choice) => {
    setChoice(v);
    setError(null);
    setModel(v === "default" ? "" : settings.provider === v && settings.model ? settings.model : DECISION_MODELS[v][0].id);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSave(choice === "default" ? null : choice, choice === "default" ? null : model);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const models = choice === "default" ? [] : DECISION_MODELS[choice];
  const unchanged = choice === settings.provider && (choice === "default" || model === (settings.model ?? ""));
  const running =
    settings.effective.source === "company" ? "this company's choice" : settings.effective.source === "site" ? "the site's choice" : "the deploy default";

  if (!settings.canEdit)
    return (
      <p className="text-sm text-muted-foreground" data-decision-model="">
        Judgment checks use <span className="font-medium text-foreground">{decisionModelLabel(settings.effective.model)}</span>, from {running}.
      </p>
    );

  return (
    <form className="grid gap-4" onSubmit={submit} data-decision-model="">
      <Field label="Decision model" htmlFor="decision-provider" help={help}>
        <NativeSelect id="decision-provider" value={choice} onChange={(e) => pick(e.target.value as Choice)}>
          <NativeSelectOption value="default">{settings.defaultLabel}</NativeSelectOption>
          {DECISION_PROVIDERS.map((p) => (
            <NativeSelectOption key={p} value={p}>
              {DECISION_PROVIDER_LABELS[p]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      {choice !== "default" && (
        <Field label="Model" htmlFor="decision-model" help={models.find((m) => m.id === model)?.help}>
          <NativeSelect id="decision-model" value={model} onChange={(e) => setModel(e.target.value)}>
            {models.map((m, i) => (
              <NativeSelectOption key={m.id} value={m.id}>
                {m.label}
                {i === 0 ? " (recommended)" : ""}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      )}
      {choice === "typesafe" && (
        <Notice tone="warn">
          Jev needs a TypeSafe key. Without one, judgment checks fall back to a small language model, which is slower and costs more for this kind of work.
        </Notice>
      )}
      {choice === "cloudflare" && (
        <Notice tone="info">
          Clef runs on Workers AI, so it needs no key. Add a Cloudflare key below to bill the requests to your own account instead. Its thresholds are not measured
          yet, so it keeps a wider unsettled band and sends an unclear request to the agent.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex justify-end">
        <Button type="submit" disabled={busy || unchanged}>
          {busy ? "Saving…" : "Save decision model"}
        </Button>
      </div>
    </form>
  );
}
