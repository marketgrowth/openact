import { CopyError, HttpError, copyStatements, fileCopier, newId, nowIso, type Env } from "@openact/core/server";
import { parsePolicy } from "../shared/agent-policy";
import { copyProjects } from "./duplicate";

/*
 * Save a copy: a person who can see a project copies it into another company, such as a viewer who takes a template
 * project home to their own company. The copy has the name, description, color, visibility, columns, tasks, notes,
 * dates and task files. It leaves out people, assignees, invitations and AI history. The person owns the copy.
 * The copy is a snapshot: later changes to the original do not reach it.
 */

/** One copy carries at most this many files, and at most this many bytes. */
export const COPY_MAX_FILES = 200;
export const COPY_MAX_BYTES = 100 * 1024 * 1024;

/** Copies one project and returns the id of the copy. The caller checks access to the project and to the new company first. */
export async function copyProjectInto(
  env: Env,
  from: { companyId: string; projectId: string },
  into: { companyId: string; workspaceId: string | null; userId: string }
): Promise<string> {
  const co = await env.DB.prepare("SELECT ai_defaults FROM companies WHERE id = ?").bind(into.companyId).first<{ ai_defaults: string }>();
  const files = fileCopier(env, {
    maxFiles: COPY_MAX_FILES,
    maxBytes: COPY_MAX_BYTES,
    tooMany: `This project has more than ${COPY_MAX_FILES} files, so it is too large to copy.`,
    tooLarge: `The files in this project are larger than ${Math.round(COPY_MAX_BYTES / 1024 / 1024)} MB, so it is too large to copy.`
  });
  // copyProjects takes the first new id for the project itself.
  let id: string | null = null;
  try {
    await copyProjects(
      env,
      {
        fromId: from.companyId,
        toId: into.companyId,
        userId: into.userId,
        now: nowIso(),
        newId: () => {
          const next = newId();
          id ??= next;
          return next;
        },
        copyStatements: (sql, rows, ...binds) => copyStatements(env.DB, sql, rows, ...binds),
        copyFiles: files.copyFiles
      },
      { projectId: from.projectId, workspaceId: into.workspaceId, aiPolicy: JSON.stringify(parsePolicy(co?.ai_defaults)) }
    );
  } catch (e) {
    // The rows go in with one batch, so only the files can stay behind.
    await files.undo().catch((err) => console.error("[openact] Could not remove the files of a failed project copy", err));
    if (e instanceof CopyError) throw new HttpError(e.status, e.message);
    throw e;
  }
  if (!id) throw new HttpError(404, "This project does not exist.");
  return id;
}
