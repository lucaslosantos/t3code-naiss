// Fork-only: sidebar spaces. Pure rules; state lives in spacesStore.ts.
import {
  SIDEBAR_SECTION_COLORS,
  type SidebarSectionColor,
  type SidebarSpace,
} from "@t3tools/contracts";

/** "Everything" is the space before the user's own: every project, as before spaces. */
const EVERYTHING_SPACE_ID = null;
export type SpaceId = string | null;

/** The switcher's stops, in order: Everything, then each space. */
function spaceStops(spaces: readonly SidebarSpace[]): SpaceId[] {
  return [EVERYTHING_SPACE_ID, ...spaces.map((space) => space.id)];
}

/** A space that was deleted, maybe on another device, reads as Everything. */
export function resolveActiveSpace(
  spaces: readonly SidebarSpace[],
  activeId: SpaceId,
): SidebarSpace | null {
  return activeId === null ? null : (spaces.find((space) => space.id === activeId) ?? null);
}

/** One step left or right; the ends stop rather than wrap, like Arc. */
export function stepSpace(
  spaces: readonly SidebarSpace[],
  activeId: SpaceId,
  direction: -1 | 1,
): SpaceId {
  const stops = spaceStops(spaces);
  const index = Math.max(0, stops.indexOf(resolveActiveSpace(spaces, activeId)?.id ?? null));
  return stops[Math.min(stops.length - 1, Math.max(0, index + direction))] ?? null;
}

/**
 * The project picker narrows inside the active space: its keys count only where the space has
 * them, and with none left the whole space shows.
 */
export function scopeKeysWithinSpace(
  space: SidebarSpace | null,
  pickerKeys: readonly string[],
): readonly string[] {
  if (space === null) return pickerKeys;
  const narrowed = pickerKeys.filter((key) => space.projectKeys.includes(key));
  return narrowed.length > 0 ? narrowed : space.projectKeys;
}

/**
 * Where to go to show a thread the current space hides: the current space when it has the
 * project, else the first space that does, else Everything. Everything stays put.
 */
export function spaceForProject(
  spaces: readonly SidebarSpace[],
  activeId: SpaceId,
  projectKey: string | null,
): SpaceId {
  const active = resolveActiveSpace(spaces, activeId);
  // Everything already holds every project.
  if (active === null || projectKey === null) return active?.id ?? EVERYTHING_SPACE_ID;
  if (active.projectKeys.includes(projectKey)) return active.id;
  return spaces.find((space) => space.projectKeys.includes(projectKey))?.id ?? EVERYTHING_SPACE_ID;
}

/** New spaces take the first color no space uses yet, so neighbors differ. */
export function nextSpaceColor(spaces: readonly SidebarSpace[]): SidebarSectionColor {
  const used = new Set(spaces.map((space) => space.color));
  const colors = SIDEBAR_SECTION_COLORS.filter((color) => color !== "gray");
  return colors.find((color) => !used.has(color)) ?? colors[spaces.length % colors.length]!;
}

export function saveSpaceIn(
  spaces: readonly SidebarSpace[],
  space: SidebarSpace,
): readonly SidebarSpace[] {
  return spaces.some((candidate) => candidate.id === space.id)
    ? spaces.map((candidate) => (candidate.id === space.id ? space : candidate))
    : [...spaces, space];
}

export function removeSpaceIn(
  spaces: readonly SidebarSpace[],
  id: string,
): readonly SidebarSpace[] {
  return spaces.filter((space) => space.id !== id);
}

export function moveSpaceIn(
  spaces: readonly SidebarSpace[],
  id: string,
  direction: -1 | 1,
): readonly SidebarSpace[] {
  const index = spaces.findIndex((space) => space.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= spaces.length) return spaces;
  const next = [...spaces];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

/** Inside a space the project picker offers only the space's projects. */
export function projectScopeItemsInSpace<T extends { readonly value: string }>(
  items: readonly T[],
  space: SidebarSpace | null,
  isProjectItem: (item: T) => boolean,
): readonly T[] {
  if (space === null) return items;
  return items.filter((item) => !isProjectItem(item) || space.projectKeys.includes(item.value));
}
