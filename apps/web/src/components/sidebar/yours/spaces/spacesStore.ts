// Fork-only: the spaces live in the primary machine's server settings, so every window and device
// shares them and a cleared browser storage keeps them. Which space is open is per window.
import type { SidebarMainSpace, SidebarSpace, SidebarSpacePlacements } from "@t3tools/contracts";
import { useAtomValue } from "@effect/atom-react";
import * as Schema from "effect/Schema";
import { create } from "zustand";

import {
  getLocalStorageItem,
  useLocalStorage,
  writeLocalStorageValue,
} from "~/hooks/useLocalStorage";
import { useUpdatePrimarySettings } from "~/hooks/useSettings";
import { appAtomRegistry } from "~/rpc/atomRegistry";
import { primaryServerSettingsAtom } from "~/state/server";
import { useUiStateStore } from "~/uiStateStore";
import {
  moveSpaceIn,
  placeInSpace,
  removeSpaceIn,
  resolveActiveSpace,
  saveSpaceIn,
  stepSpace,
  type SpaceId,
} from "./spaces.logic";

const ACTIVE_SPACE_KEY = "t3code:sidebar:active-space";
const ActiveSpaceId = Schema.NullOr(Schema.String);

export function useSpaces(): readonly SidebarSpace[] {
  return useAtomValue(primaryServerSettingsAtom).sidebarSpaces;
}

/** Main's own name and look, or null for the default house named Main. */
export function useMainSpace(): SidebarMainSpace | null {
  return useAtomValue(primaryServerSettingsAtom).sidebarMainSpace;
}

export function useSpacePlacements(): SidebarSpacePlacements {
  return useAtomValue(primaryServerSettingsAtom).sidebarSpacePlacements;
}

function useActiveSpaceId(): SpaceId {
  return useLocalStorage(ACTIVE_SPACE_KEY, null, ActiveSpaceId)[0];
}

export function useActiveSpace(): SidebarSpace | null {
  return resolveActiveSpace(useSpaces(), useActiveSpaceId());
}

function readSpaces(): readonly SidebarSpace[] {
  return appAtomRegistry.get(primaryServerSettingsAtom).sidebarSpaces;
}

function readPlacements(): SidebarSpacePlacements {
  return appAtomRegistry.get(primaryServerSettingsAtom).sidebarSpacePlacements;
}

export function readActiveSpaceId(): SpaceId {
  let stored: SpaceId = null;
  try {
    stored = getLocalStorageItem(ACTIVE_SPACE_KEY, ActiveSpaceId);
  } catch {
    // Unreadable storage reads as Everything.
  }
  return resolveActiveSpace(readSpaces(), stored)?.id ?? null;
}

/** The sidebar list slides in from the side the new space sits on. */
function slideSidebarList(direction: -1 | 1) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const list = document.querySelector<HTMLElement>(
    '[data-spaces-swipe] [data-slot="sidebar-content"]',
  );
  list?.animate(
    [
      { transform: `translateX(${direction * 28}px)`, opacity: 0.35 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
  );
}

export function switchSpace(id: SpaceId) {
  const spaces = readSpaces();
  const from = readActiveSpaceId();
  if (from === id) return;
  const stops = [null, ...spaces.map((space) => space.id)];
  writeLocalStorageValue(ACTIVE_SPACE_KEY, id, null, ActiveSpaceId);
  // The project picker narrows inside a space; a new space starts with all of its projects.
  useUiStateStore.getState().setSidebarProjectScopeKeys([]);
  slideSidebarList(stops.indexOf(id) > stops.indexOf(from) ? 1 : -1);
}

export function canStepActiveSpace(direction: -1 | 1): boolean {
  const from = readActiveSpaceId();
  return stepSpace(readSpaces(), from, direction) !== from;
}

export function stepActiveSpace(direction: -1 | 1) {
  switchSpace(stepSpace(readSpaces(), readActiveSpaceId(), direction));
}

/** Each settings patch replaces a whole value, so every write starts from the latest copy. */
export function useSpaceActions() {
  const updateSettings = useUpdatePrimarySettings();
  return {
    save: (space: SidebarSpace) =>
      updateSettings({ sidebarSpaces: saveSpaceIn(readSpaces(), space) }),
    remove: (id: string) => {
      if (readActiveSpaceId() === id) switchSpace(null);
      const next = removeSpaceIn(readSpaces(), readPlacements(), id);
      return updateSettings({
        sidebarSpaces: next.spaces,
        sidebarSpacePlacements: next.placements,
      });
    },
    move: (id: string, direction: -1 | 1) =>
      updateSettings({ sidebarSpaces: moveSpaceIn(readSpaces(), id, direction) }),
    /** Keys from threadPlacementKey or groupPlacementKey. */
    place: (keys: readonly string[], spaceId: SpaceId) =>
      updateSettings({ sidebarSpacePlacements: placeInSpace(readPlacements(), keys, spaceId) }),
    /** Null puts Main back to the house named Main. */
    saveMain: (main: SidebarMainSpace | null) => updateSettings({ sidebarMainSpace: main }),
    replaceAll: (spaces: readonly SidebarSpace[], placements: SidebarSpacePlacements) =>
      updateSettings({ sidebarSpaces: spaces, sidebarSpacePlacements: placements }),
  };
}

export type SpaceDialogRequest =
  | { readonly kind: "create" }
  | { readonly kind: "main" }
  | { readonly kind: "edit"; readonly space: SidebarSpace };

/** The open space dialog; the switcher hosts it, the command palette opens it too. */
export const useSpaceDialog = create<{ request: SpaceDialogRequest | null }>(() => ({
  request: null,
}));

export function openSpaceDialog(request: SpaceDialogRequest | null) {
  useSpaceDialog.setState({ request });
}
