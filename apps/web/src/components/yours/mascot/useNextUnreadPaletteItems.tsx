import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import { useNavigate } from "@tanstack/react-router";
import { msg, useMessages } from "gt-react";
import { MailOpenIcon } from "lucide-react";

import { buildThreadRouteParams } from "../../../threadRoutes";
import { ITEM_ICON_CLASS, type CommandPaletteActionItem } from "../../CommandPalette.logic";
import { useActiveSpace } from "../../sidebar/yours/spaces/spacesStore";
import { useRouteThreadRef } from "../useRouteThreadRef";
import { nextForYou, type HerdMember } from "./mascotHerd.logic";
import { requestNextUnread, useMascotHerd } from "./mascotHerd.state";

const TITLE = msg`Go to next unread thread`;
const TITLE_ELSEWHERE = msg`Go to next unread thread in another space`;

/**
 * "Go to next unread thread" in the open space, and another for the other spaces, while one wants
 * you. The companion flies there when it's on screen.
 */
export function useNextUnreadPaletteItems(): CommandPaletteActionItem[] {
  const routeThreadRef = useRouteThreadRef();
  const herd = useMascotHerd();
  const currentKey = routeThreadRef === null ? null : scopedThreadKey(routeThreadRef);
  const space = useActiveSpace()?.id ?? null;
  const navigate = useNavigate();
  const m = useMessages();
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
  ];
}
