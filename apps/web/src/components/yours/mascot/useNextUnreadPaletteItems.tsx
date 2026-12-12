import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import { useNavigate } from "@tanstack/react-router";
import { msg, useMessages } from "gt-react";
import { MailOpenIcon, PinIcon, PinOffIcon } from "lucide-react";

import { buildThreadRouteParams } from "../../../threadRoutes";
import { ITEM_ICON_CLASS, type CommandPaletteActionItem } from "../../CommandPalette.logic";
import { useActiveSpace } from "../../sidebar/yours/spaces/spacesStore";
import { useRouteThreadRef } from "../useRouteThreadRef";
import { canDock, useMascotDocked } from "./mascotDock.state";
import { nextForYou, type HerdMember } from "./mascotHerd.logic";
import { companionUrl, requestNextUnread, useMascotHerd } from "./mascotHerd.state";

const TITLE = msg`Go to next unread thread`;
const TITLE_ELSEWHERE = msg`Go to next unread thread in another space`;
const TITLE_DOCK = msg`Dock companion in sidebar`;
const TITLE_UNDOCK = msg`Undock companion`;

/**
 * "Go to next unread thread" in the open space, and another for the other spaces, while one wants
 * you. The companion flies there when it's on screen. Also docks the companion or sets it free.
 */
export function useNextUnreadPaletteItems(): CommandPaletteActionItem[] {
  const routeThreadRef = useRouteThreadRef();
  const herd = useMascotHerd();
  const currentKey = routeThreadRef === null ? null : scopedThreadKey(routeThreadRef);
  const space = useActiveSpace()?.id ?? null;
  const navigate = useNavigate();
  const m = useMessages();
  const [docked, setDocked] = useMascotDocked();
  const dockItem: CommandPaletteActionItem[] =
    canDock && companionUrl
      ? [
          {
            kind: "action",
            value: "action:mascot-dock",
            title: m(docked ? TITLE_UNDOCK : TITLE_DOCK),
            searchTerms: ["companion", "mascot", "bob", "dock", "undock", "room", "sidebar"],
            icon: docked ? (
              <PinOffIcon className={ITEM_ICON_CLASS} />
            ) : (
              <PinIcon className={ITEM_ICON_CLASS} />
            ),
            run: async () => setDocked(!docked),
          },
        ]
      : [];
  const item = (next: HerdMember | null, elsewhere: boolean): CommandPaletteActionItem[] =>
    next === null
      ? []
      : [
          {
            kind: "action",
            value: elsewhere ? "action:next-unread-thread-elsewhere" : "action:next-unread-thread",
            title: m(elsewhere ? TITLE_ELSEWHERE : TITLE),
            description: next.title,
            searchTerms: ["next", "unread", "thread", "needs you", "inbox", "done"].concat(
              elsewhere ? ["space", "other"] : [],
            ),
            icon: <MailOpenIcon className={ITEM_ICON_CLASS} />,
            shortcutCommand: elsewhere ? "thread.nextUnreadElsewhere" : "thread.nextUnread",
            run: async () => {
              if (requestNextUnread(elsewhere)) return;
              await navigate({
                to: "/$environmentId/$threadId",
                params: buildThreadRouteParams(next.ref),
              });
            },
          },
        ];
  return [
    ...item(nextForYou(herd, currentKey, space), false),
    ...item(nextForYou(herd, currentKey, space, true), true),
    ...dockItem,
  ];
}
