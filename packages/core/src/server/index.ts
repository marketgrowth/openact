/*
 * @openact/core/server: what apps may use on the server.
 * Apps import only from here, never from files inside the core.
 */
export type { AppEnv, Env } from "./env.ts";
export * from "./util.ts";
export { sendEmail, emailLayout, emailButton, type EmailMessage } from "./email.ts";
export { SESSION_COOKIE, sessionMiddleware, authSecret } from "./auth.ts";
export { listCompanies, currentCompanyId, removeFromCompany } from "./companies.ts";
export { companyRole, requireCompanyRole, deletePrefix } from "./data.ts";
export {
  workspaceScope,
  workspaceForNew,
  requireActiveWorkspace,
  memberWorkspaceIds,
  resolveWorkspace,
  defaultWorkspaceId,
  getWorkspace,
  listWorkspaces,
  isWorkspaceApp
} from "./workspaces.ts";
export {
  ProjectRoom,
  registerRoomKind,
  markChanged,
  flushChanges,
  disconnectFromRoom,
  acceptLive,
  assertLiveRequest,
  liveChanges,
  type Viewer,
  type LiveMessage
} from "./live.ts";
export {
  defineServerApp,
  getApps,
  appService,
  runHook,
  toolEffect,
  type ServerApp,
  type AppHooks,
  type AgentTool,
  type ToolContext,
  type ToolOutput,
  type ToolEffect,
  type ContentOrigin
} from "./apps.ts";
export type { ToolInputSchema, PropertySchema } from "./mcp-rpc.ts";
export { agentAccessOn } from "./agents.ts";
export { CopyError, copyStatements, fileCopier, type CompanyCopyContext, type FileCopyLimits } from "./company-copy.ts";
export { createWorker, DAILY_CRON } from "./worker.ts";
export { isSuperAdmin, requireSuperAdmin, loadSite } from "./site.ts";
export { sealSecret, openSecret } from "./secret-box.ts";
export {
  companyAi,
  userAi,
  aiOverride,
  deployAiAllowed,
  ownAiRequiredError,
  companyAllowsMemberKeys,
  checkAiKey,
  companyAiChoice,
  deployAiDefault,
  aiGatewayUrl,
  aiGatewayHeaders,
  type CompanyAiOverride,
  type CompanyAiChoice
} from "./company-ai.ts";
export { aiText, type AiTextMessage, type AiTextRequest, type AiTextResult } from "./ai-text.ts";
export { companyServiceKey, type ServiceKey } from "./service-keys.ts";
export { decisionModel, decisionChoice, deployDecision, siteDecision, type DecisionRun } from "./decision.ts";
export { siteAi, type SiteAiChoice } from "./site-ai.ts";
export { partnerLink, type PartnerLink } from "./partner-link.ts";
export {
  requirePermission,
  hasPermission,
  requireAppOn,
  appOffError,
  planRequiredError,
  appPlan,
  siteAppOff,
  companyAppState,
  getCatalog,
  ownItemsOnly,
  type AppInfo,
  type CompanyAppState
} from "./permissions.ts";
export { companyPlan, type CompanyPlanState } from "./plans.ts";
export { partnerClientCompanies, type PartnerClientCompany, type Partner } from "./partners.ts";
export { checkLicense, deployLicense, type LicenseCheck } from "./license.ts";
export { verifyStripeSignature } from "./stripe.ts";
