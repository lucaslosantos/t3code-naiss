// Fork-only: the group's tint behind one of its rows, so a group reads as one colored block.
import type { EnvironmentId } from "@t3tools/contracts";

import { cn } from "~/lib/utils";
import { SECTION_COLOR_STYLES } from "./SectionIconPicker";
import { useThreadGroupLook } from "./threadGroupLook";

export function GroupRowTint(props: {
  environmentId: EnvironmentId;
  groupId: string;
  last: boolean;
}) {
  const look = useThreadGroupLook(props.environmentId, props.groupId);
  return (
    <span
      aria-hidden
      className={cn(
        // -top-px covers the 1px gap between rows.
        "pointer-events-none absolute inset-x-0 -top-px bottom-0 -z-10",
        props.last && "bottom-0.5 rounded-b-lg",
        SECTION_COLOR_STYLES[look.color].fill,
      )}
    />
  );
}
