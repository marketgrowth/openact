import { useEffect, useState } from "react";
import type { Company } from "@openact/core/shared";
import { api, errorText } from "../api";
import { navigate } from "../router";
import { Field, Modal, Notice, useToast } from "../ui";
import { useWorkspace } from "../workspace";
import { Button } from "@openact/ui/components/button";
import { Input } from "@openact/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@openact/ui/components/native-select";

/** The value of the "New company" choice. Company ids never look like this. */
const NEW = "new";

/**
 * "Save a copy": copies one item, such as a project or a doc, into another company of this person.
 * It lists the companies where the person has `permission`, such as "projects.create". A person with none,
 * such as a viewer who has no company yet, makes one here. After the copy, the new company opens with the copy.
 * The app does the copy in `save` and returns the path of the copy. The server checks access again.
 */
export function SaveCopyDialog({
  noun,
  permission,
  fromCompanyId,
  help,
  save,
  onClose
}: {
  /** What is copied, such as "project". */
  noun: string;
  permission: string;
  /** The company that holds the original. It is not in the list. */
  fromCompanyId: string;
  /** One or two sentences that say what the copy carries. */
  help: string;
  save: (companyId: string) => Promise<{ path: string }>;
  onClose: () => void;
}) {
  const ws = useWorkspace();
  const toast = useToast();
  const [companies, setCompanies] = useState<Array<{ id: string; name: string }> | null>(null);
  const [pick, setPick] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ companies: Array<{ id: string; name: string }> }>(`/api/companies/where/${encodeURIComponent(permission)}`)
      .then((r) => {
        const list = r.companies.filter((c) => c.id !== fromCompanyId);
        setCompanies(list);
        setPick(list[0]?.id ?? NEW);
      })
      .catch((e) => setError(errorText(e)));
  }, [permission, fromCompanyId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      let target = companies?.find((c) => c.id === pick);
      if (!target) {
        const made = (await api<{ company: Company }>("/api/companies", { body: { name } })).company;
        target = { id: made.id, name: made.name };
        // The company exists now. If the copy fails, a second try must not make another one.
        setCompanies((list) => [...(list ?? []), target!]);
        setPick(target.id);
      }
      const { path } = await save(target.id);
      await ws.reloadCompanies();
      await ws.switchTo(target.id);
      toast(`Saved a copy in ${target.name}.`);
      onClose();
      navigate(path);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={`Save a copy of this ${noun}`} description={help} onClose={onClose}>
      <form className="grid gap-4" onSubmit={submit} data-save-copy="">
        {!companies && !error && <p className="text-sm text-muted-foreground">Loading your companies…</p>}
        {companies && companies.length > 0 && (
          <Field label="Save it in" htmlFor="sc-company">
            <NativeSelect id="sc-company" value={pick} onChange={(e) => setPick(e.target.value)}>
              {companies.map((c) => (
                <NativeSelectOption key={c.id} value={c.id}>
                  {c.name}
                </NativeSelectOption>
              ))}
              <NativeSelectOption value={NEW}>A new company</NativeSelectOption>
            </NativeSelect>
          </Field>
        )}
        {companies && pick === NEW && (
          <Field label="Name of your company" htmlFor="sc-name" help="OpenAct makes this company for you, with you as its owner. The copy goes in it.">
            <Input id="sc-name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Acme Studio" />
          </Field>
        )}
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !companies || !pick || (pick === NEW && !name.trim())}>
            {busy ? "Saving the copy…" : "Save a copy"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
