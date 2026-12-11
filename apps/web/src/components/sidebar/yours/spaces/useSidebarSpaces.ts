// Fork-only: what the sidebar needs from spaces. It lists only the open space's threads, offers
// "Move to space" in thread menus, opens the space of a thread you navigate to, and keeps a
// thread you start in the space you started it in.
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type {
  ContextMenuItem,
  ContextMenuSource,
  LocalApi,
  ScopedThreadRef,
} from "@t3tools/contracts";
import { useGT } from "gt-react";
import { useEffect, useLayoutEffect, useRef } from "react";

import { ungrouped, useSetThreadGroups } from "../../../ThreadGroupDialog";
import {
  createSpaceResolver,
  groupPlacementKey,
  migrateProjectSpaces,
  threadPlacementKey,
  type SpaceId,
} from "./spaces.logic";
import {
  readActiveSpaceId,
  switchSpace,
  useActiveSpace,
  useSpaceActions,
  useSpacePlacements,
  useSpaces,
} from "./spacesStore";
import { useMainSpaceLook } from "./MainSpace";
import { registerSpaceDragMover, useSpaceDrag, type SpaceDragItem } from "./spaceDrag";

type Thread = EnvironmentThreadShell;
const MOVE_PREFIX = "move-space:";
type MoveSpaceMenuId = `move-space:${string}`;

