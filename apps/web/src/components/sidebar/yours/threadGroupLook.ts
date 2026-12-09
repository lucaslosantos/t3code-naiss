// Fork-only: thread group colors and icons, kept in each machine's settings so every client agrees.
import {
  SIDEBAR_SECTION_COLORS,
  type EnvironmentId,
  type SidebarSectionColor,
  type SidebarSectionIcon,
  type ThreadGroupLook,
} from "@t3tools/contracts";

import { useEnvironmentSettings, useUpdateEnvironmentSettings } from "~/hooks/useSettings";
import { appAtomRegistry } from "~/rpc/atomRegistry";
import { serverEnvironment } from "~/state/server";
import { normalizeSectionColor } from "./SectionIconPicker";

const GROUP_COLORS = SIDEBAR_SECTION_COLORS.filter((color) => color !== "gray");

/** A group nobody colored yet gets a steady color from its id, the same on every client. */
function fallbackGroupColor(groupId: string): SidebarSectionColor {
  let hash = 0;
  for (const char of groupId) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return GROUP_COLORS[Math.abs(hash) % GROUP_COLORS.length]!;
}

interface ResolvedGroupLook {
  readonly color: SidebarSectionColor;
  readonly icon: SidebarSectionIcon | undefined;
}

function resolveGroupLook(groupId: string, look: ThreadGroupLook | undefined): ResolvedGroupLook {
  return {
    color: look ? normalizeSectionColor(look.color) : fallbackGroupColor(groupId),
    icon: look?.icon,
  };
}

export function useThreadGroupLook(environmentId: EnvironmentId, groupId: string) {
  const look = useEnvironmentSettings(
    environmentId,
    (settings) => settings.threadGroupLooks[groupId],
  );
  return resolveGroupLook(groupId, look);
}

export function readThreadGroupLooks(environmentId: EnvironmentId) {
  return appAtomRegistry.get(serverEnvironment.settingsValueAtom(environmentId))?.threadGroupLooks;
}

/** Saves one group's look; the settings patch replaces the whole map, so it merges first. */
export function useSetThreadGroupLook(environmentId: EnvironmentId) {
  const updateSettings = useUpdateEnvironmentSettings(environmentId);
  return (groupId: string, look: ThreadGroupLook) =>
    updateSettings({
      threadGroupLooks: { ...readThreadGroupLooks(environmentId), [groupId]: look },
    });
}
