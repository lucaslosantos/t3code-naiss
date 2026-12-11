// Fork-only: what an empty space shows instead of a blank list.
import type { SidebarSpace } from "@t3tools/contracts";
import { T, Var } from "gt-react";

import { Button } from "../../../ui/button";
import { openSpaceDialog } from "./spacesStore";

export function SpaceEmptyHint(props: { space: SidebarSpace }) {
  return (
    <div className="flex flex-col items-start gap-2 px-3 py-4 text-sidebar-muted-foreground text-xs">
      <span>
        <T>
          No projects in <Var>{props.space.name}</Var> yet.
        </T>
      </span>
      <Button
        size="compact"
        variant="outline"
        onClick={() => openSpaceDialog({ kind: "edit", space: props.space })}
      >
        <T>Choose projects</T>
      </Button>
    </div>
  );
}
