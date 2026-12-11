// Fork-only: "Move to space" in a thread group's menu. The whole group moves, so it is never split.
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { T } from "gt-react";
import { HouseIcon, LayersIcon } from "lucide-react";

import { MenuItem, MenuSub, MenuSubPopup, MenuSubTrigger } from "../../../ui/menu";
import { normalizeSectionColor, SectionGlyph } from "../SectionIconPicker";
import { resolveSectionIcon } from "../sectionIcons.logic";
import { useActiveSpace, useSpaces } from "./spacesStore";
import { useMoveGroupToSpace } from "./useSidebarSpaces";

export function MoveGroupToSpaceMenu(props: {
  readonly groupId: string;
  readonly members: readonly EnvironmentThreadShell[];
}) {
  const spaces = useSpaces();
  const active = useActiveSpace();
  const move = useMoveGroupToSpace();
  if (spaces.length === 0) return null;
  return (
    <MenuSub>
      <MenuSubTrigger>
        <LayersIcon />
        <T>Move to space</T>
      </MenuSubTrigger>
      <MenuSubPopup>
        <MenuItem
          disabled={active === null}
          onClick={() => void move(props.groupId, props.members, null)}
        >
          <HouseIcon />
          <T>Main</T>
        </MenuItem>
        {spaces.map((space) => (
          <MenuItem
            key={space.id}
            disabled={active?.id === space.id}
            onClick={() => void move(props.groupId, props.members, space.id)}
          >
            <SectionGlyph
              color={normalizeSectionColor(space.color)}
              icon={resolveSectionIcon(space.icon)}
            />
            {space.name}
          </MenuItem>
        ))}
      </MenuSubPopup>
    </MenuSub>
  );
}
