// Fork-only: draw a tracker's states the way the tracker does (Linear's shapes, in its colours).
import type { IssueState, IssueStateStage } from "@t3tools/contracts";
import { useId } from "react";

import type { Icon } from "~/components/Icons";

const RING = { cx: 7, cy: 7, r: 6, fill: "none", stroke: "currentColor", strokeWidth: 1.5 };

const Backlog: Icon = (props) => (
  <svg viewBox="0 0 14 14" {...props}>
    <circle {...RING} strokeDasharray="1.4 1.74" strokeDashoffset="0.65" />
  </svg>
);

const Unstarted: Icon = (props) => (
  <svg viewBox="0 0 14 14" {...props}>
    <circle {...RING} />
  </svg>
);

const Started: Icon = (props) => (
  <svg viewBox="0 0 14 14" {...props}>
    <circle {...RING} />
    <circle
      cx="7"
      cy="7"
      r="2"
      fill="none"
      stroke="currentColor"
      strokeWidth="4"
      strokeDasharray="6.283 12.566"
      transform="rotate(-90 7 7)"
    />
  </svg>
);

const Triage: Icon = (props) => (
  <svg viewBox="0 0 14 14" {...props}>
    <circle {...RING} />
    <circle cx="7" cy="7" r="2" fill="currentColor" />
  </svg>
);

/** A filled disc with a mark cut out of it, as Linear draws finished states. */
function cutoutDisc(mark: string): Icon {
  return function CutoutDisc(props) {
    const maskId = useId();
    return (
      <svg viewBox="0 0 14 14" {...props}>
        <mask id={maskId}>
          {/* A mask reads luminance: white keeps the disc, black cuts the mark out. */}
          {/* oxlint-disable-next-line shadcn/no-raw-colors -- mask luminance, not a visible colour */}
          <rect width="14" height="14" fill="white" />
          <path
            d={mark}
            fill="none"
            // oxlint-disable-next-line shadcn/no-raw-colors -- mask luminance, not a visible colour
            stroke="black"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </mask>
        <circle cx="7" cy="7" r="7" fill="currentColor" mask={`url(#${maskId})`} />
      </svg>
    );
  };
}

const SHAPES: Record<IssueStateStage, Icon> = {
  triage: Triage,
  backlog: Backlog,
  unstarted: Unstarted,
  started: Started,
  completed: cutoutDisc("M4.2 7.2 6.1 9 9.8 5.2"),
  canceled: cutoutDisc("M4.9 4.9 9.1 9.1M9.1 4.9 4.9 9.1"),
  duplicate: cutoutDisc("M4.9 4.9 9.1 9.1M9.1 4.9 4.9 9.1"),
};

// One component per stage and colour, so a re-render never remounts the icon.
const tinted = new Map<string, Icon>();

function tintedShape(stage: IssueStateStage, color: string): Icon {
  const cacheKey = `${stage}${color}`;
  const cached = tinted.get(cacheKey);
  if (cached) return cached;
  const Shape = SHAPES[stage];
  const Tinted: Icon = ({ style, ...props }) => <Shape {...props} style={{ ...style, color }} />;
  tinted.set(cacheKey, Tinted);
  return Tinted;
}

/** The tracker's own look for a state, or null when the tracker doesn't say how it looks. */
export function trackerStatePresentation(state: IssueState) {
  if (state.stage === undefined || state.color === undefined) return null;
  if (!/^#[0-9a-f]{3,8}$/i.test(state.color)) return null;
  return {
    label: state.name,
    toneClassName: "",
    Icon: tintedShape(state.stage, state.color),
  };
}
