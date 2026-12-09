// Fork-only: sidebar sections became thread groups. Section membership was a thread tag.
import type {
  EnvironmentId,
  SidebarCustomSection,
  ThreadGroup,
  ThreadGroupLook,
  ThreadGroupLooks,
} from "@t3tools/contracts";

const SECTION_TAG_PREFIX = "section:";

interface TaggedThread {
  readonly environmentId: EnvironmentId;
  readonly group?: ThreadGroup | null | undefined;
  readonly source: { readonly tags?: ReadonlyArray<string> | undefined };
}

export interface SectionMove<T> {
  readonly thread: T;
  /** Null when the thread already has a group: it keeps it and only loses the old tags. */
  readonly group: ThreadGroup | null;
  readonly staleTags: ReadonlyArray<string>;
}

export interface SectionMigrationPlan<T> {
  readonly moves: ReadonlyArray<SectionMove<T>>;
  /** Looks to add per environment, for groups that have none there yet. */
  readonly looks: ReadonlyMap<EnvironmentId, Record<string, ThreadGroupLook>>;
}

const GROUP_ID = /^[a-zA-Z0-9_-]{1,64}$/;

function groupOf(section: SidebarCustomSection): ThreadGroup | null {
  // Group names allow no control characters and at most 80 characters.
  const name =
    section.name
      .replace(/[\p{Cc}]/gu, " ")
      .trim()
      .slice(0, 80) || "Section";
  return GROUP_ID.test(section.id) ? { id: section.id, name } : null;
}

export function planSectionMigration<T extends TaggedThread>(
  sections: ReadonlyArray<SidebarCustomSection>,
  threads: ReadonlyArray<T>,
  existingLooks: (environmentId: EnvironmentId) => ThreadGroupLooks | undefined,
): SectionMigrationPlan<T> {
  const byId = new Map(sections.map((section) => [section.id, section]));
  const moves: SectionMove<T>[] = [];
  const looks = new Map<EnvironmentId, Record<string, ThreadGroupLook>>();
  for (const thread of threads) {
    // Sections lived in one device's settings: a device that does not know a section leaves its tag.
    const staleTags = (thread.source.tags ?? []).filter(
      (tag) => tag.startsWith(SECTION_TAG_PREFIX) && byId.has(tag.slice(SECTION_TAG_PREFIX.length)),
    );
    const section = byId.get(staleTags[0]?.slice(SECTION_TAG_PREFIX.length) ?? "");
    if (!section) continue;
    const group = thread.group ? null : groupOf(section);
    moves.push({ thread, group, staleTags });
    if (!group) continue;
    const environmentLooks = looks.get(thread.environmentId) ?? {};
    if (!existingLooks(thread.environmentId)?.[group.id] && !environmentLooks[group.id]) {
      environmentLooks[group.id] = {
        color: section.color,
        ...(section.icon ? { icon: section.icon } : {}),
      };
      looks.set(thread.environmentId, environmentLooks);
    }
  }
  return { moves, looks };
}
