import { createContext, useContext, type ComponentType, type ReactNode } from "react";
import type { AppConfig, CompanyDetail, PaidPlan, User } from "@openact/core/shared";
import type { RouteParams } from "./app-paths.ts";

/*
 * Client side of an OpenAct app.
 *
 * The shell owns sign-in, the side panel, the company switcher, company settings and the account menu.
 * An app adds pages, side panel items, commands and company settings tabs. The host lists the
 * installed apps, and createClient() builds the shell from them.
 */

export {
  APPS_PATH,
  SETTINGS_PATH,
  activeApp,
  appHome,
  appOwnsPath,
  compilePath,
  guardApps,
  homeAppAt,
  inAppSpace,
  isOfficialApp,
  isSettingsPath,
  matchRoute,
  railApps,
  railGroups,
  railOrder,
  resolveAppPath,
  type AppTrust,
  type RailGroups,
  type RouteParams
} from "./app-paths.ts";

export interface NavItem {
  label: string;
  /** A Lucide icon name from the Icon component, such as "projects" or "users". */
  icon: string;
  /**
   * Where the item goes. The app's own path, /a/<id>, goes to the app's home, which can be "/".
   * A full web address (https://...) opens in a new browser tab.
   */
  path: string;
  /**
   * "main" shows the item at the top of the app's panel, when the app is active.
   * "footer" shows it as an icon at the bottom of the app rail, for every app.
   */
  placement?: "main" | "footer";
}

export interface Command {
  id: string;
  label: string;
  icon: string;
  /** A letter. Ctrl or Cmd with this letter opens the command. */
  shortcut?: string;
  /** Shows the command at the top of the app's panel, when the app is active. */
  inSidebar?: boolean;
  /** A permission, such as "docs.edit". The command shows and runs only for people who have it. */
  permission?: string;
  Dialog: ComponentType<{ onClose: () => void }>;
}

export interface CompanySettingsTab {
  id: string;
  label: string;
  Tab: ComponentType<{ detail: CompanyDetail & Record<string, unknown>; onChanged: () => Promise<void> }>;
}

/**
 * A page of an app. Use a named path, in the style of React Router:
 *   { path: "/a/academy/mission/:id", render: ({ id }) => <Mission id={id!} /> }
 * The page can also read the values with useParams().
 * Community apps must keep their pages under /a/<id>/. Official apps, such as Projects, can use short paths.
 */
export type Route = PathRoute | PatternRoute;

export interface PathRoute {
  /** A named path: ":name" for one part, ":name?" for an optional last part, "*" for the rest of the path. */
  path: string;
  pattern?: undefined;
  render: (params: RouteParams) => ReactNode;
}

/** The older style. It still works. New apps should use `path`. */
export interface PatternRoute {
  /** Matched against the path. Capture groups go to render(). Named groups also go to useParams(). */
  pattern: RegExp;
  path?: undefined;
  render: (match: RegExpMatchArray) => ReactNode;
}

export interface ClientApp {
  /** The same id as the app's server side. */
  id: string;
  name: string;
  /**
   * The app's icon in the app rail, as a Lucide name for Icon, such as "projects".
   * Apps with an icon or a Mark show in the rail. Apps without one, such as the colophon, do not.
   */
  icon?: string;
  /** A custom icon for the app rail, such as a brand mark. Draw it with currentColor at 16 by 16. */
  Mark?: ComponentType<{ className?: string }>;
  /** Where the rail icon goes. Default: "/" for the first app with a home page, otherwise /a/<id>. */
  home?: string;
  /**
   * Where the app sits in the rail. "apps" (the default) puts it with the other apps, in install order.
   * "end" puts it in its own group at the end of the app list, below a divider. Use it for an outside tool, such as the CMS app.
   * "footer" puts its icon at the bottom of the rail, above Settings. Use it for an app that serves the whole site, such as Advisory.
   * The primary app stays at the top either way.
   */
  railPlacement?: "apps" | "end" | "footer";
  /**
   * True to close the app panel while the app is open, so its page sits right of the app rail,
   * such as an outside tool in a frame. The person's saved panel choice does not change.
   * Ctrl+B or Cmd+B still opens the panel on the app's pages.
   */
  collapsePanel?: boolean;
  /**
   * True when a path belongs to this app, so the rail lights it and the panel shows its items.
   * Default: the home path, paths under /a/<id>/, and the app's routes.
   */
  ownsPath?: (path: string) => boolean;
  /** Wraps the signed-in shell, for the app's own state, such as the current company's projects. */
  Provider?: ComponentType<{ children: ReactNode }>;
  /**
   * The app's home page. The first app with a home page shows it at "/". Every other app shows it at /a/<id>.
   * Link to /a/<id> to reach it: the shell sends that path to "/" when the app owns "/".
   */
  Home?: ComponentType;
  /** Pages. The first route that matches the path wins. */
  routes?: Route[];
  /** Pages that work without sign-in, by exact path, such as /colophon. Community apps must use paths under /a/<id>/. */
  publicRoutes?: Record<string, ComponentType>;
  nav?: NavItem[];
  /** Groups in the app's panel, below the main items, such as pinned and recent projects. Shows when the app is active. */
  SidebarSection?: ComponentType;
  commands?: Command[];
  /** Sections that the app adds to Company settings. Each shows in the side panel and opens at /settings/company/<id>. */
  companySettingsTabs?: CompanySettingsTab[];
}

export function defineClientApp(app: ClientApp): ClientApp {
  return app;
}

/** One entry of the app directory, from directory/apps.json. */
export interface DirectoryApp {
  id: string;
  name: string;
  summary: string;
  category: string;
  status: "built-in" | "available" | "planned" | "example";
  publisher: string;
  repo: string;
  /** The plan the app needs, such as "director". Missing: the app is free. */
  plan?: PaidPlan;
}

/** What the shell shares with apps. */
export interface Shell {
  me: User | null;
  config: AppConfig;
  apps: readonly ClientApp[];
  /** The id of the deploy's primary app, from "primary" in openact.apps.json. Null when there is none. */
  primary: string | null;
  /** The app directory, for the Apps page. Empty when the host does not pass it. */
  directory: readonly DirectoryApp[];
  /** Opens a shell dialog. "companySettings" and "account" go to their sections of the Settings page. */
  open: (dialog: "account" | "newCompany" | "companySettings") => void;
  /** Opens an app command, such as search. */
  runCommand: (id: string) => void;
}

export const ShellContext = createContext<Shell | null>(null);

export function useShell(): Shell {
  const s = useContext(ShellContext);
  if (!s) throw new Error("useShell needs the OpenAct shell.");
  return s;
}
