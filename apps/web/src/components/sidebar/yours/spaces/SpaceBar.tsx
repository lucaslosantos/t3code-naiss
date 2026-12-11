// Fork-only: the row of spaces at the foot of the sidebar, like Arc's. Click a space, swipe
// sideways with two fingers anywhere on the sidebar, or use the keyboard to move between them.
import type { SidebarSpace } from "@t3tools/contracts";
import { useAtomValue } from "@effect/atom-react";
import { useGT } from "gt-react";
import { PlusIcon } from "lucide-react";
import { useEffect, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";

import { isCommandPaletteOpen } from "~/commandPaletteBus";
import { resolveShortcutCommand } from "~/keybindings";
import { readLocalApi } from "~/localApi";
import { primaryServerKeybindingsAtom } from "~/state/server";
import { cn, isMacPlatform } from "~/lib/utils";
import { threadShortcutContext } from "../../../Sidebar.logic";
import { SharedTooltipTrigger } from "../../../ui/shared-tooltip";
import { normalizeSectionColor, SECTION_COLOR_STYLES, SectionGlyph } from "../SectionIconPicker";
import { resolveSectionIcon } from "../sectionIcons.logic";
import { MainSpaceGlyph, useMainSpaceLook } from "./MainSpace";
import { SpaceDialog } from "./SpaceDialog";
import { spaceDropId, useSpaceDrag } from "./spaceDrag";
import {
  canStepActiveSpace,
  openSpaceDialog,
  useSpaceDialog,
  stepActiveSpace,
  switchSpace,
  useActiveSpace,
  useSpaceActions,
  useSpaces,
} from "./spacesStore";

export function SpaceBar() {
  const gt = useGT();
  const spaces = useSpaces();
  const active = useActiveSpace();
  const actions = useSpaceActions();
  const dialog = useSpaceDialog((state) => state.request);
  const main = useMainSpaceLook();
  useSpaceSwipe(spaces.length > 0);
  useSpaceShortcuts(spaces.length > 0);

  const openMenu = (space: SidebarSpace, event: ReactMouseEvent) => {
    event.preventDefault();
    const api = readLocalApi();
    if (!api) return;
    const index = spaces.indexOf(space);
    void api.contextMenu
      .show(
        [
          { id: "edit", label: gt`Edit space…`, icon: "pencil" },
          { id: "left", label: gt`Move left`, disabled: index === 0 },
          { id: "right", label: gt`Move right`, disabled: index === spaces.length - 1 },
          { id: "delete", label: gt`Delete space`, destructive: true, icon: "trash" },
        ],
        { x: event.clientX, y: event.clientY },
        "mouse",
      )
      .then((choice) => {
        if (choice === "edit") openSpaceDialog({ kind: "edit", space });
        else if (choice === "left") void actions.move(space.id, -1);
        else if (choice === "right") void actions.move(space.id, 1);
        else if (choice === "delete") void actions.remove(space.id);
      });
  };

  // Main can be restyled but not moved or deleted: it holds everything not moved elsewhere.
  const openMainMenu = (event: ReactMouseEvent) => {
    event.preventDefault();
    void readLocalApi()
      ?.contextMenu.show(
        [{ id: "edit", label: gt`Edit space…`, icon: "pencil" }],
        { x: event.clientX, y: event.clientY },
        "mouse",
      )
      .then((choice) => {
        if (choice === "edit") openSpaceDialog({ kind: "main" });
      });
  };

  return (
    <>
      <div
        role="tablist"
        aria-label={gt`Spaces`}
        className="flex min-w-0 items-center justify-center gap-0.5 px-1"
      >
        <SpaceTab
          dropId={spaceDropId(null)}
          label={main.name}
          active={active === null}
          color={normalizeSectionColor(main.color)}
          onClick={() => switchSpace(null)}
          onDoubleClick={() => openSpaceDialog({ kind: "main" })}
          onContextMenu={openMainMenu}
          glyph={<MainSpaceGlyph />}
        />
        {spaces.map((space) => (
          <SpaceTab
            key={space.id}
            dropId={spaceDropId(space.id)}
            label={space.name}
            active={active?.id === space.id}
            color={normalizeSectionColor(space.color)}
            onClick={() => switchSpace(space.id)}
            onDoubleClick={() => openSpaceDialog({ kind: "edit", space })}
            onContextMenu={(event) => openMenu(space, event)}
            glyph={
              <SectionGlyph
                icon={resolveSectionIcon(space.icon)}
                color={normalizeSectionColor(space.color)}
              />
            }
          />
        ))}
        <SharedTooltipTrigger
          label={gt`New space`}
          render={
            <button
              type="button"
              aria-label={gt`New space`}
              onClick={() => openSpaceDialog({ kind: "create" })}
              className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-sidebar-muted-foreground outline-none transition-colors hover:bg-sidebar-row-hover hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70"
            >
              <PlusIcon className="size-3.5" />
            </button>
          }
        />
      </div>
      {dialog ? (
        <SpaceDialog
          key={dialog.kind === "edit" ? dialog.space.id : dialog.kind}
          request={dialog}
          onClose={() => openSpaceDialog(null)}
        />
      ) : null}
    </>
  );
}

function SpaceTab(props: {
  dropId: string;
  label: string;
  active: boolean;
  glyph: ReactNode;
  color?: keyof typeof SECTION_COLOR_STYLES;
  onClick: () => void;
  onDoubleClick?: () => void;
  onContextMenu?: (event: ReactMouseEvent) => void;
}) {
  const fill = props.color ? SECTION_COLOR_STYLES[props.color].fill : "bg-sidebar-row-active";
  // While something is dragged, every tab is a drop target and the one under it lights up.
  const dragging = useSpaceDrag((state) => state.item !== null);
  const dropHover = useSpaceDrag(
    (state) =>
      state.item !== null && state.hover !== undefined && spaceDropId(state.hover) === props.dropId,
  );
  return (
    <SharedTooltipTrigger
      label={props.label}
      render={
        <button
          type="button"
          role="tab"
          aria-selected={props.active}
          aria-label={props.label}
          data-space-drop={props.dropId}
          onClick={props.onClick}
          onDoubleClick={props.onDoubleClick}
          onContextMenu={props.onContextMenu}
          className={cn(
            "flex h-7 min-w-7 shrink cursor-pointer items-center justify-center gap-1.5 overflow-hidden rounded-md px-1 text-sidebar-muted-foreground text-xs outline-none transition-[background-color,color,opacity] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70 motion-reduce:transition-none",
            props.active
              ? cn(fill, "pr-2 font-medium text-sidebar-foreground")
              : "opacity-60 hover:bg-sidebar-row-hover hover:opacity-100",
            dragging && "opacity-100",
            dropHover && cn(fill, "ring-2 ring-inset ring-ring/60"),
          )}
        >
          <span className="flex size-5 shrink-0 items-center justify-center">{props.glyph}</span>
          {props.active ? <span className="truncate">{props.label}</span> : null}
        </button>
      }
    />
  );
}

function useSpaceShortcuts(enabled: boolean) {
  const keybindings = useAtomValue(primaryServerKeybindingsAtom);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the space shortcuts work wherever focus is, like the other global shortcuts
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isCommandPaletteOpen()) return;
      const command = resolveShortcutCommand(event, keybindings, {
        platform: navigator.platform,
        context: threadShortcutContext(null),
      });
      if (command !== "space.previous" && command !== "space.next") return;
      event.preventDefault();
      stepActiveSpace(command === "space.next" ? 1 : -1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, keybindings]);
}

