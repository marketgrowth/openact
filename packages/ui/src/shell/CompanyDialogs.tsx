import { useEffect, useRef, useState } from "react";
import { ENTITY_TYPES, ENTITY_TYPE_LABELS, type EntityType } from "@openact/core/shared";
import { COMPANY_ROLES, COMPANY_ROLE_HELP, COMPANY_ROLE_LABELS, type Company, type CompanyDetail, type CompanyRole, type User } from "@openact/core/shared";
import { api, errorText } from "../api";
import { navigate } from "../router";
import { Avatar, ConfirmButton, Field, Modal, Notice, useToast } from "../ui";
import { useWorkspace } from "../workspace";
import { CompanyMark } from "./Sidebar";
import { Button } from "@openact/ui/components/button";
import { Input } from "@openact/ui/components/input";
import { Badge } from "@openact/ui/components/badge";
import { Separator } from "@openact/ui/components/separator";
import { Switch } from "@openact/ui/components/switch";
import { NativeSelect, NativeSelectOption } from "@openact/ui/components/native-select";

export function NewCompanyDialog({ onClose }: { onClose: () => void }) {
  const ws = useWorkspace();
  const toast = useToast();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ company: Company }>("/api/companies", { body: { name } });
      await ws.reloadCompanies();
      await ws.switchTo(r.company.id);
      toast(`Created "${r.company.name}".`);
      navigate("/");
      onClose();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Create a company"
      description="A company holds projects and people. You are its owner. You can invite people and add a logo next."
      onClose={onClose}
    >
      <form className="grid gap-4" onSubmit={create}>
        <Field label="Company name" htmlFor="nc-name">
          <Input id="nc-name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Acme Studio" />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !name.trim()}>
            Create company
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Company settings, General section: the name, the logo, the email domain and, for owners, Delete company. */
export function GeneralTab({ detail, me, onChanged }: { detail: CompanyDetail; me: User; onChanged: () => Promise<void> }) {
  const ws = useWorkspace();
  const toast = useToast();
  const [name, setName] = useState(detail.name);
  const [domain, setDomain] = useState(detail.emailDomain ?? "");
  const [legalName, setLegalName] = useState(detail.legalName ?? "");
  const [entityType, setEntityType] = useState<EntityType | "">(detail.entityType ?? "");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const myDomain = me.email.split("@")[1] ?? "";

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/api/companies/${detail.id}`, { method: "PATCH", body: { name, legalName: legalName.trim() || null, entityType: entityType || null, emailDomain: domain.trim() || null } });
      toast("Company saved.");
      await onChanged();
    } catch (err) {
      toast(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const upload = async (f: File | undefined) => {
    if (!f) return;
    const form = new FormData();
    form.append("file", f);
    try {
      await api(`/api/companies/${detail.id}/logo`, { method: "PUT", form });
      toast("Logo saved.");
      await onChanged();
    } catch (err) {
      toast(errorText(err));
    } finally {
      if (file.current) file.current.value = "";
    }
  };

  const removeLogo = async () => {
    try {
      await api(`/api/companies/${detail.id}/logo`, { method: "DELETE" });
      toast("Logo removed.");
      await onChanged();
    } catch (err) {
      toast(errorText(err));
    }
  };

  const remove = async () => {
    try {
      await api(`/api/companies/${detail.id}`, { method: "DELETE" });
      toast("Company deleted.");
      await ws.reloadCompanies();
      navigate("/");
    } catch (err) {
      toast(errorText(err));
    }
  };

  return (
    <div className="grid gap-6">
      <form className="grid gap-5" onSubmit={save}>
        <Field label="Company name" htmlFor="cs-name">
          <Input id="cs-name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Official company name" htmlFor="cs-legal" help="The legal name, as it shows on your filings.">
          <Input id="cs-legal" maxLength={80} value={legalName} onChange={(e) => setLegalName(e.target.value)} />
        </Field>
        <Field label="Company type" htmlFor="cs-type">
          <NativeSelect id="cs-type" value={entityType} onChange={(e) => setEntityType(e.target.value as EntityType | "")}>
            <NativeSelectOption value="">Not set</NativeSelectOption>
            {ENTITY_TYPES.map((t) => (
              <NativeSelectOption key={t} value={t}>
                {ENTITY_TYPE_LABELS[t]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Logo" help="PNG, JPEG or WebP, up to 1 MB. A square image looks best.">
          <div className="flex flex-wrap items-center gap-3">
            <CompanyMark company={detail} size={48} />
            <input
              ref={file}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              id="cs-logo"
              onChange={(e) => upload(e.target.files?.[0])}
            />
            <Button asChild variant="outline" size="sm">
              <label htmlFor="cs-logo" className="cursor-pointer">
                {detail.logoUrl ? "Replace logo" : "Upload logo"}
              </label>
            </Button>
            {detail.logoUrl && (
              <Button type="button" variant="ghost" size="sm" onClick={removeLogo}>
                Remove
              </Button>
            )}
          </div>
        </Field>
        <Field
          label="Email domain for auto-join"
          htmlFor="cs-domain"
          help="People who sign in with an email at this domain join the company as members. Leave it empty to turn this off. Your own email must use the domain, and public domains such as gmail.com do not work."
        >
          <Input id="cs-domain" value={domain} maxLength={253} placeholder={myDomain || "example.com"} onChange={(e) => setDomain(e.target.value)} />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" disabled={busy || !name.trim()}>
            Save
          </Button>
        </div>
      </form>
      {detail.role === "owner" && (
        <>
          <Separator />
          <div className="grid gap-2 rounded-lg border border-destructive/30 p-4">
            <h3 className="text-sm font-medium">Delete company</h3>
            <p className="text-sm text-muted-foreground">Deleting a company removes all its projects, tasks and files for everyone. You cannot undo it.</p>
            <DeleteCompanyConfirm onDelete={remove} />
          </div>
        </>
      )}
    </div>
  );
}

/** The word a company owner must type before the delete runs. */
const DELETE_WORD = "DELETE";

/**
 * Delete company, in two steps. The first click shows a text field. The owner types DELETE,
 * then clicks Confirm Delete. Cancel or Escape closes the step and clears the field.
 */
function DeleteCompanyConfirm({ onDelete }: { onDelete: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const matches = typed.trim() === DELETE_WORD;

  const cancel = () => {
    setOpen(false);
    setTyped("");
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matches || busy) return;
    setBusy(true);
    try {
      await onDelete();
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <div>
        <Button type="button" variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setOpen(true)}>
          Delete company
        </Button>
      </div>
    );
  }

  return (
    <form className="grid gap-3" onSubmit={confirm} onKeyDown={(e) => e.key === "Escape" && cancel()}>
      <Field label={`Type ${DELETE_WORD} to confirm`} htmlFor="cs-delete-confirm">
        <Input
          id="cs-delete-confirm"
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={typed}
          placeholder={DELETE_WORD}
          onChange={(e) => setTyped(e.target.value)}
          className="font-mono sm:max-w-xs"
        />
      </Field>
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <Button type="button" variant="outline" size="sm" onClick={cancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" size="sm" disabled={!matches || busy}>
          {busy ? "Deleting..." : "Confirm Delete"}
        </Button>
      </div>
    </form>
  );
}

/** Company settings, People section: invite people, change roles and remove people. */
export function PeopleTab({ detail, me, onChanged }: { detail: CompanyDetail; me: User; onChanged: () => Promise<void> }) {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "admin" | "owner">("member");
  const [busy, setBusy] = useState(false);
  const [workspaceId, setWorkspaceId] = useState("");
  const [workspaces, setWorkspaces] = useState<Array<{ id: string; name: string; isDefault: boolean }>>([]);
  useEffect(() => {
    api<{ workspaces: Array<{ id: string; name: string; isDefault: boolean }> }>(`/api/companies/${detail.id}/workspaces`)
      .then((r) => setWorkspaces(r.workspaces))
      .catch(() => setWorkspaces([]));
  }, [detail.id]);
  const isOwner = detail.role === "owner";
  const ownerCount = detail.members.filter((m) => m.role === "owner").length;

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/api/companies/${detail.id}/members`, { body: { email, role, workspaceId: workspaceId || undefined } });
      toast("Invitation sent. They join when they accept it.");
      setEmail("");
      await onChanged();
    } catch (err) {
      toast(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const changeRole = async (userId: string, next: CompanyRole) => {
    try {
      await api(`/api/companies/${detail.id}/members/${userId}`, { method: "PATCH", body: { role: next } });
      toast("Role changed.");
      await onChanged();
    } catch (err) {
      toast(errorText(err));
      await onChanged();
    }
  };

  const remove = async (userId: string) => {
    try {
      await api(`/api/companies/${detail.id}/members/${userId}`, { method: "DELETE" });
      toast(userId === me.id ? "You left the company." : "Removed from the company and its projects.");
      await onChanged();
    } catch (err) {
      toast(errorText(err));
    }
  };

  const cancelInvite = async (id: string) => {
    try {
      await api(`/api/companies/${detail.id}/invitations/${id}`, { method: "DELETE" });
      await onChanged();
    } catch (err) {
      toast(errorText(err));
    }
  };

  return (
    <div className="grid gap-6">
      <div className="flex items-start gap-3 rounded-lg border p-3">
        <Switch
          id="member-invites"
          checked={detail.memberInvites}
          onCheckedChange={async (on) => {
            try {
              await api(`/api/companies/${detail.id}`, { method: "PATCH", body: { memberInvites: on } });
              await onChanged();
            } catch (err) {
              toast(errorText(err));
            }
          }}
        />
        <label htmlFor="member-invites" className="grid gap-0.5 text-sm">
          <span className="font-medium">Members can invite people</span>
          <span className="text-muted-foreground">A member invites by email into a workspace they are in. The person joins as a member. Turn this off so only owners and admins invite.</span>
        </label>
      </div>
      <form className="grid gap-3" onSubmit={invite}>
        <div className="grid gap-1">
          <h3 className="text-sm font-medium">Invite people to the company</h3>
          <p className="text-sm text-muted-foreground">
            Members see every project that is not secret, in the workspaces they are in. To share one project only, invite the person from that project's People tab. They join as a guest.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            type="email"
            required
            placeholder="name@company.com"
            aria-label="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="sm:flex-1"
          />
          {/* Every native select fills its parent (see theme.css), so this div sets the role width. */}
          <div className="sm:w-36 sm:shrink-0">
            <NativeSelect aria-label="Company role" value={role} onChange={(e) => setRole(e.target.value as "member" | "admin" | "owner")}>
              <NativeSelectOption value="member">Member</NativeSelectOption>
              <NativeSelectOption value="admin">Admin</NativeSelectOption>
              {/* Only owners can add owners. The server checks it too. */}
              {isOwner && <NativeSelectOption value="owner">Owner</NativeSelectOption>}
            </NativeSelect>
          </div>
          {workspaces.length > 1 && (
            <div className="sm:w-44 sm:shrink-0">
              <NativeSelect aria-label="Workspace" value={workspaceId} onChange={(e) => setWorkspaceId(e.target.value)}>
                <NativeSelectOption value="">Default workspace</NativeSelectOption>
                {workspaces
                  .filter((w) => !w.isDefault)
                  .map((w) => (
                    <NativeSelectOption key={w.id} value={w.id}>
                      {w.name}
                    </NativeSelectOption>
                  ))}
              </NativeSelect>
            </div>
          )}
          <Button type="submit" disabled={busy}>
            Invite
          </Button>
        </div>
      </form>
      <ul className="divide-y rounded-lg border" data-people="">
        {detail.members.map((m) => {
          const canEditRow = (isOwner || m.role !== "owner") && m.userId !== me.id;
          return (
            <li key={m.userId} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
              <Avatar id={m.userId} name={m.name || m.email} size={32} />
              <span className="grid min-w-0 flex-1 leading-tight">
                <span className="truncate text-sm font-medium">{m.name || m.email}</span>
                <span className="truncate text-xs text-muted-foreground">{m.email}</span>
              </span>
              {canEditRow ? (
                <NativeSelect
                  size="sm"
                  aria-label={`Company role for ${m.name || m.email}`}
                  value={m.role}
                  onChange={(e) => changeRole(m.userId, e.target.value as CompanyRole)}
                >
                  {COMPANY_ROLES.filter((r) => isOwner || r !== "owner").map((r) => (
                    <NativeSelectOption key={r} value={r}>
                      {COMPANY_ROLE_LABELS[r]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              ) : (
                <Badge variant="secondary">{COMPANY_ROLE_LABELS[m.role]}</Badge>
              )}
              {(canEditRow || (m.userId === me.id && !(m.role === "owner" && ownerCount <= 1))) && (
                <ConfirmButton
                  label={m.userId === me.id ? "Leave" : "Remove"}
                  confirmLabel={m.userId === me.id ? "Click again to leave" : "Click again to remove"}
                  onConfirm={() => remove(m.userId)}
                />
              )}
            </li>
          );
        })}
      </ul>
      {detail.invitations.length > 0 && (
        <div className="grid gap-2">
          <h3 className="text-sm font-medium">Waiting to accept</h3>
          <ul className="divide-y rounded-lg border">
            {detail.invitations.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-3 py-2.5">
                <span className="grid min-w-0 flex-1 leading-tight">
                  <span className="truncate text-sm font-medium">{i.email}</span>
                  <span className="text-xs text-muted-foreground">Invited as {COMPANY_ROLE_LABELS[i.role].toLowerCase()}
                    {i.workspaceName ? ` in ${i.workspaceName}` : ""}. Expires {new Date(i.expiresAt).toLocaleDateString()}.
                  </span>
                </span>
                <Button type="button" variant="ghost" size="sm" onClick={() => cancelInvite(i.id)}>
                  Cancel
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <RoleHelp items={COMPANY_ROLES.map((r) => [COMPANY_ROLE_LABELS[r], COMPANY_ROLE_HELP[r]])} />
    </div>
  );
}

/** A short list that says what each role can do. */
export function RoleHelp({ items }: { items: Array<[string, string]> }) {
  return (
    <dl className="grid gap-2 rounded-lg bg-muted/50 p-4 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
      {items.map(([name, help]) => (
        <div key={name} className="contents">
          <dt className="font-medium">{name}</dt>
          <dd className="mb-1 text-muted-foreground sm:mb-0">{help}</dd>
        </div>
      ))}
    </dl>
  );
}
