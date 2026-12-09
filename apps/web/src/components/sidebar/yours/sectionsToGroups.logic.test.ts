import { EnvironmentId, type SidebarCustomSection } from "@t3tools/contracts";
import { expect, it } from "vite-plus/test";

import { planSectionMigration } from "./sectionsToGroups.logic";

const env = EnvironmentId.make("env-a");
const sections: SidebarCustomSection[] = [
  {
    id: "d7fdedd61ffc",
    name: "qued",
    color: "orange",
    collapsed: false,
    icon: { kind: "emoji", value: "🟠" },
  },
  { id: "b4919a117d07", name: "ready for merge", color: "blue", collapsed: false },
];
const thread = (tags: string[], group: { id: string; name: string } | null = null) => ({
  environmentId: env,
  group,
  source: { tags },
});

it("moves each tagged thread into its section's group and keeps the section's look once", () => {
  const a = thread(["section:d7fdedd61ffc", "other"]);
  const b = thread(["section:d7fdedd61ffc"]);
  const c = thread(["section:b4919a117d07"]);
  const plan = planSectionMigration(sections, [a, b, c, thread(["other"])], () => ({
    b4919a117d07: { color: "red" },
  }));
  expect(plan.moves).toEqual([
    { thread: a, group: { id: "d7fdedd61ffc", name: "qued" }, staleTags: ["section:d7fdedd61ffc"] },
    { thread: b, group: { id: "d7fdedd61ffc", name: "qued" }, staleTags: ["section:d7fdedd61ffc"] },
    {
      thread: c,
      group: { id: "b4919a117d07", name: "ready for merge" },
      staleTags: ["section:b4919a117d07"],
    },
  ]);
  // A look the machine already has wins over the section's.
  expect([...plan.looks]).toEqual([
    [env, { d7fdedd61ffc: { color: "orange", icon: { kind: "emoji", value: "🟠" } } }],
  ]);
});

it("keeps a thread's existing group and leaves tags of sections this device does not know", () => {
  const grouped = thread(["section:d7fdedd61ffc"], { id: "g", name: "G" });
  const unknown = thread(["section:gone"]);
  const plan = planSectionMigration(sections, [grouped, unknown], () => undefined);
  expect(plan.moves).toEqual([
    { thread: grouped, group: null, staleTags: ["section:d7fdedd61ffc"] },
  ]);
  expect(plan.looks.size).toBe(0);
});
