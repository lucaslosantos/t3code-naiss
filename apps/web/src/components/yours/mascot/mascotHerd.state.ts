import { useAtomValue } from "@effect/atom-react";
import { Atom } from "effect/reactivity";

import { appAtomRegistry } from "../../../rpc/atomRegistry";
import { primaryServerSettingsAtom } from "../../../state/server";
import { environmentThreadShells } from "../../../state/threads";
import { createSpaceResolver } from "../../sidebar/yours/spaces/spaces.logic";
import { useActiveSpace } from "../../sidebar/yours/spaces/spacesStore";
import { buildMascotHerd, nextForYou, sameHerd, type HerdMember } from "./mascotHerd.logic";

/** The companion's artwork is not in the repo; without it neither the companion nor its pill shows. */
export const companionUrl = Object.values(
  import.meta.glob<string>("./companion.riv", {
    eager: true,
    query: "?url",
    import: "default",
  }),
)[0];

const maxVisits = 8;
const visitsAtom = Atom.make<ReadonlyArray<string>>([]).pipe(
  Atom.keepAlive,
  Atom.withLabel("mascot-visits"),
);

/** Remembers the open thread so it stays in the stack after you move to another one. */
export function recordMascotVisit(threadKey: string) {
  const visits = appAtomRegistry.get(visitsAtom);
  if (visits[0] === threadKey) return;
  appAtomRegistry.set(
    visitsAtom,
    [threadKey, ...visits.filter((key) => key !== threadKey)].slice(0, maxVisits),
  );
}

let previous: ReadonlyArray<HerdMember> = [];
// Quiet shells hold still while a thread streams, so only status and title changes rebuild this.
const herdAtom = Atom.make((get) => {
  const threads = get(environmentThreadShells.quietThreadShellsAtom);
  const settings = get(primaryServerSettingsAtom);
  const { threadSpace } = createSpaceResolver({
    spaces: settings.sidebarSpaces,
    placements: settings.sidebarSpacePlacements,
    threads,
  });
  const next = buildMascotHerd(threads, get(visitsAtom), undefined, threadSpace);
  if (sameHerd(previous, next)) return previous;
  previous = next;
  return next;
}).pipe(Atom.withLabel("mascot-herd"));

export function useMascotHerd(): ReadonlyArray<HerdMember> {
  return useAtomValue(herdAtom);
}

/** Room the timeline keeps under its last row for the "Next unread" pills, so they cover nothing. */
export function useNextUnreadPillInset(threadKey: string, mounted: boolean): number {
  const herd = useMascotHerd();
  const space = useActiveSpace()?.id ?? null;
  const pills =
    Number(nextForYou(herd, threadKey, space) !== null) +
    Number(nextForYou(herd, threadKey, space, true) !== null);
  return mounted && companionUrl ? pills * 34 : 0;
}

const nextUnreadRequests = new EventTarget();

/**
 * Asks the mounted companion to fly to the next thread that wants you, in the open space or with
 * `elsewhere` in another one; false when none is listening.
 */
export function requestNextUnread(elsewhere = false): boolean {
  return !nextUnreadRequests.dispatchEvent(
    new CustomEvent("next", { cancelable: true, detail: elsewhere }),
  );
}

export function onNextUnreadRequest(handle: (elsewhere: boolean) => void) {
  const listener = (event: Event) => {
    event.preventDefault();
    handle(event instanceof CustomEvent && event.detail === true);
  };
  nextUnreadRequests.addEventListener("next", listener);
  return () => nextUnreadRequests.removeEventListener("next", listener);
}
