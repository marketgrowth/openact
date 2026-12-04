import { appService, companyAppState, hasPermission, type Env } from "./util";

/*
 * The optional link to the Docs app. Docs is a paid app in another repository, so Projects never imports it.
 * It reads Docs through appService("docs", "library"), as eSign does. Without Docs, or when Docs is off
 * for the company, or when the person cannot see docs, every function here answers "not available".
 */

/** The part of the Docs library service that Projects uses. Keep it in step with apps/docs/src/server/library-service.ts. */
export interface DocsLibraryService {
  listPdfs(
    env: Env,
    companyId: string,
    opts?: { query?: string; limit?: number }
  ): Promise<Array<{ id: string; title: string; name: string; size: number; folder: string | null; updatedAt: string }>>;
  readPdf(env: Env, companyId: string, docId: string): Promise<{ title: string; name: string; bytes: Uint8Array } | null>;
}

/** The Docs library, when Docs is installed, on for the company, and the person has docs.view. Null otherwise. */
export async function docsForPerson(env: Env, companyId: string | null, userId: string): Promise<DocsLibraryService | null> {
  if (!companyId) return null;
  const lib = appService<DocsLibraryService>("docs", "library");
  if (!lib) return null;
  if (!(await companyAppState(env, companyId)).enabled("docs")) return null;
  return (await hasPermission(env, companyId, userId, "docs.view")) ? lib : null;
}
