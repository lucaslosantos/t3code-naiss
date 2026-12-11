// Fork-only: name a space and give it a look. Threads and groups get there by moving them.
import type { SidebarSectionIcon, SidebarSpace } from "@t3tools/contracts";
import { T, useGT } from "gt-react";
import { useRef, useState } from "react";

import { randomUUID } from "~/lib/utils";
import { Button } from "../../../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../../ui/dialog";
import { Input } from "../../../ui/input";
import { SectionIconPicker } from "../SectionIconPicker";
import { useMainSpaceLook } from "./MainSpace";
import { nextSpaceColor } from "./spaces.logic";
import {
  switchSpace,
  useMainSpace,
  useSpaceActions,
  useSpaces,
  type SpaceDialogRequest,
} from "./spacesStore";

export function SpaceDialog(props: { request: SpaceDialogRequest; onClose: () => void }) {
  const { request, onClose } = props;
  const gt = useGT();
  const spaces = useSpaces();
  const actions = useSpaceActions();
  const mainLook = useMainSpaceLook();
  const customMain = useMainSpace() !== null;
  const initial =
    request.kind === "edit"
      ? request.space
      : request.kind === "main"
        ? { ...mainLook, icon: mainLook.icon ?? undefined }
        : null;
  const [name, setName] = useState(initial?.name ?? "");
  const [color, setColor] = useState<string>(initial?.color ?? nextSpaceColor(spaces));
  const [icon, setIcon] = useState<SidebarSectionIcon | undefined>(initial?.icon);
  const [lookOpen, setLookOpen] = useState(false);
  const lookTriggerRef = useRef<HTMLButtonElement | null>(null);

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (request.kind === "main") {
      void actions.saveMain({ name: trimmed, color, icon: icon ?? null });
      onClose();
      return;
    }
    const space: SidebarSpace = {
      id: request.kind === "edit" ? request.space.id : randomUUID(),
      name: trimmed,
      color,
      ...(icon ? { icon } : {}),
    };
    void actions.save(space);
    if (request.kind === "create") switchSpace(space.id);
    onClose();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPopup className="sm:max-w-sm">
        <form
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{request.kind === "create" ? gt`New space` : gt`Edit space`}</DialogTitle>
            {request.kind === "create" ? (
              <DialogDescription>
                <T>Move threads and groups here with right-click → Move to space.</T>
              </DialogDescription>
            ) : request.kind === "main" ? (
              <DialogDescription>
                <T>Everything you haven't moved to another space lives here.</T>
              </DialogDescription>
            ) : null}
          </DialogHeader>
          <DialogPanel>
            <div className="flex items-center gap-2">
              <SectionIconPicker
                section={{
                  name: name.trim() || gt`Space`,
                  color,
                  icon,
                  setColor,
                  setIcon: (next) => setIcon(next ?? undefined),
                }}
                open={lookOpen}
                onOpenChange={setLookOpen}
                triggerRef={lookTriggerRef}
              />
              <Input
                aria-label={gt`Space name`}
                autoFocus
                placeholder={gt`Space name, like Product or Personal`}
                value={name}
                maxLength={60}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
          </DialogPanel>
          <DialogFooter>
            {request.kind === "main" && customMain ? (
              <Button
                type="button"
                variant="ghost"
                className="sm:mr-auto"
                onClick={() => {
                  void actions.saveMain(null);
                  onClose();
                }}
              >
                <T>Reset</T>
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={onClose}>
              <T>Cancel</T>
            </Button>
            <Button type="submit" disabled={!name.trim()}>
              {request.kind === "create" ? gt`Create space` : gt`Save`}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
