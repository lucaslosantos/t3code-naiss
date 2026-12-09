// Fork-only: a project's review workflows, kept in its machine's server settings so they survive
// a cleared browser storage and show on every client.
import { ReviewWorkflows, type EnvironmentId, type ProjectId } from "@t3tools/contracts";
import { useAtomValue } from "@effect/atom-react";
import { runAtomCommand } from "@t3tools/client-runtime/state/runtime";
import { useEffect } from "react";

import { getLocalStorageItem } from "~/hooks/useLocalStorage";
import { useEnvironmentSettings } from "~/hooks/useSettings";
import { appAtomRegistry } from "~/rpc/atomRegistry";
import { serverEnvironment } from "~/state/server";
import {
  deleteReviewWorkflowIn,
  EMPTY_REVIEW_WORKFLOWS,
  reviewWorkflowsStorageKey,
  saveReviewWorkflowIn,
  withStandardWorkflow,
  type ReviewWorkflow,
} from "./reviewWorkflows.logic";

/** The patch replaces the whole map, so a write merges into the loaded copy and never runs before it. */
async function writeProjectWorkflows(
  environmentId: EnvironmentId,
  projectId: ProjectId,
  next: ReviewWorkflows,
) {
  const latest = appAtomRegistry.get(serverEnvironment.settingsValueAtom(environmentId));
  if (!latest) return;
  await runAtomCommand(appAtomRegistry, serverEnvironment.updateSettings, {
    environmentId,
    input: { patch: { reviewWorkflows: { ...latest.reviewWorkflows, [projectId]: next } } },
  });
}

function readBrowserCopy(environmentId: EnvironmentId, projectId: ProjectId) {
  try {
    return getLocalStorageItem(
      reviewWorkflowsStorageKey(environmentId, projectId),
      ReviewWorkflows,
    );
  } catch {
    return null;
  }
}

export function useProjectReviewWorkflows(
  environmentId: EnvironmentId,
  projectId: ProjectId,
  standard: ReviewWorkflow,
) {
  const loaded = useAtomValue(serverEnvironment.settingsValueAtom(environmentId)) !== null;
  const stored = useEnvironmentSettings(
    environmentId,
    (settings) => settings.reviewWorkflows[projectId],
  );
  const write = (next: ReviewWorkflows) => writeProjectWorkflows(environmentId, projectId, next);
  const missing = loaded && stored === undefined;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- moves workflows saved in this browser before they lived in server settings
  useEffect(() => {
    if (!missing) return;
    const browserCopy = readBrowserCopy(environmentId, projectId);
    if (browserCopy && browserCopy.workflows.length > 0) {
      void writeProjectWorkflows(environmentId, projectId, browserCopy);
    }
  }, [environmentId, projectId, missing]);

  const current = withStandardWorkflow(stored ?? EMPTY_REVIEW_WORKFLOWS, standard);
  return {
    state: current,
    save: (workflow: ReviewWorkflow, makeDefault: boolean) =>
      write(saveReviewWorkflowIn(current, workflow, makeDefault)),
    remove: (id: string) => write(deleteReviewWorkflowIn(current, id)),
  };
}
