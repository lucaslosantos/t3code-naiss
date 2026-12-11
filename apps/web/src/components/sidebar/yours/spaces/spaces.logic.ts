// Fork-only: sidebar spaces are places. Every thread and group lives in exactly one space, and
// whatever was never moved lives in Main. Pure rules; state lives in spacesStore.ts.
import {
  SIDEBAR_SECTION_COLORS,
  type SidebarSectionColor,
  type SidebarSpace,
  type SidebarSpacePlacements,
} from "@t3tools/contracts";

/** Main is the space before the user's own; it is not stored, so it can never be deleted. */
const MAIN_SPACE_ID = null;
export type SpaceId = string | null;

/** The fields of a thread shell that decide its space. */
export interface SpaceThread {
  readonly environmentId: string;
  readonly id: string;
  readonly group?: { readonly id: string } | null | undefined;
  readonly lineage: { readonly parentThreadId: string | null };
  readonly delegatedFrom?:
    | { readonly environmentId: string; readonly threadId: string }
    | null
    | undefined;
  readonly projectId: string;
}

export const threadPlacementKey = (thread: Pick<SpaceThread, "environmentId" | "id">) =>
  `thread:${thread.environmentId}:${thread.id}`;
export const groupPlacementKey = (groupId: string) => `group:${groupId}`;

/** A space that was deleted, maybe on another device, reads as Main. */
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
  const stops: SpaceId[] = [MAIN_SPACE_ID, ...spaces.map((space) => space.id)];
  const index = Math.max(0, stops.indexOf(resolveActiveSpace(spaces, activeId)?.id ?? null));
  return stops[Math.min(stops.length - 1, Math.max(0, index + direction))] ?? null;
}

/**
 * Each thread lives in one space. A grouped thread lives with its group (where it was moved, else
 * where most members were moved); a lone thread where it was moved, else with its parent; else Main.
 */
export function createSpaceResolver(input: {
  readonly spaces: readonly SidebarSpace[];
  readonly placements: SidebarSpacePlacements;
  readonly threads: readonly SpaceThread[];
}) {
  const spaceIds = new Set(input.spaces.map((space) => space.id));
  const placed = (key: string): SpaceId => {
    const id = input.placements[key];
    return id !== undefined && spaceIds.has(id) ? id : MAIN_SPACE_ID;
  };
  const byKey = new Map(input.threads.map((thread) => [threadPlacementKey(thread), thread]));
  const groupVotes = new Map<string, Map<SpaceId, number>>();
  for (const thread of input.threads) {
    if (!thread.group) continue;
    const votes = groupVotes.get(thread.group.id) ?? new Map<SpaceId, number>();
    const space = placed(threadPlacementKey(thread));
    votes.set(space, (votes.get(space) ?? 0) + 1);
    groupVotes.set(thread.group.id, votes);
  }
  const groupSpace = (groupId: string): SpaceId => {
    const moved = placed(groupPlacementKey(groupId));
    if (moved !== MAIN_SPACE_ID) return moved;
    // Main counts too, so one moved thread joining a Main group does not carry the group off.
    let best: SpaceId = MAIN_SPACE_ID;
    let bestCount = 0;
    for (const [space, count] of groupVotes.get(groupId) ?? []) {
      if (count > bestCount) [best, bestCount] = [space, count];
    }
    return best;
  };
  const threadSpace = (thread: SpaceThread, depth = 0): SpaceId => {
    if (thread.group) return groupSpace(thread.group.id);
    const moved = placed(threadPlacementKey(thread));
    if (moved !== MAIN_SPACE_ID || depth > 8) return moved;
    const parent =
      thread.lineage.parentThreadId !== null
        ? byKey.get(
            threadPlacementKey({
              environmentId: thread.environmentId,
              id: thread.lineage.parentThreadId,
            }),
          )
        : thread.delegatedFrom
          ? byKey.get(
              threadPlacementKey({
                environmentId: thread.delegatedFrom.environmentId,
                id: thread.delegatedFrom.threadId,
              }),
            )
          : undefined;
    return parent ? threadSpace(parent, depth + 1) : MAIN_SPACE_ID;
  };
  return { threadSpace: (thread: SpaceThread) => threadSpace(thread), groupSpace };
}

/**
 * Server settings deep-merge records, so a removed key would come back. Main is stored as this
 * value instead; any id that names no space reads as Main.
 */
const MAIN_STORED = "";

/**
 * Moves threads, whole groups included, into a space. A grouped thread can only move with its
 * group, so the caller first takes a lone thread out of its group.
 */
export function placeInSpace(
  placements: SidebarSpacePlacements,
  keys: readonly string[],
  spaceId: SpaceId,
): SidebarSpacePlacements {
  const next = { ...placements };
  for (const key of keys) next[key] = spaceId ?? MAIN_STORED;
  return next;
}

/** Deleting a space sends what lived there back to Main. */
export function removeSpaceIn(
  spaces: readonly SidebarSpace[],
  placements: SidebarSpacePlacements,
  id: string,
): { spaces: readonly SidebarSpace[]; placements: SidebarSpacePlacements } {
  return {
    spaces: spaces.filter((space) => space.id !== id),
    placements: Object.fromEntries(
      Object.entries(placements).map(([key, space]) => [key, space === id ? MAIN_STORED : space]),
    ),
  };
}

/**
 * The first version of spaces filtered by project. Its threads move into the space that listed
 * their project, once, and the project lists are dropped.
 */
export function migrateProjectSpaces(input: {
  readonly spaces: readonly SidebarSpace[];
  readonly placements: SidebarSpacePlacements;
  readonly threads: readonly SpaceThread[];
  readonly projectKeyOf: (thread: SpaceThread) => string | null;
}): { spaces: readonly SidebarSpace[]; placements: SidebarSpacePlacements } | null {
  if (!input.spaces.some((space) => space.projectKeys !== undefined)) return null;
  const placements = { ...input.placements };
  for (const thread of input.threads) {
    const key = threadPlacementKey(thread);
    if (placements[key] !== undefined) continue;
    const projectKey = input.projectKeyOf(thread);
    const space = input.spaces.find((candidate) =>
      projectKey === null ? false : (candidate.projectKeys ?? []).includes(projectKey),
    );
    if (space) placements[key] = space.id;
  }
  return {
    spaces: input.spaces.map(({ projectKeys: _projectKeys, ...space }) => space),
    placements,
  };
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
