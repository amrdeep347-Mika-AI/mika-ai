import assert from "node:assert/strict";
import { buildServerVerifiedOutcomeMetadata } from "../src/lib/teaching/explanationEffectiveness";
import {
  buildSignedServerAssessmentRow,
  buildSignedServerStrategyOutcomeRow,
  issueServerAssessmentToken,
  verifyServerAssessmentRow,
  verifyServerStrategyOutcomeRow,
  verifyServerAssessmentToken,
} from "../src/lib/teaching/serverEvidenceAttestation";

/**
 * Security regression assertions for valid-HMAC replay via direct PostgREST INSERT
 * and assessment-token replay. Expected to fail on the reviewed implementation.
 */
const studentId = "w506-replay-student";
const question = "Find current for V=12 V and R=4 Ω";
const expectedAnswer = "3 A";
const token = issueServerAssessmentToken({
  studentId,
  classNumber: 10,
  subjectSlug: "science",
  chapterSlug: "electricity",
  topicSlug: "ohms-law",
  question,
  expectedAnswer,
  itemId: "item-1",
  nowMs: 1_800_000_000_000,
});
assert.ok(token);
const tokenCheck = {
  token,
  studentId,
  classNumber: 10,
  subjectSlug: "science",
  chapterSlug: "electricity",
  topicSlug: "ohms-law",
  question,
  expectedAnswer,
  nowMs: 1_800_000_001_000,
};
const firstUse = verifyServerAssessmentToken(tokenCheck);
const replayUse = verifyServerAssessmentToken(tokenCheck);
assert.ok(firstUse);
assert.equal(
  replayUse,
  null,
  "An assessment token must be consumed or otherwise reject a second submission"
);

const commonAssessment = {
  studentId,
  classNumber: 10,
  subjectSlug: "science",
  chapterSlug: "electricity",
  topicSlug: "ohms-law",
  question,
  expectedAnswer,
  studentAnswer: "48 A",
  studentReasoning: "I thought about it.",
  isCorrect: false,
  misconceptionState: "insufficient_evidence" as const,
  hadHighConfidenceMiss: false,
};
const sourceAssessment = buildSignedServerAssessmentRow({
  ...commonAssessment,
  attemptId: "same-client-payload-attempt-A",
});
const replayedAssessment = buildSignedServerAssessmentRow({
  ...commonAssessment,
  attemptId: "attacker-random-attempt-B",
});
assert.ok(sourceAssessment && replayedAssessment);
assert.equal(
  replayedAssessment.client_event_id,
  sourceAssessment.client_event_id,
  "Changing a client-controlled attemptId must not mint a second trusted event for the same token/outcome"
);
assert.ok(verifyServerAssessmentRow(sourceAssessment, studentId));

const copiedAssessment = {
  ...sourceAssessment,
  client_event_id: "attacker-chosen-new-event-id",
};
assert.equal(
  verifyServerAssessmentRow(copiedAssessment, studentId),
  null,
  "A copied valid assessment signature must not authenticate a second event id"
);

const outcome = buildServerVerifiedOutcomeMetadata({
  preMisconceptionState: "likely_misconception",
  postMisconceptionState: "demonstrated_understanding",
  strategyUsed: "worked_example",
  previousStrategy: "simple_explanation",
  attemptNumber: 3,
  trustedPriorMissCount: 2,
});
const sourceStrategy = buildSignedServerStrategyOutcomeRow({
  studentId,
  classNumber: 10,
  subjectSlug: "science",
  chapterSlug: "electricity",
  topicSlug: "ohms-law",
  outcome,
});
assert.ok(sourceStrategy);

const copiedStrategy = {
  ...sourceStrategy,
  class_number: 8,
  chapter_slug: "fractions",
  topic_slug: "comparing-fractions",
  concept_key: "8:science:fractions:comparing-fractions",
};
assert.equal(
  verifyServerStrategyOutcomeRow(copiedStrategy, studentId),
  null,
  "A valid strategy signature must not authenticate changed curriculum columns"
);
