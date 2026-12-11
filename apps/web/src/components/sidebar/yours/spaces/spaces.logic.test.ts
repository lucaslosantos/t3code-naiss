import type { SidebarSpace } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  createSpaceResolver,
  groupPlacementKey,
  migrateProjectSpaces,
  placeInSpace,
  removeSpaceIn,
  stepSpace,
  threadPlacementKey,
  type SpaceThread,
} from "./spaces.logic";

const space = (id: string, extra: Partial<SidebarSpace> = {}): SidebarSpace => ({
  id,
  name: id,
  color: "blue",
  ...extra,
});
const thread = (id: string, extra: Partial<SpaceThread> = {}): SpaceThread => ({
  environmentId: "env",
  id,
  projectId: "p",
  lineage: { parentThreadId: null },
  ...extra,
});

describe("createSpaceResolver", () => {
  const spaces = [space("work"), space("home")];

  it("keeps a group whole and never splits it across spaces", () => {
    const a = thread("a", { group: { id: "g" } });
    const b = thread("b", { group: { id: "g" } });
    const resolver = createSpaceResolver({
      spaces,
      placements: { [groupPlacementKey("g")]: "work", [threadPlacementKey(b)]: "home" },
      threads: [a, b],
    });
    expect([resolver.threadSpace(a), resolver.threadSpace(b)]).toEqual(["work", "work"]);
  });

  it("lets one moved thread join a Main group without carrying the group off", () => {
    const a = thread("a", { group: { id: "g" } });
    const b = thread("b", { group: { id: "g" } });
    const c = thread("c", { group: { id: "g" } });
    const resolver = createSpaceResolver({
      spaces,
      placements: { [threadPlacementKey(c)]: "work" },
      threads: [a, b, c],
    });
    expect(resolver.groupSpace("g")).toBeNull();
  });

  it("puts child threads with their parent, and deleted spaces read as Main", () => {
    const parent = thread("parent");
    const child = thread("child", { lineage: { parentThreadId: "parent" } });
    const delegated = thread("delegated", {
      delegatedFrom: { environmentId: "env", threadId: "parent" },
    });
    const orphan = thread("orphan");
    const resolver = createSpaceResolver({
      spaces,
      placements: { [threadPlacementKey(parent)]: "home", [threadPlacementKey(orphan)]: "gone" },
      threads: [parent, child, delegated, orphan],
    });
    expect(resolver.threadSpace(child)).toBe("home");
    expect(resolver.threadSpace(delegated)).toBe("home");
    expect(resolver.threadSpace(orphan)).toBeNull();
  });
});

describe("placements", () => {
  it("moves to Main and returns a deleted space's items to Main, without dropping keys", () => {
    // Server settings deep-merge records, so a dropped key would keep its old space.
    const spaces = [space("work"), space("home")];
    const a = thread("a");
    const b = thread("b");
    const placed = placeInSpace(
      { [threadPlacementKey(a)]: "work", [threadPlacementKey(b)]: "home" },
      [threadPlacementKey(a)],
      null,
    );
    const removed = removeSpaceIn(spaces, placed, "home");
    expect(Object.keys(removed.placements)).toHaveLength(2);
    const resolver = createSpaceResolver({ ...removed, threads: [a, b] });
    expect([resolver.threadSpace(a), resolver.threadSpace(b)]).toEqual([null, null]);
    expect(removed.spaces.map((s) => s.id)).toEqual(["work"]);
  });

  it("moves threads of project spaces into places once", () => {
    const a = thread("a", { projectId: "mobile" });
    const b = thread("b", { projectId: "web" });
    const migrated = migrateProjectSpaces({
      spaces: [space("product", { projectKeys: ["mobile"] })],
      placements: {},
      threads: [a, b],
      projectKeyOf: (t) => t.projectId,
    });
    expect(migrated?.placements).toEqual({ [threadPlacementKey(a)]: "product" });
    expect(migrated?.spaces[0]).not.toHaveProperty("projectKeys");
    expect(
      migrateProjectSpaces({
        spaces: migrated!.spaces,
        placements: {},
        threads: [a],
        projectKeyOf: () => null,
      }),
    ).toBeNull();
  });
});

describe("stepSpace", () => {
  it("steps from Main through the spaces and stops at the ends", () => {
    const spaces = [space("work"), space("home")];
    expect(stepSpace(spaces, null, -1)).toBeNull();
    expect(stepSpace(spaces, null, 1)).toBe("work");
    expect(stepSpace(spaces, "home", 1)).toBe("home");
    expect(stepSpace(spaces, "gone", 1)).toBe("work");
  });
});