const SWIPE_SWITCH_DISTANCE = 90;
const SWIPE_AXIS_LOCK_DISTANCE = 8;
// Without the desktop app's scroll-end signal, a pause this long ends the gesture.
const SWIPE_IDLE_END_MS = 160;
const SWIPE_FOLLOW_RATIO = 0.3;

type Swipe =
  | { kind: "pending"; sumX: number; sumY: number }
  | { kind: "tracking"; distance: number }
  // Not a sideways swipe, or one that already switched: the rest of it is ignored.
  | { kind: "done" };

/**
 * Two-finger sideways swipes on the sidebar move between spaces, the list following the fingers.
 * Fingers moving left bring in the space on the right, like turning a page. macOS only, as the
 * history swipe: elsewhere a tilt wheel looks the same as a trackpad.
 */
function useSpaceSwipe(enabled: boolean) {
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window wheel and desktop scroll-end listeners track trackpad swipes over the sidebar
  useEffect(() => {
    if (!enabled || !isMacPlatform(navigator.platform)) return;
    let swipe: Swipe | null = null;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    const list = () =>
      document.querySelector<HTMLElement>('[data-spaces-swipe] [data-slot="sidebar-content"]');
    const follow = (offset: number) => {
      const element = list();
      if (element) element.style.transform = offset === 0 ? "" : `translateX(${offset}px)`;
    };
    const settleBack = () => {
      const element = list();
      if (!element || element.style.transform === "") return;
      const from = element.style.transform;
      element.style.transform = "";
      element.animate([{ transform: from }, { transform: "none" }], {
        duration: 180,
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      });
    };
    const end = () => {
      clearTimeout(idleTimer);
      if (swipe?.kind === "tracking") settleBack();
      swipe = null;
    };
    const unsubscribeScrollEnd = window.desktopBridge?.onTrackpadScrollEnd(end);
    const onWheel = (event: WheelEvent) => {
      const path = event.composedPath();
      const onSidebar = path.some(
        (node) => node instanceof Element && node.matches("[data-spaces-swipe]"),
      );
      if (!onSidebar && swipe === null) return;
      clearTimeout(idleTimer);
      idleTimer = setTimeout(end, SWIPE_IDLE_END_MS);
      if (swipe === null) {
        swipe =
          event.shiftKey || event.ctrlKey || event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL
            ? { kind: "done" }
            : { kind: "pending", sumX: 0, sumY: 0 };
      }
      if (swipe.kind === "done") return;
      if (swipe.kind === "pending") {
        swipe.sumX += event.deltaX;
        swipe.sumY += event.deltaY;
        if (Math.abs(swipe.sumX) + Math.abs(swipe.sumY) < SWIPE_AXIS_LOCK_DISTANCE) return;
        const sideways =
          Math.abs(swipe.sumX) > 2 * Math.abs(swipe.sumY) &&
          !path.some(
            (node) => node instanceof Element && node.matches('[role="dialog"], [role="menu"]'),
          );
        swipe = sideways ? { kind: "tracking", distance: swipe.sumX } : { kind: "done" };
        if (swipe.kind === "done") return;
      } else {
        swipe.distance += event.deltaX;
      }
      const direction = swipe.distance > 0 ? 1 : -1;
      const canMove = canStepActiveSpace(direction);
      if (canMove && Math.abs(swipe.distance) >= SWIPE_SWITCH_DISTANCE) {
        follow(0);
        swipe = { kind: "done" };
        stepActiveSpace(direction);
        return;
      }
      // At the first or last space the list only gives a little, so the end is felt.
      const reach = canMove ? SWIPE_SWITCH_DISTANCE : SWIPE_SWITCH_DISTANCE / 3;
      follow(-direction * Math.min(Math.abs(swipe.distance), reach) * SWIPE_FOLLOW_RATIO);
    };
    window.addEventListener("wheel", onWheel, { capture: true, passive: true });
    return () => {
      clearTimeout(idleTimer);
      unsubscribeScrollEnd?.();
      window.removeEventListener("wheel", onWheel, { capture: true });
      follow(0);
    };
  }, [enabled]);
}
