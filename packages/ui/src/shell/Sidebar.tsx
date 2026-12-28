import { ALL_WORKSPACES, COMPANY_ROLE_LABELS, WORKSPACE_KIND_LABELS, type Company, type User } from "@openact/core/shared";
import { APPS_PATH, SETTINGS_PATH, activeApp, appHome, isSettingsPath, railGroups, railOrder, resolveAppPath, useShell, type ClientApp } from "../apps";
import { ACCOUNT_SECTIONS, CLIENTS_SECTION, CONTRIBUTE_SECTION, SITE_SECTIONS, companySections, parseSettingsPath, settingsPath, type SettingsSection } from "../settings-paths";
import { canManageCompany } from "@openact/core/shared";
import { Link, navigate, usePath } from "../router";
import { Avatar, Icon } from "../ui";
import { useWorkspace } from "../workspace";
import { getTheme, setTheme, type ThemePref } from "../theme";
import { OPENACT_RELEASES_URL, OPENACT_VERSION } from "../version";
import { useState } from "react";
import { cn } from "@openact/ui/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@openact/ui/components/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar
} from "@openact/ui/components/sidebar";
import { Kbd } from "@openact/ui/components/kbd";

/** A company's logo, or its initials on a square. */
export function CompanyMark({ company, size = 32, className }: { company: Pick<Company, "id" | "name" | "logoUrl">; size?: number; className?: string }) {
  if (company.logoUrl)
    return (
      <img
        className={cn("shrink-0 rounded-lg object-cover", className)}
        src={company.logoUrl}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
        data-company-mark=""
      />
    );
  const initials =
    company.name
      .split(/\s+/)
      .filter((w) => /[a-z0-9]/i.test(w))
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?";
  return (
    <span
      className={cn("flex shrink-0 items-center justify-center rounded-lg bg-sidebar-primary font-semibold text-sidebar-primary-foreground", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      aria-hidden="true"
      data-company-mark=""
    >
      {initials}
    </span>
  );
}

export interface AppSidebarProps {
  me: User;
  appName: string;
  /** The Submit issues link from Site settings > Branding. The rail shows its icon only when it is set. */
  issuesUrl?: string | null;
  apps: readonly ClientApp[];
  /** The id of the deploy's primary app. It sits at the top of the rail, above a divider. */
  primary?: string | null;
  onRunCommand: (id: string) => void;
  onNewCompany: () => void;
  onWorkspacePeople: () => void;
  /** True for super admins. They see Site settings on the Settings page and the App directory on the rail. */
  superAdmin: boolean;
  onSignOut: (everywhere: boolean) => void;
}

/** True for a full web address. Nav items with one open in a new browser tab. */
const isWebAddress = (path: string) => /^https?:\/\//i.test(path);

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** Closes the side panel on a phone after the person picks a place to go. */
export function useCloseOnPhone(): () => void {
  const { isMobile, setOpenMobile } = useSidebar();
  return () => {
    if (isMobile) setOpenMobile(false);
  };
}

/** A rail tooltip shows in both states, because the rail always shows only icons. */
const railTip = (children: string) => ({ children, hidden: false });

/*
 * The classes every rail button needs.
 *
 * The rail is icon width in both states. The app panel beside it is what collapses, and collapsing it sets
 * data-collapsible="icon" on the wrapper around both columns. SidebarMenuButton then forces size-8 and p-2 on every
 * button under that wrapper, the rail's buttons included, which squeezed the 32px company logo and avatar into a
 * 16px box. A plain p-0 cannot win, because the collapsed rule carries !important and a higher specificity.
 * cn() merges with tailwind-merge and keeps the last padding utility, so naming the collapsed state here replaces it.
 */
const RAIL_BUTTON = "justify-center p-0 group-data-[collapsible=icon]:p-0!";

/** One app icon in the rail. */
function RailApp({ app, apps, active, onPick }: { app: ClientApp; apps: readonly ClientApp[]; active: boolean; onPick: () => void }) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild tooltip={railTip(app.name)} isActive={active} className={RAIL_BUTTON} data-app={app.id}>
        <Link to={appHome(app, apps)} onClick={onPick} aria-label={app.name} aria-current={active ? "true" : undefined}>
          {app.Mark ? <app.Mark className="size-4" /> : <Icon name={app.icon!} />}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/** A divider between groups of rail icons. */
const RailDivider = () => <SidebarSeparator className="mx-auto my-2 data-[orientation=horizontal]:w-5" data-rail-divider="" />;

/*
 * The left side panel has two columns.
 * The app rail: the company, the primary app (if the deploy has one), a divider, the other apps,
 * a divider and the end apps (if any), a divider and the App directory (super admins only), then Settings and the person's menu.
 * The app panel: the active app's name, commands, items and groups. On the Settings page, it lists the settings sections.
 * Collapsing the panel (Ctrl+B or Cmd+B) leaves only the rail.
 */
export function AppSidebar(p: AppSidebarProps) {
  const ws = useWorkspace();
  const path = usePath();
  const done = useCloseOnPhone();
  const current = ws.current;
  const canManage = canManageCompany(current?.role ?? null);
  const groups = railGroups(p.apps, p.primary);
  const rail = railOrder(p.apps, p.primary);
  // The Apps and Settings pages belong to the shell, not to an app, so no app is active there.
  const onDirectory = path === APPS_PATH;
  const onSettings = isSettingsPath(path);
  const active = onDirectory || onSettings ? undefined : activeApp(p.apps, path);
  const shellPage = onDirectory ? "apps" : onSettings ? "settings" : undefined;
  const panelTitle = onDirectory ? "Apps" : onSettings ? "Settings" : (active?.name ?? p.appName);
  const commands = current && active ? (active.commands ?? []).filter((c) => c.inSidebar && (!c.permission || !!ws.access?.permissions.includes(c.permission))) : [];
  // Nav items that point at an app's own path (/a/<id>) go to the app's home, which can be "/".
  const navOf = (app: ClientApp) => (app.nav ?? []).map((n) => ({ ...n, path: resolveAppPath(app, p.apps, n.path) }));
  const main = (active ? navOf(active) : []).filter((n) => (n.placement ?? "main") === "main");
  const footer = p.apps.flatMap(navOf).filter((n) => n.placement === "footer");
  const Section = current ? active?.SidebarSection : undefined;

  return (
    <Sidebar variant="inset" collapsible="icon" aria-label="Main">
      <div className="flex h-full w-full min-w-0 overflow-hidden">
        <Sidebar
          collapsible="none"
          className="w-[calc(var(--sidebar-width-icon)+1px)]! shrink-0 border-r border-sidebar-border group-data-[collapsible=icon]:border-r-0"
          aria-label="Apps"
          data-app-rail=""
        >
          <SidebarHeader className="px-2 pt-2 pb-0">
            <CompanySwitcher appName={p.appName} onNewCompany={p.onNewCompany} onWorkspacePeople={p.onWorkspacePeople} onPick={done} />
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                {groups.primary && (
                  <>
                    <SidebarMenu aria-label="Primary app" data-rail-primary="">
                      <RailApp app={groups.primary} apps={p.apps} active={groups.primary === active} onPick={done} />
                    </SidebarMenu>
                    {groups.others.length > 0 && <RailDivider />}
                  </>
                )}
                {groups.others.length > 0 && (
                  <SidebarMenu aria-label={groups.primary ? "Other apps" : "Apps"}>
                    {groups.others.map((app) => (
                      <RailApp key={app.id} app={app} apps={p.apps} active={app === active} onPick={done} />
                    ))}
                  </SidebarMenu>
                )}
                {/* Apps with railPlacement "end", such as the CMS app, sit last, below their own divider. */}
                {groups.end.length > 0 && (
                  <>
                    {(groups.primary || groups.others.length > 0) && <RailDivider />}
                    <SidebarMenu aria-label="More apps" data-rail-end="">
                      {groups.end.map((app) => (
                        <RailApp key={app.id} app={app} apps={p.apps} active={app === active} onPick={done} />
                      ))}
                    </SidebarMenu>
                  </>
                )}
                {/* The App directory belongs to the owner of the brand (the super admin). Others do not see it. */}
                {p.superAdmin && (
                  <>
                    {rail.length > 0 && <RailDivider />}
                    <SidebarMenu>
                      <SidebarMenuItem>
                        <SidebarMenuButton asChild tooltip={railTip("App directory")} isActive={onDirectory} className={RAIL_BUTTON} data-app-directory="">
                          <Link to={APPS_PATH} onClick={done} aria-label="App directory" aria-current={onDirectory ? "page" : undefined}>
                            <Icon name="apps" />
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    </SidebarMenu>
                  </>
                )}
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="px-2 pb-2">
            <SidebarMenu>
              {/* A super admin sets this link in Site settings > Branding. It sits above the app footer items. */}
              {p.issuesUrl && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip={railTip("Submit issues")} className={RAIL_BUTTON} data-issues-link="">
                    <a href={p.issuesUrl} target="_blank" rel="noreferrer" onClick={done} aria-label="Submit issues (opens in a new tab)">
                      <Icon name="bug" />
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
              {/* Apps such as Advisory sit here. The site owner installs them from the App directory. */}
              {groups.footer.map((app) => (
                <RailApp key={app.id} app={app} apps={p.apps} active={app === active} onPick={done} />
              ))}
              {footer.map((item) =>
                isWebAddress(item.path) ? (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton asChild tooltip={railTip(item.label)} className={RAIL_BUTTON}>
                      <a href={item.path} target="_blank" rel="noreferrer" onClick={done} aria-label={`${item.label} (opens in a new tab)`}>
                        <Icon name={item.icon} />
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ) : (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton asChild tooltip={railTip(item.label)} isActive={path === item.path} className={RAIL_BUTTON}>
                      <Link to={item.path} onClick={done} aria-label={item.label}>
                        <Icon name={item.icon} />
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              )}
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip={railTip("Settings")} isActive={onSettings} className={RAIL_BUTTON} data-settings-link="">
                  <Link to={SETTINGS_PATH} onClick={done} aria-label="Settings" aria-current={onSettings ? "true" : undefined}>
                    <Icon name="gear" />
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            <NavUser me={p.me} superAdmin={p.superAdmin} onPick={done} onSignOut={p.onSignOut} />
          </SidebarFooter>
        </Sidebar>

        <Sidebar
          collapsible="none"
          className="w-auto min-w-0 flex-1 group-data-[collapsible=icon]:hidden"
          aria-label={shellPage ? panelTitle : (active?.name ?? "App")}
          data-app-panel={shellPage ?? active?.id}
        >
          <SidebarHeader className="px-2 pt-2 pb-1">
            <PanelSwitcher title={panelTitle} appName={p.appName} onNewCompany={p.onNewCompany} onWorkspacePeople={p.onWorkspacePeople} onPick={done} />
          </SidebarHeader>
          <SidebarContent>
            {onSettings && <SettingsNav apps={p.apps} path={path} company={canManage} site={p.superAdmin} onPick={done} />}
            {onDirectory && (
              <SidebarGroup>
                <SidebarGroupLabel>In this company</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu aria-label="Apps in this company">
                    {rail.map((app) => (
                      <SidebarMenuItem key={app.id}>
                        <SidebarMenuButton asChild>
                          <Link to={appHome(app, p.apps)} onClick={done}>
                            {app.Mark ? <app.Mark className="size-4" /> : <Icon name={app.icon!} />}
                            <span>{app.name}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}
            {(commands.length > 0 || main.length > 0) && (
              <SidebarGroup>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {commands.map((cmd) => (
                      <SidebarMenuItem key={cmd.id}>
                        <SidebarMenuButton
                          onClick={() => p.onRunCommand(cmd.id)}
                          aria-keyshortcuts={cmd.shortcut ? `Control+${cmd.shortcut.toUpperCase()} Meta+${cmd.shortcut.toUpperCase()}` : undefined}
                        >
                          <Icon name={cmd.icon} />
                          <span>{cmd.label}</span>
                          {cmd.shortcut && <Kbd className="ml-auto">{isMac ? `⌘${cmd.shortcut.toUpperCase()}` : `Ctrl ${cmd.shortcut.toUpperCase()}`}</Kbd>}
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                    {main.map((item) => (
                      <SidebarMenuItem key={item.path}>
                        <SidebarMenuButton asChild isActive={path === item.path}>
                          {isWebAddress(item.path) ? (
                            <a href={item.path} target="_blank" rel="noreferrer" onClick={done}>
                              <Icon name={item.icon} />
                              <span>{item.label}</span>
                              <span className="sr-only"> (opens in a new tab)</span>
                            </a>
                          ) : (
                            <Link to={item.path} onClick={done}>
                              <Icon name={item.icon} />
                              <span>{item.label}</span>
                            </Link>
                          )}
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}
            {Section && <Section />}
          </SidebarContent>
          {onSettings && <SettingsFooter site={p.superAdmin} path={path} onPick={done} />}
        </Sidebar>
      </div>
      <SidebarRail />
    </Sidebar>
  );
}

/**
 * The settings sections in the app panel: Company settings for owners and admins, Personal account for everyone,
 * then Site settings for super admins. Contribute sits in the panel footer (see SettingsFooter).
 */
function SettingsNav({ apps, path, company, site, onPick }: { apps: readonly ClientApp[]; path: string; company: boolean; site: boolean; onPick: () => void }) {
  const here = parseSettingsPath(path);
  const { config } = useShell();
  const ws = useWorkspace();
  // On a partner host, the partner company's owners and admins see their client companies.
  const clients = company && !!config.partner && config.partner.companyId === ws.current?.id ? [CLIENTS_SECTION] : [];
  const group = (label: string, sections: readonly SettingsSection[]) => (
    <SidebarGroup key={label}>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu aria-label={label}>
          {sections.map((s) => {
            const on = here?.scope === s.scope && here.id === s.id;
            return (
              <SidebarMenuItem key={s.id}>
                <SidebarMenuButton asChild isActive={on}>
                  <Link to={settingsPath(s.scope, s.id)} onClick={onPick} aria-current={on ? "page" : undefined} data-settings-nav={`${s.scope}/${s.id}`}>
                    <Icon name={s.icon} />
                    <span>{s.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
  return (
    <>
      {(company || site) && group("Company settings", [...(company ? companySections(apps) : []), ...clients])}
      {group("Personal account", ACCOUNT_SECTIONS)}
      {site && group("Site settings", SITE_SECTIONS)}
    </>
  );
}

/**
 * The foot of the Settings panel. A spacer pushes it to the bottom. The Contribute link (the site owner only) sits
 * alone at the very bottom, then one line of small text: the OpenAct version and a link to the releases.
 */
function SettingsFooter({ site, path, onPick }: { site: boolean; path: string; onPick: () => void }) {
  const { config } = useShell();
  const here = parseSettingsPath(path);
  const on = here?.scope === CONTRIBUTE_SECTION.scope && here.id === CONTRIBUTE_SECTION.id;
  return (
    <SidebarFooter className="mt-auto px-2 pt-6 pb-2" data-settings-footer="">
      {site && !config.partner && (
        <SidebarMenu aria-label="Contribute">
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={on}>
              <Link to={settingsPath(CONTRIBUTE_SECTION.scope, CONTRIBUTE_SECTION.id)} onClick={onPick} aria-current={on ? "page" : undefined} data-settings-nav={`${CONTRIBUTE_SECTION.scope}/${CONTRIBUTE_SECTION.id}`}>
                <Icon name={CONTRIBUTE_SECTION.icon} />
                <span>{CONTRIBUTE_SECTION.label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      )}
      <p className="px-2 text-xs text-muted-foreground" data-openact-version="">
        Built on OpenAct v{OPENACT_VERSION} |{" "}
        <a className="underline underline-offset-4" href={OPENACT_RELEASES_URL} target="_blank" rel="noreferrer">
          Update<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
    </SidebarFooter>
  );
}

interface SwitcherProps {
  appName: string;
  onNewCompany: () => void;
  onWorkspacePeople: () => void;
  onPick: () => void;
}

/** The company menu: the companies to switch between, Company settings and Create a company. The rail and the panel header both open it. */
function CompanyMenu({ appName, onNewCompany, onWorkspacePeople, onPick, side, align }: SwitcherProps & { side: "right" | "bottom"; align: "start" | "end" }) {
  const ws = useWorkspace();
  const current = ws.current;
  const pick = async (id: string) => {
    onPick();
    if (id !== current?.id) await ws.switchTo(id);
  };
  return (
    <DropdownMenuContent className="min-w-64 rounded-lg" align={align} side={side} sideOffset={4}>
      {current && (
        <>
          <DropdownMenuLabel className="flex items-center gap-2 p-1.5 font-normal">
            <CompanyMark company={current} size={32} />
            <span className="grid min-w-0 flex-1 leading-tight">
              <span className="truncate font-semibold">{current.name}</span>
              <span className="truncate text-xs text-muted-foreground">{appName}</span>
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
        </>
      )}
      {/* Workspaces show only when the company has more than one. Guests never see them. */}
      {current && ws.workspaces.length > 1 && (
        <>
          <DropdownMenuLabel className="text-xs text-muted-foreground">Workspaces</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={ws.workspaceId ?? ""}
            onValueChange={(id) => {
              onPick();
              if (id !== ws.workspaceId) void ws.switchWorkspace(id);
            }}
            data-workspace-switch=""
          >
            {ws.workspaces.map((w) => (
              <DropdownMenuRadioItem key={w.id} value={w.id} className="gap-2 py-1.5" data-workspace={w.slug}>
                <CompanyMark company={{ id: w.id, name: w.name, logoUrl: w.logoUrl ?? current.logoUrl }} size={24} className="rounded-md" />
                <span className="grid min-w-0 flex-1 leading-tight">
                  <span className="truncate">{w.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{w.isDefault ? `${WORKSPACE_KIND_LABELS[w.kind]}, default` : WORKSPACE_KIND_LABELS[w.kind]}</span>
                </span>
              </DropdownMenuRadioItem>
            ))}
            {canManageCompany(current.role) && (
              <DropdownMenuRadioItem value={ALL_WORKSPACES} className="gap-2 py-1.5" data-workspace="all">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-md border">
                  <Icon name="layers" />
                </span>
                <span className="truncate">All workspaces</span>
              </DropdownMenuRadioItem>
            )}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
        </>
      )}
      <DropdownMenuLabel className="text-xs text-muted-foreground">Your companies</DropdownMenuLabel>
      <DropdownMenuRadioGroup value={current?.id ?? ""} onValueChange={pick}>
        {(ws.companies ?? []).map((co) => (
          <DropdownMenuRadioItem key={co.id} value={co.id} className="gap-2 py-1.5">
            <CompanyMark company={co} size={24} className="rounded-md" />
            <span className="grid min-w-0 flex-1 leading-tight">
              <span className="truncate">{co.name}</span>
              <span className="truncate text-xs text-muted-foreground">{COMPANY_ROLE_LABELS[co.role]}</span>
            </span>
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
      {current && canManageCompany(current.role) && (
        <DropdownMenuItem
          onSelect={() => {
            onPick();
            navigate(settingsPath("company", "general"));
          }}
        >
          <Icon name="gear" /> Company settings
        </DropdownMenuItem>
      )}
      {current && canManageCompany(current.role) && (
        <DropdownMenuItem
          onSelect={() => {
            onPick();
            navigate(settingsPath("company", "workspaces"));
          }}
          data-manage-workspaces=""
        >
          <Icon name="layers" /> {ws.workspaces.length > 1 ? "Manage workspaces" : "Add a workspace"}
        </DropdownMenuItem>
      )}
      {current && current.role !== "guest" && current.role !== "viewer" && ws.currentWorkspace && (
        <DropdownMenuItem
          onSelect={() => {
            onPick();
            onWorkspacePeople();
          }}
          data-workspace-people=""
        >
          <Icon name="users" /> People in {ws.currentWorkspace.name}
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onSelect={onNewCompany}>
        <Icon name="plus" /> Create a company
      </DropdownMenuItem>
    </DropdownMenuContent>
  );
}

/**
 * The mark at the top of the rail: the company, or the open workspace when the company has several.
 * A workspace without its own logo shows the company logo.
 */
function railMark(company: Company, workspace: Pick<NonNullable<ReturnType<typeof useWorkspace>["currentWorkspace"]>, "id" | "name" | "logoUrl" | "isDefault"> | null) {
  if (!workspace || workspace.isDefault) return company;
  return { id: workspace.id, name: workspace.name, logoUrl: workspace.logoUrl ?? company.logoUrl };
}

/** The company mark at the top of the rail. */
function CompanySwitcher(p: SwitcherProps) {
  const ws = useWorkspace();
  const { isMobile } = useSidebar();
  const current = ws.current;
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              className={cn(RAIL_BUTTON, "data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground")}
              aria-label={
                current
                  ? `Company: ${current.name}${ws.workspaces.length > 1 ? `, ${ws.currentWorkspace?.name ?? "all workspaces"}` : ""}. Change company or workspace`
                  : "Choose a company"
              }
              data-company-switch=""
            >
              {current ? (
                <CompanyMark company={railMark(current, ws.currentWorkspace)} />
              ) : (
                <span className="flex size-8 items-center justify-center rounded-lg border border-dashed">
                  <Icon name="plus" />
                </span>
              )}
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <CompanyMenu {...p} side={isMobile ? "bottom" : "right"} align="start" />
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/**
 * The top of the app panel: the app's name over the current company, with a menu to switch company.
 * Every app gets it, so each app works the same way in every company.
 */
function PanelSwitcher({ title, ...p }: SwitcherProps & { title: string }) {
  const ws = useWorkspace();
  const current = ws.current;
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="h-auto gap-2 px-2 py-1.5 data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              aria-label={current ? `${title} in ${current.name}. Change company` : `${title}. Choose a company`}
              data-panel-switch=""
            >
              <span className="grid min-w-0 flex-1 text-left leading-tight">
                <span className="truncate text-base font-semibold" data-panel-title="">{title}</span>
                <span className="truncate text-xs font-normal text-muted-foreground" data-company-name="">
                  {current
                    ? ws.workspaces.length > 1 && ws.currentWorkspace?.name !== current.name
                      ? `${current.name} · ${ws.currentWorkspace?.name ?? "All workspaces"}`
                      : current.name
                    : "No company yet"}
                </span>
              </span>
              <Icon name="updown" className="ml-auto shrink-0 text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <CompanyMenu {...p} side="bottom" align="start" />
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function NavUser({
  me,
  superAdmin,
  onPick,
  onSignOut
}: {
  me: User;
  superAdmin: boolean;
  onPick: () => void;
  onSignOut: (everywhere: boolean) => void;
}) {
  const { isMobile } = useSidebar();
  const [theme, setPref] = useState<ThemePref>(getTheme);
  const name = me.name || me.email;
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              className={cn(RAIL_BUTTON, "data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground")}
              aria-label="Your account"
              data-account=""
            >
              <Avatar id={me.id} name={name} size={32} />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-56 rounded-lg" side={isMobile ? "top" : "right"} align="end" sideOffset={4}>
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                <Avatar id={me.id} name={name} size={32} />
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">{name}</span>
                  <span className="truncate text-xs text-muted-foreground">{me.email}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                onPick();
                navigate(settingsPath("account", "profile"));
              }}
              data-account-settings=""
            >
              <Icon name="user" /> Account settings
            </DropdownMenuItem>
            {superAdmin && (
              <DropdownMenuItem
                onSelect={() => {
                  onPick();
                  navigate(settingsPath("site", "general"));
                }}
                data-site-settings=""
              >
                <Icon name="gear" /> Site settings
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs text-muted-foreground">Theme</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={theme}
              onValueChange={(v) => {
                setTheme(v as ThemePref);
                setPref(v as ThemePref);
              }}
            >
              <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onSignOut(false)}>
              <Icon name="out" /> Sign out
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onSignOut(true)}>
              <Icon name="out" /> Sign out on all devices
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
