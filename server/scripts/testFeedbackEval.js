import 'dotenv/config';
import assert from 'node:assert/strict';
import sql from '../configs/db.js';
import {
  evaluateAiResponse,
  METRIC_INTEGRITY_NOTICE,
  sanitizeFeedbackText,
} from '../services/aiEvaluationService.js';
import {
  deleteMyFeedback,
  evaluateResponseEndpoint,
  getMyEvaluations,
  getMyFeedback,
  submitAiFeedback,
} from '../controllers/feedbackController.js';
import { getAdminFeedbackAnalytics } from '../controllers/adminController.js';
import { adminAuth } from '../middlewares/auth.js';

const makeRes = () => ({
  statusCode: 200,
  body: null,
  status(c) {
    this.statusCode = c;
    return this;
  },
  json(b) {
    this.body = b;
    return this;
  },
});

async function runTests() {
  console.log('==================================================');
  console.log('   VISIONARY.AI PHASE 7 FEEDBACK & EVAL TESTS     ');
  console.log('==================================================\n');

  const userA = `phase7_user_a_${Date.now()}`;
  const userB = `phase7_user_b_${Date.now()}`;

  try {
    // 1. Objective Evaluation Service Unit Verification
    const ragGrounded = evaluateAiResponse({
      module: 'rag_document_chat',
      prompt: 'What are the transformer attention advantages?',
      responseText:
        'Based on [Excerpt #1, Page 2], transformer attention enables parallel sequence processing and captures long-range dependencies effectively.',
      context: { hasRelevantContext: true, topSimilarity: 0.84, chunksRetrieved: 3 },
    });
    assert.equal(ragGrounded.groundTruthAvailable, true);
    assert.equal(ragGrounded.accuracyGroundingScore, 84);
    assert.ok(ragGrounded.overallScore >= 75);

    const ragAbstained = evaluateAiResponse({
      module: 'rag_document_chat',
      prompt: 'What is the capital of Mars?',
      responseText:
        'I could not find relevant information regarding this question because the top semantic match score was below the grounding threshold.',
      context: { hasRelevantContext: false, topSimilarity: 0.31, chunksRetrieved: 0 },
    });
    assert.equal(ragAbstained.groundTruthAvailable, true);
    assert.equal(ragAbstained.accuracyGroundingScore, 95);

    const noRefEval = evaluateAiResponse({
      module: 'content_generation',
      prompt: 'Write a short blog intro about edge computing.',
      responseText:
        '## Edge Computing Basics\nEdge computing brings computation closer to data sources, reducing round-trip latency and bandwidth costs for IoT workloads.',
      context: {},
    });
    assert.equal(noRefEval.groundTruthAvailable, false, 'Unreferenced content must NOT claim factual accuracy');
    assert.equal(noRefEval.accuracyGroundingScore, null);
    assert.equal(noRefEval.factualAccuracyStatus, 'N/A');
    assert.equal(noRefEval.labels.overall, 'Overall Quality Estimate');
    console.log('✅ Test 1 passed: Objective evaluation metrics & ground-truth epistemic separation');

    // 2. Invalid Input & Unauthorized / Admin Auth Checks
    const badModRes = makeRes();
    await submitAiFeedback(
      { auth: () => ({ userId: userA }), body: { module: 'unknown_mod', responseId: 'r1', rating: 'up' } },
      badModRes
    );
    assert.equal(badModRes.statusCode, 400);

    const badRatingRes = makeRes();
    await submitAiFeedback(
      { auth: () => ({ userId: userA }), body: { module: 'quick_code', responseId: 'r1', rating: '5stars' } },
      badRatingRes
    );
    assert.equal(badRatingRes.statusCode, 400);

    const badCommentRes = makeRes();
    await submitAiFeedback(
      { auth: () => ({ userId: userA }), body: { module: 'quick_code', responseId: 'r1', rating: 'down', comment: 'x'.repeat(1600) } },
      badCommentRes
    );
    assert.equal(badCommentRes.statusCode, 400);

    const unauthAdminRes = makeRes();
    let adminNextCalled = false;
    await adminAuth({ auth: async () => ({ userId: null }) }, unauthAdminRes, () => {
      adminNextCalled = true;
    });
    assert.equal(adminNextCalled, false);
    assert.equal(unauthAdminRes.statusCode, 401, 'Unauthenticated admin access must return 401');
    console.log('✅ Test 2 passed: Input validation & unauthorized admin blocking');

    // 3. Positive + Negative Feedback Submission, Secret/PII Redaction, Upsert & Persistence
    const upRes = makeRes();
    await submitAiFeedback(
      {
        auth: () => ({ userId: userA }),
        body: {
          module: 'ml_career_prediction',
          responseId: 'ml_pred_101',
          rating: 'up',
          comment: 'Helpful role probabilities!',
          metadata: { predictedRole: 'Java Backend Developer', confidenceStatus: 'confident' },
          evaluationPayload: {
            prompt: 'Java Backend Developer',
            responseText: 'Strong match on Spring Boot, REST API, PostgreSQL.',
            context: { topPredictionsCount: 3, topConfidencePct: 78, isLowConfidence: false, hasExplanation: true, hasSkillGap: true },
          },
        },
      },
      upRes
    );
    assert.equal(upRes.statusCode, 200);
    assert.equal(upRes.body.success, true);
    assert.equal(upRes.body.feedback.rating, 'up');
    assert.ok(upRes.body.evaluation.id > 0);
    assert.equal(upRes.body.metricIntegrityNotice, METRIC_INTEGRITY_NOTICE);

    // Negative feedback containing email + API key that MUST be redacted before DB storage
    const downRes = makeRes();
    await submitAiFeedback(
      {
        auth: () => ({ userId: userA }),
        body: {
          module: 'rag_document_chat',
          responseId: 'doc_msg_999',
          rating: 'down',
          issueCategory: 'incomplete',
          comment: 'Missed page 4 details. Contact alice@example.com or key AIzaSySecretKeyShouldRedact123456',
          metadata: { hasRelevantContext: true, topSimilarity: 0.72, chunksRetrieved: 2 },
        },
      },
      downRes
    );
    assert.equal(downRes.statusCode, 200);
    assert.equal(downRes.body.feedback.rating, 'down');
    assert.equal(downRes.body.feedback.issue_category, 'incomplete');
    assert.equal(downRes.body.feedback.comment.includes('alice@example.com'), false, 'Email must be redacted');
    assert.equal(downRes.body.feedback.comment.includes('AIzaSySecretKeyShouldRedact123456'), false, 'Token must be redacted');

    // Upsert check: changing rating on ml_pred_101 from up -> down updates existing row instead of duplicating
    const upsertRes = makeRes();
    await submitAiFeedback(
      {
        auth: () => ({ userId: userA }),
        body: {
          module: 'ml_career_prediction',
          responseId: 'ml_pred_101',
          rating: 'down',
          issueCategory: 'irrelevant',
          comment: 'Updated vote after closer review.',
        },
      },
      upsertRes
    );
    assert.equal(upsertRes.body.feedback.id, upRes.body.feedback.id, 'Upsert must update same row cleanly');
    assert.equal(upsertRes.body.feedback.rating, 'down');
    console.log('✅ Test 3 passed: Feedback persistence, PII/secret redaction, and duplicate-prevention upsert');

    // 4. Direct Evaluation Endpoint + User Ownership Isolation
    const evalEndpointRes = makeRes();
    await evaluateResponseEndpoint(
      {
        auth: () => ({ userId: userA }),
        body: {
          module: 'quick_code',
          responseId: 'code_audit_55',
          prompt: 'Audit SQL query security',
          responseText: 'Use parameterized queries instead of template interpolation.',
          context: { scannersExecuted: true, staticFindingsCount: 2, hasCodeFix: true, hasUnitTests: true },
        },
      },
      evalEndpointRes
    );
    assert.equal(evalEndpointRes.statusCode, 200);
    assert.equal(evalEndpointRes.body.evaluation.ground_truth_available, true);

    const myFbARes = makeRes();
    await getMyFeedback({ auth: () => ({ userId: userA }), query: {} }, myFbARes);
    assert.equal(myFbARes.body.feedback.length, 2);

    const myFbBRes = makeRes();
    await getMyFeedback({ auth: () => ({ userId: userB }), query: {} }, myFbBRes);
    assert.equal(myFbBRes.body.feedback.length, 0, 'User B must see zero rows belonging to User A');

    const myEvalBRes = makeRes();
    await getMyEvaluations({ auth: () => ({ userId: userB }), query: {} }, myEvalBRes);
    assert.equal(myEvalBRes.body.evaluations.length, 0, 'User B must see zero evaluations belonging to User A');

    const crossDelRes = makeRes();
    await deleteMyFeedback(
      { auth: () => ({ userId: userB }), params: { id: String(downRes.body.feedback.id) } },
      crossDelRes
    );
    assert.equal(crossDelRes.statusCode, 404, 'Cross-user feedback delete must return 404');

    // Cross-user creation ownership spoofing check on feedback submission
    const [otherCreation] = await sql`
      INSERT INTO creations (user_id, prompt, content, type, title)
      VALUES (${userA}, 'User A secret prompt', 'User A article body', 'article', 'User A Creation')
      RETURNING id
    `;
    try {
      const spoofRes = makeRes();
      await submitAiFeedback(
        {
          auth: () => ({ userId: userB }),
          body: {
            module: 'content_generation',
            responseId: `creation:${otherCreation.id}`,
            rating: 'down',
            comment: 'Attempting to vote on another user response',
          },
        },
        spoofRes
      );
      assert.equal(spoofRes.statusCode, 404, 'Cross-user feedback against another user creation MUST return 404');
    } finally {
      await sql`DELETE FROM creations WHERE id = ${otherCreation.id}`.catch(() => {});
    }
    console.log('✅ Test 4 passed: Evaluation persistence and strict cross-user ownership isolation');

    // 5. Admin Analytics Aggregation & Zero-PII Exposure Verification
    const analyticsRes = makeRes();
    await getAdminFeedbackAnalytics({}, analyticsRes);
    assert.equal(analyticsRes.statusCode, 200);
    assert.equal(analyticsRes.body.success, true);
    assert.ok(analyticsRes.body.summary.totalFeedback >= 2);
    assert.ok(analyticsRes.body.summary.totalEvaluations >= 2);
    assert.ok(Array.isArray(analyticsRes.body.modulePerformance));
    assert.ok(Array.isArray(analyticsRes.body.frequentProblems));
    assert.ok(analyticsRes.body.lowRatedResponses.some((r) => r.response_id === 'doc_msg_999'));

    const analyticsJson = JSON.stringify(analyticsRes.body);
    assert.equal(analyticsJson.includes(userA), false, 'Admin analytics must NOT expose user_id values');
    assert.equal(analyticsJson.includes('alice@example.com'), false, 'Admin analytics must NOT expose user emails');
    assert.equal(analyticsJson.includes('AIzaSySecretKeyShouldRedact123456'), false, 'Admin analytics must NOT expose tokens');

    // Sanitizer direct sanity check
    assert.equal(sanitizeFeedbackText('reach me at test@domain.org').includes('test@domain.org'), false);

    // Owner deletes feedback record cleanly
    const ownerDelRes = makeRes();
    await deleteMyFeedback(
      { auth: () => ({ userId: userA }), params: { id: String(downRes.body.feedback.id) } },
      ownerDelRes
    );
    assert.equal(ownerDelRes.body.success, true);

    console.log('✅ Test 5 passed: Admin analytics aggregation, zero PII leakage, and cleanup verification');
    console.log('\n🎉 ALL PHASE 7 FEEDBACK & EVALUATION TESTS PASSED (5/5)!');
  } finally {
    await sql`DELETE FROM ai_feedback WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
    await sql`DELETE FROM ai_evaluations WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
    await sql`DELETE FROM usage_events WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Phase 7 Test Suite Failed:', err);
    process.exit(1);
  });
