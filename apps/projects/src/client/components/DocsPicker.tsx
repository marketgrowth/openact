import { useEffect, useState } from "react";
import { api, errorText, fmtSize, Icon } from "@openact/ui";
import { Button } from "@openact/ui/components/button";
import { Input } from "@openact/ui/components/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@openact/ui/components/dialog";

interface DocsItem {
  id: string;
  title: string;
  name: string;
  size: number;
  folder: string | null;
}

/** Tells the drawer whether Docs is on, so it can show "Choose from Docs". Runs once for each task. */
export function useDocsAvailable(taskId: string | undefined, enabled: boolean): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    setAvailable(false);
    if (!taskId || !enabled) return;
    let live = true;
    api<{ available: boolean }>(`/api/tasks/${taskId}/docs?query=`)
      .then((r) => live && setAvailable(r.available))
      .catch(() => live && setAvailable(false));
    return () => {
      live = false;
    };
  }, [taskId, enabled]);
  return available;
}

interface Props {
  taskId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (docId: string) => Promise<void>;
}

/** Lists the PDFs in the Docs library. The person picks one, and the task gets a copy. */
export function DocsPicker({ taskId, open, onOpenChange, onPick }: Props) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<DocsItem[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let live = true;
    const t = setTimeout(() => {
      api<{ items: DocsItem[] }>(`/api/tasks/${taskId}/docs?query=${encodeURIComponent(query)}`)
        .then((r) => {
          if (!live) return;
          setItems(r.items);
          setError("");
        })
        .catch((e) => live && setError(errorText(e)));
    }, 200);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [open, taskId, query]);

  const pick = async (id: string) => {
    setBusy(id);
    await onPick(id);
    setBusy(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Choose from Docs</DialogTitle>
          <DialogDescription>The task gets a copy of the PDF. A later change in Docs does not change the copy.</DialogDescription>
        </DialogHeader>
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title" aria-label="Search Docs by title" />
        {error ? (
          <p role="alert" className="text-sm text-destructive">{error}</p>
        ) : items === null ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{query ? "No PDFs match." : "Docs has no PDFs yet. Upload one in Docs, then choose it here."}</p>
        ) : (
          <ul className="grid max-h-80 gap-1 overflow-y-auto">
            {items.map((d) => (
              <li key={d.id}>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto w-full justify-start gap-2 px-2.5 py-2 text-left"
                  disabled={busy !== null}
                  aria-busy={busy === d.id}
                  onClick={() => pick(d.id)}
                >
                  <Icon name="pdf" size={14} className="shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{d.title}</span>
                    {d.folder && <span className="block truncate text-xs text-muted-foreground">{d.folder}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular">{fmtSize(d.size)}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
