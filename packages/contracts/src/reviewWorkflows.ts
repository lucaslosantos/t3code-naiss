// Fork-only: saved review workflows, kept per project in each machine's server settings.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { ProviderInstanceId } from "./providerInstance.ts";

const ReviewWorkflowReviewer = Schema.Struct({
  instanceId: ProviderInstanceId,
  model: Schema.String,
});
export type ReviewWorkflowReviewer = typeof ReviewWorkflowReviewer.Type;

export const ReviewWorkflow = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  prompt: Schema.String,
  /** Runs once, by the orchestrating agent, after it merges the findings. Empty stops there. */
  afterReview: Schema.String.pipe(Schema.withDecodingDefaultKey(Effect.succeed(""))),
  reviewers: Schema.Array(ReviewWorkflowReviewer),
});
export type ReviewWorkflow = typeof ReviewWorkflow.Type;

export const ReviewWorkflows = Schema.Struct({
  workflows: Schema.Array(ReviewWorkflow),
  defaultId: Schema.NullOr(Schema.String),
});
export type ReviewWorkflows = typeof ReviewWorkflows.Type;

/** Keyed by project id. */
export const ProjectReviewWorkflows = Schema.Record(Schema.String, ReviewWorkflows);
export type ProjectReviewWorkflows = typeof ProjectReviewWorkflows.Type;
