import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { twMerge } from "tailwind-merge";

/*
 * The app rail is icon width in both states. The app panel beside it collapses, and that sets
 * data-collapsible="icon" on the wrapper around both columns. SidebarMenuButton forces size-8 and p-2 on every
 * button under that wrapper, so without an override the rail's buttons lose their padding room and the 32px
 * company logo and avatar are squeezed into a 16px box.
 */

const SIDEBAR = readFileSync("packages/ui/src/shell/Sidebar.tsx", "utf8");

/** The base classes of SidebarMenuButton, copied from the component. */
const BUTTON_BASE = readFileSync("packages/ui/src/components/sidebar.tsx", "utf8").match(/const sidebarMenuButtonVariants = cva\(\s*"([^"]+)"/)?.[1] ?? "";

test("the shared rail button class keeps its own padding while the panel is collapsed", () => {
  const rail = SIDEBAR.match(/const RAIL_BUTTON = "([^"]+)"/)?.[1];
  assert.ok(rail, "Sidebar.tsx must define RAIL_BUTTON.");
  assert.match(rail!, /group-data-\[collapsible=icon\]:p-0!/, "The rail must name the collapsed state, or the collapsed padding wins.");
});

test("no rail button sets the padding without naming the collapsed state", () => {
  // A bare "justify-center p-0" loses to the collapsed rule, which carries !important and a higher specificity.
  assert.equal(SIDEBAR.includes('className="justify-center p-0"'), false, "Use RAIL_BUTTON, which also names the collapsed state.");
});

test("the rail class actually replaces the collapsed padding, and keeps the icon size", () => {
  assert.ok(BUTTON_BASE.includes("group-data-[collapsible=icon]:p-2!"), "The component still forces padding when collapsed, so the override is still needed.");
  const rail = SIDEBAR.match(/const RAIL_BUTTON = "([^"]+)"/)?.[1] ?? "";
  const merged = twMerge(BUTTON_BASE, rail);
  assert.equal(merged.includes("group-data-[collapsible=icon]:p-2!"), false, "cn() must drop the collapsed padding.");
  assert.ok(merged.includes("group-data-[collapsible=icon]:p-0!"), "The rail padding must survive the merge.");
  // The rail is one icon wide, and the company mark is 32px, so the button stays 32px with no padding around it.
  assert.ok(merged.includes("group-data-[collapsible=icon]:size-8!"), "The collapsed size must stay, so the mark fills the button exactly.");
});

test("the company mark and the avatar on the rail are the full button size", () => {
  assert.match(SIDEBAR, /<CompanyMark company=\{railMark\(current, ws\.currentWorkspace\)\} \/>/);
  assert.match(SIDEBAR, /<Avatar id=\{me\.id\} name=\{name\} size=\{32\} \/>/);
});
