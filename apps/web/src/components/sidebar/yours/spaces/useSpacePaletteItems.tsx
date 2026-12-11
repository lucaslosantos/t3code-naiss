// Fork-only: "Go to space" and "New space" in the command palette.
import { useGT } from "gt-react";
import { LayersIcon, PlusIcon } from "lucide-react";

import { ITEM_ICON_CLASS, type CommandPaletteActionItem } from "../../../CommandPalette.logic";
import { MainSpaceGlyph, useMainSpaceLook } from "./MainSpace";
import { openSpaceDialog, switchSpace, useActiveSpace, useSpaces } from "./spacesStore";

export function useSpacePaletteItems(): CommandPaletteActionItem[] {
  const spaces = useSpaces();
  const active = useActiveSpace();
  const gt = useGT();
  const main = useMainSpaceLook();
  const destinations = [
    ...(active === null ? [] : [{ id: null, name: main.name }]),
    ...spaces.filter((space) => space.id !== active?.id),
  ];
  return [
    ...destinations.map((space): CommandPaletteActionItem => ({
      kind: "action",
      value: `action:space:${space.id ?? "main"}`,
      title: gt`Go to space: ${{ name: space.name }}`,
      searchTerms: ["space", "switch", space.name],
      icon: space.id === null ? <MainSpaceGlyph /> : <LayersIcon className={ITEM_ICON_CLASS} />,
      run: async () => switchSpace(space.id),
    })),
    {
      kind: "action",
      value: "action:space:new",
      title: gt`New space`,
      searchTerms: ["space", "create", "add", "new"],
      icon: <PlusIcon className={ITEM_ICON_CLASS} />,
      run: async () => openSpaceDialog({ kind: "create" }),
    },
  ];
}
