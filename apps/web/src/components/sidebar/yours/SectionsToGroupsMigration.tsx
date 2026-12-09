// Fork-only: turns this device's old sidebar sections into thread groups as their threads load.
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { runAtomCommand } from "@t3tools/client-runtime/state/runtime";
import { useEffect } from "react";

import { useClientSettings, useClientSettingsHydrated } from "~/hooks/useSettings";
import { appAtomRegistry } from "~/rpc/atomRegistry";
import { useQuietThreadShells } from "~/state/entities";
import { serverEnvironment } from "~/state/server";
import { threadEnvironment } from "~/state/threads";
import { planSectionMigration } from "./sectionsToGroups.logic";
import { readThreadGroupLooks } from "./threadGroupLook";

// Threads whose move is in flight, so a re-render before the tags clear does not repeat it.
const moving = new Set<string>();

export function SectionsToGroupsMigration() {
  const hydrated = useClientSettingsHydrated();
  const sections = useClientSettings((settings) => settings.sidebarCustomSections);
  const threads = useQuietThreadShells();
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- writes loaded threads' old section tags to the server as groups
  useEffect(() => {
    if (!hydrated || sections.length === 0) return;
    const plan = planSectionMigration(
      sections,
      threads.filter(
        (thread) => !moving.has(scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id))),
      ),
      readThreadGroupLooks,
    );
    if (plan.moves.length === 0) return;
    for (const { thread } of plan.moves)
      moving.add(scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id)));
    const environmentIds = new Set(plan.moves.map(({ thread }) => thread.environmentId));
    void (async () => {
      // Groups must be on before a machine accepts them.
      await Promise.all(
        [...environmentIds].map((environmentId) => {
          const looks = plan.looks.get(environmentId);
          return runAtomCommand(
            appAtomRegistry,
            serverEnvironment.updateSettings,
            {
              environmentId,
              input: {
                patch: {
                  threadGroupsEnabled: true,
                  ...(looks
                    ? { threadGroupLooks: { ...readThreadGroupLooks(environmentId), ...looks } }
                    : {}),
                },
              },
            },
            { reportFailure: false },
          );
        }),
      );
      for (const { thread, group, staleTags } of plan.moves) {
        const key = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
        const target = { environmentId: thread.environmentId };
        if (group) {
          const result = await runAtomCommand(
            appAtomRegistry,
            threadEnvironment.setGroup,
            { ...target, input: { threadId: thread.id, group, expectedGroup: null } },
            { reportFailure: false },
          );
          if (result._tag === "Failure") {
            moving.delete(key);
            continue;
          }
        }
        for (const tag of staleTags) {
          await runAtomCommand(
            appAtomRegistry,
            threadEnvironment.setTag,
            { ...target, input: { threadId: thread.id, tag, tagged: false } },
            { reportFailure: false },
          );
        }
      }
    })();
  }, [hydrated, sections, threads]);
  return null;
}
