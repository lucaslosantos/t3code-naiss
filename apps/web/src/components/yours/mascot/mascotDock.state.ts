import { useAtomValue } from "@effect/atom-react";
import { Atom } from "effect/reactivity";
import * as Schema from "effect/Schema";

import { useLocalStorage } from "../../../hooks/useLocalStorage";
import { appAtomRegistry } from "../../../rpc/atomRegistry";

/** The room's name for CSS anchor positioning: the companion stands on it without measuring. */
export const roomAnchor = "--luko-mascot-room";
/** The room is this tall, and the companion's box starts this far below its top edge. */
export const roomHeight = 96;
export const roomBobTop = 12;

/** Without anchor positioning the companion can't follow its room, so it stays free. */
export const canDock = typeof CSS !== "undefined" && CSS.supports("anchor-name", roomAnchor);

/** Whether the companion lives in its room in the sidebar instead of floating. */
export function useMascotDocked() {
  return useLocalStorage("t3code:luko:mascot-docked", false, Schema.Boolean);
}

const roomAtom = Atom.make<HTMLElement | null>(null).pipe(
  Atom.keepAlive,
  Atom.withLabel("mascot-room"),
);
const presentAtom = Atom.make(0).pipe(Atom.keepAlive, Atom.withLabel("mascot-present"));

/** The room on screen, or null while the companion is free or the sidebar is closed. */
export const setMascotRoom = (room: HTMLElement | null) => appAtomRegistry.set(roomAtom, room);
export const useMascotRoom = () => useAtomValue(roomAtom);

/** A companion is on screen until the returned function runs; the room only shows for one. */
export function mascotArrived() {
  appAtomRegistry.set(presentAtom, appAtomRegistry.get(presentAtom) + 1);
  return () => appAtomRegistry.set(presentAtom, appAtomRegistry.get(presentAtom) - 1);
}
export const useMascotPresent = () => useAtomValue(presentAtom) > 0;
