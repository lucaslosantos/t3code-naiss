// Fork-only: carry a thread, a selection or a whole group to another space while dragging it,
// like Arc. Resting on a space tab opens that space with the item still in hand; letting go on a
// tab, or anywhere in the sidebar after the space changed, moves it there. The sidebar's pointer
// sensor calls these outside React, so state lives in a store.
import { create } from "zustand";

import { useThreadSelectionStore } from "~/threadSelectionStore";
import type { SpaceId } from "./spaces.logic";
import { readActiveSpaceId, switchSpace } from "./spacesStore";

const HOVER_SWITCH_MS = 450;
const MAIN_DROP_ID = "main";

export interface SpaceDragItem {
  readonly groupId: string | null;
  /** Scoped thread keys, as the sidebar keys its rows. */
  readonly threadKeys: readonly string[];
}

export const useSpaceDrag = create<{
  readonly item: SpaceDragItem | null;
  readonly origin: SpaceId;
  readonly hover: SpaceId | undefined;
}>(() => ({ item: null, origin: null, hover: undefined }));

let moveItem: ((item: SpaceDragItem, space: SpaceId) => void) | null = null;
/** useSidebarSpaces owns the threads and the settings writes, so it does the moving. */
export function registerSpaceDragMover(mover: typeof moveItem) {
  moveItem = mover;
}

export const spaceDropId = (space: SpaceId) => space ?? MAIN_DROP_ID;

// Hit-test by bounds: the lifted row can sit over the tabs and hide them from elementFromPoint.
const under = (point: { x: number; y: number }, selector: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)].find((element) => {
    const rect = element.getBoundingClientRect();
    return (
      point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom
    );
  });

const spaceAt = (point: { x: number; y: number }): SpaceId | undefined => {
  const id = under(point, "[data-space-drop]")?.dataset.spaceDrop;
  return id === undefined ? undefined : id === MAIN_DROP_ID ? null : id;
};

let hoverTimer: ReturnType<typeof setTimeout> | undefined;

/** True while the pointer is on a space tab, so the list holds still under it. */
export function spaceDragMove(
  point: { x: number; y: number },
  dragKey: string | null,
  groupThreads: (
    key: string,
  ) => ReadonlyArray<{ readonly group?: { readonly id: string } | null | undefined }>,
): boolean {
  if (dragKey === null) return false;
  if (useSpaceDrag.getState().item === null) {
    const groupId = groupThreads(dragKey)[0]?.group?.id ?? null;
    const selected = useThreadSelectionStore.getState().selectedThreadKeys;
    useSpaceDrag.setState({
      item: {
        groupId,
        threadKeys: groupId ? [] : selected.has(dragKey) ? [...selected] : [dragKey],
      },
      origin: readActiveSpaceId(),
    });
  }
  const hover = spaceAt(point);
  if (hover !== useSpaceDrag.getState().hover) {
    clearTimeout(hoverTimer);
    useSpaceDrag.setState({ hover });
    if (hover !== undefined && hover !== readActiveSpaceId()) {
      hoverTimer = setTimeout(() => switchSpace(hover), HOVER_SWITCH_MS);
    }
  }
  return hover !== undefined;
}

/** True when the drop landed on a space tab, which takes the place of the list's own drop. */
export function spaceDragDrop(point: { x: number; y: number }): boolean {
  const { item, origin } = useSpaceDrag.getState();
  endSpaceDrag();
  if (item === null || moveItem === null) return false;
  const target = spaceAt(point);
  if (target !== undefined) {
    moveItem(item, target);
    return true;
  }
  const active = readActiveSpaceId();
  if (active !== origin && under(point, "[data-spaces-swipe]")) moveItem(item, active);
  return false;
}

export function endSpaceDrag() {
  clearTimeout(hoverTimer);
  if (useSpaceDrag.getState().item !== null)
    useSpaceDrag.setState({ item: null, hover: undefined });
}
