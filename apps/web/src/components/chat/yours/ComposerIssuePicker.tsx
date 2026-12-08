// Fork-only: pick a tracker issue (Linear first) from the composer, Conductor-style, with ⌘I.
import { useAtomValue } from "@effect/atom-react";
import { threadIssueKeysEqual } from "@t3tools/contracts";
import type { EnvironmentId, IssueListEntry, ProjectId, ScopedThreadRef } from "@t3tools/contracts";
import { CheckIcon, CircleDotIcon } from "lucide-react";
import { T, useGT } from "gt-react";
import { useState } from "react";

import { ComposerContextLabel } from "~/components/ComposerContextLabel";
import { IssueStateGlyph, issueTrackerPresentation } from "~/components/issue/issuePresentation";
import {
  Combobox,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
  ComboboxSearchInput,
  ComboboxStatus,
  ComboboxTrigger,
} from "~/components/ui/combobox";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { shortcutLabelForCommand } from "~/keybindings";
import { useServerConfigs, useThreadShell } from "~/state/entities";
import { issueEnvironment } from "~/state/issues";
import { useDebouncedValue } from "~/state/queries";
import { useEnvironmentQuery } from "~/state/query";
import { primaryServerKeybindingsAtom } from "~/state/server";
import { threadEnvironment } from "~/state/threads";
import { useAtomCommand } from "~/state/use-atom-command";

import { ComposerControl, type ComposerControlSize } from "../ComposerControl";
import { useComposerMenuProps } from "../composerEventScope";
import {
  issueLinkInput,
  issuePromptLine,
  setPendingDraftIssue,
  usePendingDraftIssues,
  type PickedIssue,
} from "./composerIssueLink";

const SEARCH_DEBOUNCE_MS = 200;

export function ComposerIssuePicker({
  environmentId,
  projectId,
  routeKind,
  routeThreadRef,
  draftId,
  size,
  onPromptEdit,
}: {
  environmentId: EnvironmentId;
  projectId: ProjectId | null;
  routeKind: "draft" | "server";
  routeThreadRef: ScopedThreadRef | null;
  draftId: string | null;
  size: ComposerControlSize;
  onPromptEdit: (edit: (prompt: string) => string) => void;
}) {
  const issuesSupported =
    useServerConfigs().get(environmentId)?.environment.capabilities.issues === true;
  if (!issuesSupported || projectId === null) return null;
  if (routeKind === "draft" ? draftId === null : routeThreadRef === null) return null;
  return (
    <IssuePicker
      environmentId={environmentId}
      projectId={projectId}
      threadRef={routeKind === "server" ? routeThreadRef : null}
      draftId={routeKind === "draft" ? draftId : null}
      size={size}
      onPromptEdit={onPromptEdit}
    />
  );
}

