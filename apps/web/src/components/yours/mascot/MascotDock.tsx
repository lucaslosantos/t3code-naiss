import { isValidElement, type ReactNode } from "react";

import { useSidebar } from "../../ui/sidebar";
import {
  canDock,
  roomAnchor,
  roomHeight,
  setMascotRoom,
  useMascotDocked,
  useMascotPresent,
} from "./mascotDock.state";
import { companionUrl } from "./mascotHerd.state";

/**
 * The room's place in the sidebar, above the shelves. It is only the space: the room is painted in
 * the companion's own layer on top of it, so the two stay together while the list slides or fades.
 */
function MascotDock() {
  const [docked] = useMascotDocked();
  const present = useMascotPresent();
  const { isMobile, open } = useSidebar();
  if (!docked || !present || isMobile || !open || !canDock || !companionUrl) return null;
  return (
    // Sticks to whichever edge the list scrolls it past, and takes over the shelves' push to the bottom.
    <li className="sticky top-0 bottom-0 z-2 mt-auto list-none bg-sidebar px-0.5 py-1.5 [&+li]:mt-0!">
      <div
        ref={(room) => {
          setMascotRoom(room);
        }}
        style={{ height: roomHeight, anchorName: roomAnchor }}
      />
    </li>
  );
}

/** Puts the room in the sidebar's list right above its first shelf (Working, Snoozed or Settled). */
export function withMascotDock(items: ReadonlyArray<ReactNode>): ReactNode[] {
  const shelf = items.findIndex(
    (item) => isValidElement(item) && item.key?.endsWith("-shelf-header"),
  );
  if (shelf === -1) return [...items];
  return [...items.slice(0, shelf), <MascotDock key="mascot-dock" />, ...items.slice(shelf)];
}
