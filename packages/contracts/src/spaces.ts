// Fork-only: sidebar spaces (like Arc's), kept in the primary machine's server settings.
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SchemaTransformation from "effect/SchemaTransformation";

import { SidebarSectionIcon } from "./sidebarSections.ts";

/**
 * A place in the sidebar. Every thread and thread group lives in exactly one space; whatever
 * the user never moved lives in Main, which is not stored. Array order is the switcher's order.
 */
export const SidebarSpace = Schema.Struct({
  id: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(64)),
  name: Schema.String,
  // A plain string, so a color added by a newer client does not drop the space here.
  color: Schema.String.pipe(Schema.withDecodingDefault(Effect.succeed("gray"))),
  icon: Schema.optionalKey(SidebarSectionIcon),
  /** Only read once, to move threads from the first version's project-based spaces. */
  projectKeys: Schema.optionalKey(Schema.Array(Schema.String)),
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

/**
 * Main's own name and look. Null keeps the default (a house named Main). The icon is null rather
 * than absent because settings patches deep-merge objects, and only a value clears the old one.
 */
export const SidebarMainSpace = Schema.Struct({
  name: Schema.String,
  color: Schema.String.pipe(Schema.withDecodingDefault(Effect.succeed("gray"))),
  icon: Schema.NullOr(SidebarSectionIcon).pipe(Schema.withDecodingDefault(Effect.succeed(null))),
});
export type SidebarMainSpace = typeof SidebarMainSpace.Type;

/**
 * Where moved items live: `thread:<environmentId>:<threadId>` or `group:<groupId>` to a space id.
 * An item missing here, or naming a deleted space, lives in Main.
 */
export const SidebarSpacePlacements = Schema.Record(Schema.String, Schema.String);
export type SidebarSpacePlacements = typeof SidebarSpacePlacements.Type;
