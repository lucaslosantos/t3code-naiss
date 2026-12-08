// Fork-only: the issue picked in a new thread's composer, linked once the thread exists.
import type { IssueListEntry, ScopedThreadRef } from "@t3tools/contracts";
import { create } from "zustand";

import { threadEnvironment } from "~/state/threads";
import { useAtomCommand } from "~/state/use-atom-command";

export type PickedIssue = Pick<
  IssueListEntry,
  "tracker" | "host" | "scope" | "key" | "projectId" | "url" | "displayKey" | "title"
>;

interface PendingDraftIssues {
  readonly byDraft: Readonly<Record<string, PickedIssue>>;
}

export const usePendingDraftIssues = create<PendingDraftIssues>(() => ({ byDraft: {} }));

export function setPendingDraftIssue(draftId: string, issue: PickedIssue | null) {
  usePendingDraftIssues.setState(({ byDraft }) => {
    const { [draftId]: _removed, ...rest } = byDraft;
    return { byDraft: issue === null ? rest : { ...rest, [draftId]: issue } };
  });
}

export const issueLinkInput = (issue: PickedIssue) => ({
  tracker: issue.tracker,
  host: issue.host,
  scope: issue.scope,
  key: issue.key,
});

/** The text a picked issue puts at the top of the prompt, so the agent knows what to work on. */
export const issuePromptLine = (issue: PickedIssue) =>
  `[${issue.displayKey}](${issue.url}) ${issue.title}`;

/** Links the draft's picked issue to the thread its first send created. */
export function useLinkPendingDraftIssue() {
  const link = useAtomCommand(threadEnvironment.linkIssue, { reportFailure: false });
  return (draftId: string | null, threadRef: ScopedThreadRef) => {
    if (draftId === null) return;
    const issue = usePendingDraftIssues.getState().byDraft[draftId];
    if (issue === undefined) return;
    setPendingDraftIssue(draftId, null);
    void link({
      environmentId: threadRef.environmentId,
      input: {
        threadId: threadRef.threadId,
        ...issueLinkInput(issue),
        projectId: issue.projectId,
        url: issue.url,
        displayKey: issue.displayKey,
        title: issue.title,
        source: "manual",
      },
    });
  };
}
