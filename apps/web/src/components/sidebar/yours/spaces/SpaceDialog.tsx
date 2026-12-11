// Fork-only: name a space, give it a look, and choose its projects.
import type { SidebarSectionIcon, SidebarSpace } from "@t3tools/contracts";
import {
  groupIconFallbacks,
  pickableProjectGroups,
} from "@t3tools/client-runtime/state/project-grouping";
import { T, useGT } from "gt-react";
import { useRef, useState } from "react";

import { useSidebarProjectGroups } from "~/hooks/useSidebarProjectGroups";
import { randomUUID } from "~/lib/utils";
import { ProjectFavicon } from "../../../ProjectFavicon";
import { Button } from "../../../ui/button";
import { Checkbox } from "../../../ui/checkbox";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../../ui/dialog";
import { Input } from "../../../ui/input";
import { SectionIconPicker } from "../SectionIconPicker";
import { nextSpaceColor } from "./spaces.logic";
import { switchSpace, useSpaceActions, useSpaces, type SpaceDialogRequest } from "./spacesStore";

export function SpaceDialog(props: { request: SpaceDialogRequest; onClose: () => void }) {
  const { request, onClose } = props;
  const gt = useGT();
  const spaces = useSpaces();
  const actions = useSpaceActions();
  const projects = pickableProjectGroups(useSidebarProjectGroups());
  const initial = request.kind === "edit" ? request.space : null;
  const [name, setName] = useState(initial?.name ?? "");
  const [color, setColor] = useState<string>(initial?.color ?? nextSpaceColor(spaces));
  const [icon, setIcon] = useState<SidebarSectionIcon | undefined>(initial?.icon);
  const [projectKeys, setProjectKeys] = useState<readonly string[]>(
    initial?.projectKeys ?? (request.kind === "create" ? request.projectKeys : []),
  );
  const [lookOpen, setLookOpen] = useState(false);
  const lookTriggerRef = useRef<HTMLButtonElement | null>(null);

  const toggleProject = (key: string, checked: boolean) =>
    setProjectKeys((current) =>
      checked
        ? [...current.filter((candidate) => candidate !== key), key]
        : current.filter((candidate) => candidate !== key),
    );
  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const space: SidebarSpace = {
      id: initial?.id ?? randomUUID(),
      name: trimmed,
      color,
      ...(icon ? { icon } : {}),
      // Projects the dialog cannot show, such as one on a disconnected machine, stay in the space.
      projectKeys: [
        ...(initial?.projectKeys ?? []).filter(
          (key) => !projects.some((project) => project.projectKey === key),
        ),
        ...projects.map((project) => project.projectKey).filter((key) => projectKeys.includes(key)),
      ],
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
      <DialogPopup className="sm:max-w-md">
        <form
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{request.kind === "edit" ? gt`Edit space` : gt`New space`}</DialogTitle>
          </DialogHeader>
          <DialogPanel>
            <div className="flex min-h-0 flex-col gap-4">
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
              <div className="flex min-h-0 flex-col gap-1.5">
                <span className="text-muted-foreground text-xs">
                  <T>Projects in this space</T>
                </span>
                <div className="-mx-1 flex max-h-72 flex-col overflow-y-auto">
                  {projects.length === 0 ? (
                    <span className="px-1 py-2 text-muted-foreground text-sm">
                      <T>No projects yet.</T>
                    </span>
                  ) : (
                    projects.map((project) => (
                      <label
                        key={project.projectKey}
                        className="flex h-8 cursor-pointer items-center gap-2.5 rounded-md px-1.5 text-sm hover:bg-accent"
                      >
                        <Checkbox
                          checked={projectKeys.includes(project.projectKey)}
                          onCheckedChange={(checked) => toggleProject(project.projectKey, checked)}
                        />
                        <ProjectFavicon
                          project={project}
                          fallbackProjects={groupIconFallbacks(project.memberProjects, project)}
                          className="size-4"
                        />
                        <span className="truncate">{project.displayName}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>
            </div>
          </DialogPanel>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              <T>Cancel</T>
            </Button>
            <Button type="submit" disabled={!name.trim()}>
              {request.kind === "edit" ? gt`Save` : gt`Create space`}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
