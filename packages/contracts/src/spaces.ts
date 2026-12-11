// Fork-only: sidebar spaces (like Arc's), kept in the primary machine's server settings.
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SchemaTransformation from "effect/SchemaTransformation";

import { SidebarSectionIcon } from "./sidebarSections.ts";

/** A named set of projects the sidebar can switch to. Array order is the switcher's order. */
export const SidebarSpace = Schema.Struct({
  id: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(64)),
  name: Schema.String,
  // A plain string, so a color added by a newer client does not drop the space here.
  color: Schema.String.pipe(Schema.withDecodingDefault(Effect.succeed("gray"))),
  icon: Schema.optionalKey(SidebarSectionIcon),
  /** Sidebar project keys, the same keys the project picker stores. */
  projectKeys: Schema.Array(Schema.String).pipe(Schema.withDecodingDefault(Effect.succeed([]))),
});
export type SidebarSpace = typeof SidebarSpace.Type;

const decodeSidebarSpace = Schema.decodeUnknownOption(SidebarSpace);

/** Bad entries drop alone, so a hand edit or a newer client cannot reset every space. */
export const SidebarSpaces = Schema.Array(Schema.Unknown).pipe(
  Schema.decodeTo(
    Schema.Array(Schema.toType(SidebarSpace)),
    SchemaTransformation.transform<ReadonlyArray<SidebarSpace>, ReadonlyArray<unknown>>({
      decode: (values) => values.flatMap((value) => Option.toArray(decodeSidebarSpace(value))),
      encode: (values) => values,
    }),
  ),
);
export type SidebarSpaces = typeof SidebarSpaces.Type;
