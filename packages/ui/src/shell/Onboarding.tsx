import { useState } from "react";
import {
  COMPANY_NAME_MAX,
  ENTITY_TYPES,
  ENTITY_TYPE_LABELS,
  ONBOARDING_KINDS,
  ONBOARDING_KIND_LABELS,
  type Company,
  type EntityType,
  type OnboardingKind
} from "@openact/core/shared";
import { api, errorText } from "../api";
import { navigate } from "../router";
import { Field, Logo, Notice } from "../ui";
import { useWorkspace } from "../workspace";
import { Stepper } from "@openact/ui/arc/stepper";
import { Button } from "@openact/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@openact/ui/components/dialog";
import { Input } from "@openact/ui/components/input";
import { ToggleGroup, ToggleGroupItem } from "@openact/ui/components/toggle-group";

/** The three steps. Each one asks one question. */
const STEPS = [
  { id: "name", label: "Company", description: "Its official name" },
  { id: "type", label: "Type", description: "How it is set up" },
  { id: "brand", label: "Workspace", description: "Your first brand or unit" }
];

const HEADINGS = [
  { title: "What is the official name of your company?", text: "Use the legal name, as it shows on your filings." },
  { title: "What type of company is it?", text: "Pick the closest match. You can change it later." },
  { title: "What is your primary brand or business unit?", text: "This becomes your first workspace." }
];

/**
 * The first screen for a new person with no company (docs/onboarding.md).
 * A focused dialog with three steps makes the company, its owner and its first workspace.
 * The colors come from the theme tokens, so it follows light and dark mode. The server checks the rules again.
 */
export function Onboarding({ appName, logoUrl, email }: { appName: string; logoUrl: string | null; email: string }) {
  const ws = useWorkspace();
  const [step, setStep] = useState(0);
  const [legalName, setLegalName] = useState("");
  const [entityType, setEntityType] = useState<EntityType>("llc");
  const [brand, setBrand] = useState("");
  const [brandKind, setBrandKind] = useState<OnboardingKind>("brand");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const last = step === STEPS.length - 1;
  const ready = [legalName.trim() !== "", true, brand.trim() !== ""][step]!;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || busy) return;
    if (!last) return setStep(step + 1);
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ company: Company }>("/api/onboarding", { body: { legalName, entityType, brand, brandKind } });
      await ws.reloadCompanies();
      await ws.switchTo(r.company.id);
      navigate("/");
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  const heading = HEADINGS[step]!;

  return (
    <main className="min-h-dvh bg-muted/40" data-onboarding="">
      <header className="flex h-16 items-center gap-3 px-6 sm:px-10">
        <Logo src={logoUrl} size={28} />
        <span className="text-lg font-semibold">{appName}</span>
        <span className="ml-auto hidden text-sm text-muted-foreground sm:inline">Signed in as {email}</span>
      </header>
      {/* There is nothing behind this dialog to go back to, so it cannot be closed. */}
      <Dialog open>
        <DialogContent
          showCloseButton={false}
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          className="gap-8 p-6 sm:max-w-xl sm:p-10"
        >
          <div className="grid gap-1">
            <DialogTitle className="text-sm font-medium text-muted-foreground">Set up your company</DialogTitle>
            <DialogDescription className="sr-only">Answer three questions. You can change every answer later in Company settings.</DialogDescription>
          </div>
          <Stepper
            steps={STEPS}
            current={step}
            details="current"
            label="Company setup"
            onStepSelect={busy ? undefined : (i) => (setError(null), setStep(i))}
          />
          <form className="grid gap-6" onSubmit={submit}>
            <div className="grid gap-1">
              <h1 className="text-2xl font-semibold">{heading.title}</h1>
              <p className="text-sm text-muted-foreground">{heading.text}</p>
            </div>
            {step === 0 && (
              <Field label="Official company name" htmlFor="ob-legal">
                <Input
                  id="ob-legal"
                  autoFocus
                  required
                  maxLength={COMPANY_NAME_MAX}
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  placeholder="For example: Harbor & Pine, LLC"
                />
              </Field>
            )}
            {step === 1 && (
              <ToggleGroup
                type="single"
                variant="outline"
                spacing={2}
                value={entityType}
                onValueChange={(v) => v && setEntityType(v as EntityType)}
                aria-label="Company type"
                className="grid w-full grid-cols-2 sm:grid-cols-3"
              >
                {ENTITY_TYPES.map((t) => (
                  <ToggleGroupItem key={t} value={t} className="h-12 w-full rounded-md px-3 data-[state=on]:border-foreground">
                    {ENTITY_TYPE_LABELS[t]}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            )}
            {step === 2 && (
              <div className="grid gap-4">
                <Field label="Name" htmlFor="ob-brand">
                  <Input
                    id="ob-brand"
                    autoFocus
                    required
                    maxLength={COMPANY_NAME_MAX}
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="For example: Harbor Coffee"
                  />
                </Field>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  value={brandKind}
                  onValueChange={(v) => v && setBrandKind(v as OnboardingKind)}
                  aria-label="Brand or business unit"
                  className="justify-start"
                >
                  {ONBOARDING_KINDS.map((k) => (
                    <ToggleGroupItem key={k} value={k} className="px-4">
                      {ONBOARDING_KIND_LABELS[k]}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
            )}
            {error && <Notice tone="error">{error}</Notice>}
            <div className="flex items-center justify-between gap-3">
              <Button type="button" variant="ghost" disabled={step === 0 || busy} onClick={() => (setError(null), setStep(step - 1))}>
                Back
              </Button>
              <Button type="submit" size="lg" disabled={busy || !ready}>
                {last ? "Create company" : "Continue"}
              </Button>
            </div>
          </form>
          <p className="text-sm text-muted-foreground">Did someone invite you to a company? Open the link in your invitation email. You will not see this step.</p>
        </DialogContent>
      </Dialog>
    </main>
  );
}
