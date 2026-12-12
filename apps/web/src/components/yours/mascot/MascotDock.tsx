import { useGT } from "gt-react";
import { isValidElement, type ReactNode } from "react";
import { PinOffIcon } from "lucide-react";

import { Button } from "../../ui/button";
import { useSidebar } from "../../ui/sidebar";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../ui/tooltip";
import {
  canDock,
  roomAnchor,
  roomHeight,
  setMascotRoom,
  useMascotDocked,
  useMascotPresent,
} from "./mascotDock.state";
import { companionUrl } from "./mascotHerd.state";

/** Naiss green washed into the theme's background, as on the companion's cards in the mobile app. */
const mint = (percent: number) => `color-mix(in srgb, #03E888 ${percent}%, var(--background))`;

/**
 * The companion's room: a mint meadow above the sidebar's shelves that nothing else can cover.
 * The companion itself stays in its own layer and stands here by anchor, so it can be dragged out.
 */
function MascotDock() {
  const [docked, setDocked] = useMascotDocked();
  const present = useMascotPresent();
  const { isMobile, open } = useSidebar();
  const gt = useGT();
  if (!docked || !present || isMobile || !open || !canDock || !companionUrl) return null;
  return (
    // Sticks to whichever edge the list scrolls it past, and takes over the shelves' push to the bottom.
    <li className="sticky top-0 bottom-0 z-2 mt-auto list-none bg-sidebar px-0.5 py-1.5 [&+li]:mt-0!">
      <div
        ref={(room) => {
          setMascotRoom(room);
        }}
        className="group/room relative overflow-hidden rounded-2xl"
        style={{ height: roomHeight, anchorName: roomAnchor, background: mint(10) }}
      >
        <div
          aria-hidden="true"
          className="absolute"
          style={{
            left: "-35%",
            top: "76%",
            width: "170%",
            height: "60%",
            borderRadius: "50%",
            background: mint(19),
          }}
        />
        <span className="absolute top-1 right-1 opacity-50 transition-opacity group-hover/room:opacity-100 focus-within:opacity-100">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  aria-label={gt`Undock companion`}
                  onClick={() => setDocked(false)}
                  size="icon-xs"
                  variant="ghost"
                />
              }
            >
              <PinOffIcon />
            </TooltipTrigger>
            <TooltipPopup side="top">{gt`Undock`}</TooltipPopup>
          </Tooltip>
        </span>
      </div>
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