function IssuePicker({
  environmentId,
  projectId,
  threadRef,
  draftId,
  size,
  onPromptEdit,
}: {
  environmentId: EnvironmentId;
  projectId: ProjectId;
  threadRef: ScopedThreadRef | null;
  draftId: string | null;
  size: ComposerControlSize;
  onPromptEdit: (edit: (prompt: string) => string) => void;
}) {
  const gt = useGT();
  const menuProps = useComposerMenuProps();
  const shortcutLabel = shortcutLabelForCommand(
    useAtomValue(primaryServerKeybindingsAtom),
    "composer.issue",
  );
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchQuery = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS);

  const thread = useThreadShell(threadRef);
  const draftIssue = usePendingDraftIssues((state) =>
    draftId === null ? undefined : state.byDraft[draftId],
  );
  const picked: PickedIssue | undefined = threadRef === null ? draftIssue : thread?.issues?.[0];
  const isPicked = (issue: PickedIssue) =>
    threadRef === null
      ? draftIssue !== undefined && threadIssueKeysEqual(draftIssue, issue)
      : (thread?.issues ?? []).some((link) => threadIssueKeysEqual(link, issue));

  const link = useAtomCommand(threadEnvironment.linkIssue);
  const unlink = useAtomCommand(threadEnvironment.unlinkIssue);

  // Read only while open, so a resting composer never asks the tracker for anything.
  const list = useEnvironmentQuery(
    open
      ? issueEnvironment.list({
          environmentId,
          input: {
            state: "open",
            projectId,
            limit: 30,
            ...(searchQuery ? { query: searchQuery.slice(0, 200) } : {}),
          },
        })
      : null,
  );
  // Keep the last answer on screen while a new search loads, so typing doesn't blank the list.
  const [lastData, setLastData] = useState(list.data);
  if (list.data !== null && list.data !== lastData) setLastData(list.data);
  const data = list.data ?? (open ? lastData : null);
  const entries = data?.entries ?? [];
  const noTracker = data !== null && data.trackers.length === 0;

  const choose = (issue: PickedIssue) => {
    setOpen(false);
    setQuery("");
    const line = issuePromptLine(issue);
    if (isPicked(issue)) {
      onPromptEdit((prompt) =>
        prompt.startsWith(line) ? prompt.slice(line.length).replace(/^\n+/, "") : prompt,
      );
      if (threadRef === null) {
        if (draftId !== null) setPendingDraftIssue(draftId, null);
      } else {
        void unlink({
          environmentId,
          input: { threadId: threadRef.threadId, ...issueLinkInput(issue) },
        });
      }
      return;
    }
    onPromptEdit((prompt) => {
      // Swap the previous pick's line rather than stacking a second one.
      const previous = picked === undefined ? null : issuePromptLine(picked);
      const rest =
        previous !== null && prompt.startsWith(previous)
          ? prompt.slice(previous.length).replace(/^\n+/, "")
          : prompt;
      return `${line}\n\n${rest}`;
    });
    if (threadRef === null) {
      if (draftId !== null) setPendingDraftIssue(draftId, issue);
      return;
    }
    void link({
      environmentId,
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

  const TrackerIcon = picked ? issueTrackerPresentation(picked.tracker).Icon : CircleDotIcon;
  const status = list.error
    ? list.error
    : noTracker
      ? gt("Connect Linear in Settings → Issue trackers to pick issues here.")
      : data === null
        ? gt("Loading issues…")
        : null;

  return (
    <Combobox<IssueListEntry>
      items={entries}
      filter={null}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
      value={null}
      onValueChange={(issue) => {
        if (issue) choose(issue);
      }}
      itemToStringLabel={(issue) => (issue ? `${issue.displayKey} ${issue.title}` : "")}
      autoHighlight
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <ComboboxTrigger
              render={<ComposerControl size={size} />}
              className="min-w-0 shrink"
              aria-label={picked ? picked.displayKey : gt("Link an issue")}
              data-composer-shortcut="composer.issue"
            />
          }
        >
          <TrackerIcon aria-hidden className="size-3.5" />
          {picked ? <ComposerContextLabel>{picked.displayKey}</ComposerContextLabel> : null}
        </TooltipTrigger>
        <TooltipPopup>
          {picked ? picked.title : gt("Link an issue")}
          {shortcutLabel ? ` · ${shortcutLabel}` : null}
        </TooltipPopup>
      </Tooltip>
      <ComboboxPopup {...menuProps} side="top" align="end" className="flex w-104 flex-col">
        <ComboboxSearchInput
          placeholder={gt("Search by issue number, title, or description")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <ComboboxEmpty>{status === null ? <T>No open issues found.</T> : null}</ComboboxEmpty>
        <ComboboxList className="max-h-80">
          {(issue: IssueListEntry) => {
            const Icon = issueTrackerPresentation(issue.tracker).Icon;
            return (
              <ComboboxItem key={issue.url} value={issue} selectedFill={false}>
                <Icon aria-hidden className="size-3.5 text-muted-foreground" />
                <IssueStateGlyph state={issue.state} className="size-3.5" />
                <span className="shrink-0 font-mono text-muted-foreground text-xs tabular-nums">
                  {issue.displayKey}
                </span>
                <span className="min-w-0 flex-1 truncate">{issue.title}</span>
                {isPicked(issue) ? (
                  <CheckIcon aria-hidden className="size-3.5 text-foreground" />
                ) : null}
              </ComboboxItem>
            );
          }}
        </ComboboxList>
        {status !== null ? <ComboboxStatus>{status}</ComboboxStatus> : null}
      </ComboboxPopup>
    </Combobox>
  );
}
