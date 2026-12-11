// Fork-only: Main's name and look. It can be renamed and restyled like any space, but it is never
// deleted or moved, since it holds everything not moved elsewhere.
import type { SidebarMainSpace } from "@t3tools/contracts";
import { useGT } from "gt-react";

import { normalizeSectionColor, SectionGlyph } from "../SectionIconPicker";
import { resolveSectionIcon } from "../sectionIcons.logic";
import { useMainSpace } from "./spacesStore";

const DEFAULT_ICON = { kind: "lucide", name: "house" } as const;

/** Main as the user styled it, or the default house in gray. */
export function useMainSpaceLook(): SidebarMainSpace {
  const gt = useGT();
  const main = useMainSpace();
  return {
    name: main?.name.trim() || gt`Main`,
    color: main?.color ?? "gray",
    icon: main ? main.icon : DEFAULT_ICON,
  };
}

export function MainSpaceGlyph() {
  const look = useMainSpaceLook();
  return (
    <SectionGlyph
      icon={resolveSectionIcon(look.icon ?? undefined)}
      color={normalizeSectionColor(look.color)}
    />
  );
}
