import type { SidebarSpace } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  moveSpaceIn,
  nextSpaceColor,
  projectScopeItemsInSpace,
  scopeKeysWithinSpace,
  spaceForProject,
  stepSpace,
} from "./spaces.logic";

const space = (id: string, projectKeys: string[], color = "blue"): SidebarSpace => ({
  id,
  name: id,
  color,
  projectKeys,
});
const product = space("product", ["app", "site"]);
const legal = space("legal", ["contracts"], "green");
const spaces = [product, legal];

describe("stepSpace", () => {
  it("walks from Everything through each space and stops at the ends", () => {
    expect(stepSpace(spaces, null, 1)).toBe("product");
    expect(stepSpace(spaces, "product", 1)).toBe("legal");
    expect(stepSpace(spaces, "legal", 1)).toBe("legal");
    expect(stepSpace(spaces, "product", -1)).toBe(null);
    expect(stepSpace(spaces, null, -1)).toBe(null);
  });

  it("treats a deleted space as Everything", () => {
    expect(stepSpace(spaces, "gone", 1)).toBe("product");
  });
});

describe("scopeKeysWithinSpace", () => {
  it("narrows the picker inside the space, falling back to the whole space", () => {
    expect(scopeKeysWithinSpace(product, [])).toEqual(["app", "site"]);
    expect(scopeKeysWithinSpace(product, ["site", "contracts"])).toEqual(["site"]);
    expect(scopeKeysWithinSpace(product, ["contracts"])).toEqual(["app", "site"]);
    expect(scopeKeysWithinSpace(null, ["contracts"])).toEqual(["contracts"]);
  });
});

describe("spaceForProject", () => {
  it("keeps the current space when it has the project, else finds the one that does", () => {
    expect(spaceForProject(spaces, "product", "app")).toBe("product");
    expect(spaceForProject(spaces, "product", "contracts")).toBe("legal");
    expect(spaceForProject(spaces, "product", "elsewhere")).toBe(null);
  });

  it("stays in Everything, which already shows every project", () => {
    expect(spaceForProject(spaces, null, "contracts")).toBe(null);
  });
});

describe("projectScopeItemsInSpace", () => {
  it("keeps only the space's projects and the non-project items", () => {
    const items = [{ value: "all" }, { value: "app" }, { value: "contracts" }];
    expect(projectScopeItemsInSpace(items, product, (item) => item.value !== "all")).toEqual([
      { value: "all" },
      { value: "app" },
    ]);
  });
});

it("gives a new space a color no space uses yet", () => {
  expect(nextSpaceColor(spaces)).not.toMatch(/^(blue|green|gray)$/);
});

it("moves a space one place and ignores moves past the ends", () => {
  expect(moveSpaceIn(spaces, "legal", -1).map((s) => s.id)).toEqual(["legal", "product"]);
  expect(moveSpaceIn(spaces, "legal", 1)).toBe(spaces);
});