export function useSidebarSpaces(input: {
  readonly threads: readonly Thread[];
  /** For moving threads out of the first, project-based spaces. */
  readonly projectGroups: ReadonlyArray<{
    readonly projectKey: string;
    readonly memberProjectRefs: ReadonlyArray<{
      readonly environmentId: string;
      readonly projectId: string;
    }>;
  }>;
  readonly projectsReady: boolean;
  readonly routeThreadKey: string | null;
  readonly promotedDraftThread: ScopedThreadRef | null;
}) {
  const gt = useGT();
  const mainName = useMainSpaceLook().name;
  const spaces = useSpaces();
  const placements = useSpacePlacements();
  const active = useActiveSpace();
  const actions = useSpaceActions();
  const setThreadGroups = useSetThreadGroups();
  const activeId: SpaceId = active?.id ?? null;
  const resolver = createSpaceResolver({ spaces, placements, threads: input.threads });
  const threadByKey = new Map(input.threads.map((thread) => [threadPlacementKey(thread), thread]));
  const carried = useSpaceDrag((state) => state.item);
  const carriedKeys = new Set(carried?.threadKeys);
  const isCarried = (thread: Thread) =>
    carried !== null &&
    (carried.groupId !== null
      ? thread.group?.id === carried.groupId
      : carriedKeys.has(scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id))));

  const migratingRef = useRef(false);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- moves threads out of the first, project-based spaces once their projects have loaded
  useEffect(() => {
    if (!input.projectsReady || migratingRef.current) return;
    const migrated = migrateProjectSpaces({
      spaces,
      placements,
      threads: input.threads,
      projectKeyOf: (thread) =>
        input.projectGroups.find((group) =>
          group.memberProjectRefs.some(
            (ref) =>
              ref.environmentId === thread.environmentId && ref.projectId === thread.projectId,
          ),
        )?.projectKey ?? null,
    });
    if (!migrated) return;
    migratingRef.current = true;
    void actions.replaceAll(migrated.spaces, migrated.placements);
  });

  // A thread opened from search, a link or history shows in its own space. Only a new route
  // switches, so moving to another space while a thread stays open does not bounce back.
  const revealedRouteRef = useRef<string | null>(null);
  const routeThread = input.routeThreadKey
    ? input.threads.find(
        (thread) =>
          scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id)) === input.routeThreadKey,
      )
    : undefined;
  const routeSpace = routeThread ? resolver.threadSpace(routeThread) : null;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- opens the space of a thread the route moved to; the route changes from many places outside the sidebar
  useEffect(() => {
    if (routeThread === undefined || revealedRouteRef.current === input.routeThreadKey) return;
    revealedRouteRef.current = input.routeThreadKey;
    if (routeSpace !== readActiveSpaceId()) switchSpace(routeSpace);
  }, [routeThread, routeSpace, input.routeThreadKey]);

  // A thread started from a draft lands in the space the draft was written in.
  const promoted = input.promotedDraftThread;
  const promotedKey = promoted
    ? threadPlacementKey({ environmentId: promoted.environmentId, id: promoted.threadId })
    : null;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- a new thread exists only once the server creates it, after the draft is sent
  useEffect(() => {
    if (promotedKey === null || activeId === null || placements[promotedKey] !== undefined) return;
    // The open thread counts as revealed, so placing it does not switch spaces.
    if (promoted) revealedRouteRef.current = scopedThreadKey(promoted);
    void actions.place([promotedKey], activeId);
  }, [promoted, promotedKey, activeId, placements, actions]);

  const moveMenuItems = (threads: readonly Thread[]): ContextMenuItem<MoveSpaceMenuId>[] => {
    if (spaces.length === 0) return [];
    const current = new Set(threads.map((thread) => resolver.threadSpace(thread)));
    const here = current.size === 1 ? [...current][0] : undefined;
    return [
      {
        id: `${MOVE_PREFIX}menu`,
        label: gt`Move to space`,
        icon: "monitor-up",
        children: [
          { id: `${MOVE_PREFIX}main`, label: mainName, disabled: here === null },
          ...spaces.map((space) => ({
            id: `${MOVE_PREFIX}${space.id}` as const,
            label: space.name,
            disabled: here === space.id,
          })),
        ],
      },
    ];
  };

  /** Moves threads, taking grouped ones out of their group, since a group moves only whole. */
  const moveThreads = (threads: readonly Thread[], spaceId: SpaceId) => {
    const leaving = threads.filter((thread) => thread.group);
    if (leaving.length > 0) void setThreadGroups(ungrouped(leaving));
    void actions.place(threads.map(threadPlacementKey), spaceId);
  };

  const moveGroup = useMoveGroupToSpace();
  const moveDragged = (item: SpaceDragItem, spaceId: SpaceId) => {
    if (item.groupId !== null) {
      const groupId = item.groupId;
      if (resolver.groupSpace(groupId) === spaceId) return;
      void moveGroup(
        groupId,
        input.threads.filter((thread) => thread.group?.id === groupId),
        spaceId,
      );
      return;
    }
    const keys = new Set(item.threadKeys);
    const moving = input.threads.filter(
      (thread) =>
        keys.has(scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id))) &&
        resolver.threadSpace(thread) !== spaceId,
    );
    if (moving.length > 0) moveThreads(moving, spaceId);
  };
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the sidebar's pointer sensor drops outside React and needs the current threads and space rules
  useLayoutEffect(() => {
    registerSpaceDragMover(moveDragged);
    return () => registerSpaceDragMover(null);
  });

  return {
    hasSpaces: spaces.length > 0,
    /** The threads that live in the open space, children following their parents. */
    inActiveSpace: (threads: readonly Thread[]) =>
      spaces.length === 0
        ? threads
        : threads.filter(
            (thread) => resolver.threadSpace(thread) === activeId || isCarried(thread),
          ),
    /**
     * Shows a thread menu with "Move to space" on top, while there is a space besides Main. It
     * wraps the menu call so the thread menus themselves stay as they are.
     */
    showMenuWithMove:
      (api: LocalApi, threads: readonly Thread[]) =>
      <T extends string>(
        items: readonly ContextMenuItem<T>[],
        position?: { x: number; y: number },
        source?: ContextMenuSource,
      ) =>
        api.contextMenu.show<T | MoveSpaceMenuId>(
          [...moveMenuItems(threads), ...items],
          position,
          source,
        ),
    /** Handles a click from moveMenuItems; false when the click was something else. */
    handleMoveMenuClick: (
      value: string | null,
      threads: readonly Thread[],
    ): value is MoveSpaceMenuId => {
      if (value === null || !value.startsWith(MOVE_PREFIX)) return false;
      const target = value.slice(MOVE_PREFIX.length);
      if (target === "menu") return true;
      moveThreads(
        threads.map((thread) => threadByKey.get(threadPlacementKey(thread)) ?? thread),
        target === "main" ? null : target,
      );
      return true;
    },
  };
}

/** Moves a whole group; its members keep the space if the group is later taken apart. */
export function useMoveGroupToSpace() {
  const actions = useSpaceActions();
  return (groupId: string, members: readonly Thread[], spaceId: SpaceId) =>
    actions.place([groupPlacementKey(groupId), ...members.map(threadPlacementKey)], spaceId);
}
