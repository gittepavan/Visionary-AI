import 'dotenv/config';
import assert from 'node:assert/strict';
import sql from '../configs/db.js';
import {
  cancelWorkflowRun,
  deleteWorkflowRun,
  getWorkflowRunById,
  getWorkflowRuns,
  retryWorkflowRun,
  runWorkflow,
} from '../controllers/workflowController.js';
import { requireFeatureAccess } from '../middlewares/auth.js';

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
  console.log('   VISIONARY.AI PHASE 6 WORKFLOW SUITE TESTS      ');
  console.log('==================================================\n');

  const userA = `phase6_user_a_${Date.now()}`;
  const userB = `phase6_user_b_${Date.now()}`;
  let userBProjectId = null;

  try {
    await sql`
      INSERT INTO user_credits (user_id, credits_balance, total_purchased)
      VALUES (${userA}, 20, 499), (${userB}, 20, 499)
      ON CONFLICT (user_id) DO NOTHING
    `;

    const [projB] = await sql`
      INSERT INTO projects (user_id, name, description)
      VALUES (${userB}, 'User B Private Project', 'Test ownership boundary')
      RETURNING id
    `;
    userBProjectId = projB.id;

    // 1. Validation, Edge Cases, Plan & Credit Gates
    const badTmplRes = makeRes();
    await runWorkflow(
      { auth: () => ({ userId: userA }), body: { templateId: 'non-existent-template' } },
      badTmplRes
    );
    assert.equal(badTmplRes.statusCode, 400);

    const missingInputsRes = makeRes();
    await runWorkflow(
      { auth: () => ({ userId: userA }), body: { templateId: 'code-review-to-tests', inputs: { code: '' } } },
      missingInputsRes
    );
    assert.equal(missingInputsRes.statusCode, 400);

    const oversizedRes = makeRes();
    await runWorkflow(
      {
        auth: () => ({ userId: userA }),
        body: {
          templateId: 'resume-to-learning-plan',
          inputs: { resumeText: 'a'.repeat(30005), jobDescription: 'Node.js dev' },
        },
      },
      oversizedRes
    );
    assert.equal(oversizedRes.statusCode, 400);

    const crossProjectRes = makeRes();
    await runWorkflow(
      {
        auth: () => ({ userId: userA }),
        body: {
          templateId: 'code-review-to-tests',
          projectId: userBProjectId,
          inputs: { code: 'const add = (a, b) => a + b;', language: 'JavaScript' },
        },
      },
      crossProjectRes
    );
    assert.equal(crossProjectRes.statusCode, 404, 'Using another user projectId must return 404');

    const freeGateRes = makeRes();
    let freeNext = false;
    await requireFeatureAccess({ requiredPlan: 'premium', creditCost: 3 })(
      { auth: () => ({ userId: userA }), plan: 'free', credits_balance: 20 },
      freeGateRes,
      () => { freeNext = true; }
    );
    assert.equal(freeNext, false);
    assert.equal(freeGateRes.body.requiresUpgrade, true);

    const lowCreditRes = makeRes();
    let creditNext = false;
    await requireFeatureAccess({ requiredPlan: 'premium', creditCost: 3 })(
      { auth: () => ({ userId: userA }), plan: 'premium', credits_balance: 2 },
      lowCreditRes,
      () => { creditNext = true; }
    );
    assert.equal(creditNext, false);
    assert.equal(lowCreditRes.body.outOfCredits, true);
    console.log('✅ Test 1 passed: Input validation, plan gate, credit gate, and cross-user project protection');

    // 2. Live End-to-End Execution (code-review-to-tests with real Gemini & Neon DB)
    const liveReq = {
      auth: () => ({ userId: userA }),
      plan: 'premium',
      credits_balance: 20,
      body: {
        templateId: 'code-review-to-tests',
        title: 'Live E2E Code Audit Pipeline',
        inputs: {
          language: 'JavaScript',
          code: 'export function safeDivide(a, b) {\n  if (b === 0) throw new Error("Division by zero");\n  return a / b;\n}',
        },
      },
    };
    const liveRes = makeRes();
    await runWorkflow(liveReq, liveRes);
    assert.equal(liveRes.statusCode, 200);
    assert.equal(liveRes.body.success, true);
    assert.equal(liveRes.body.credits, 17, 'Expected 3 credits deducted (20 -> 17)');
    assert.equal(liveRes.body.steps.length, 4);
    assert.ok(liveRes.body.steps.every((s) => s.status === 'completed' && s.durationMs >= 1));
    assert.equal(liveRes.body.executionReport.overallStatus, 'completed');
    assert.equal(liveRes.body.executionReport.completedTasks.length, 4);
    assert.equal(liveRes.body.executionReport.failedTasks.length, 0);
    assert.ok(liveRes.body.outputs.creationId > 0);
    const completedRunId = liveRes.body.run.id;
    console.log(`✅ Test 2 passed: Live E2E pipeline completed (4/4 steps, duration=${liveRes.body.durationMs}ms, deliverable #${liveRes.body.outputs.creationId})`);

    // 3. Deterministic Mid-Pipeline Failure + Partial Output Preservation + Retry Failed Step
    let callNum = 0;
    const failingAtStep3Ai = async () => {
      callNum += 1;
      if (callNum === 1) {
        return '- Missing Kubernetes\n- Missing Redis caching';
      }
      throw new Error('Simulated upstream Gemini timeout at step 3 (Bearer AIzaSecretShouldRedact1234567890)');
    };

    const failReq = {
      auth: () => ({ userId: userA }),
      body: {
        templateId: 'resume-to-learning-plan',
        title: 'Retryable Career Pipeline',
        inputs: {
          targetRole: 'Backend Engineer',
          resumeText: 'Node.js, Express, PostgreSQL backend developer with 3 years experience.',
          jobDescription: 'Seeking Backend Engineer with Node.js, PostgreSQL, Redis, Kubernetes.',
        },
      },
    };
    const failRes = makeRes();
    await runWorkflow(failReq, failRes, null, { aiFn: failingAtStep3Ai });

    assert.equal(failRes.statusCode, 500);
    assert.equal(failRes.body.success, false);
    assert.equal(failRes.body.failedStep, 3);
    assert.equal(failRes.body.steps[0].status, 'completed');
    assert.equal(failRes.body.steps[1].status, 'completed');
    assert.equal(failRes.body.steps[2].status, 'failed');
    assert.equal(failRes.body.steps[3].status, 'skipped');
    assert.equal(failRes.body.steps[2].error.includes('AIzaSecretShouldRedact1234567890'), false, 'Error must sanitize secrets');
    assert.equal(failRes.body.executionReport.completedTasks.length, 2);
    assert.equal(failRes.body.executionReport.failedTasks.length, 2);
    assert.ok(failRes.body.outputs.gaps.includes('Redis'), 'Completed Step 2 output must be preserved on failure');

    // Confirm credits were NOT deducted on failed run
    const [balAfterFail] = await sql`SELECT credits_balance FROM user_credits WHERE user_id = ${userA}`;
    assert.equal(balAfterFail.credits_balance, 17, 'Failed run must NOT deduct credits');
    const failedRunId = failRes.body.run.id;
    console.log('✅ Test 3 passed: Mid-pipeline failure handling, partial state save, error sanitization, zero credit deduction');

    // 4. Retry Failed Step (resumes at Step 3, reuses Steps 1-2, completes Step 3 & Step 4)
    let retryAiCalls = 0;
    const recoveredAi = async () => {
      retryAiCalls += 1;
      return 'Week 1-4: Redis caching mastery. Week 5-8: Kubernetes orchestration.';
    };

    const retryRes = makeRes();
    await retryWorkflowRun(
      { auth: () => ({ userId: userA }), params: { id: String(failedRunId) } },
      retryRes,
      null,
      { aiFn: recoveredAi }
    );

    assert.equal(retryRes.statusCode, 200);
    assert.equal(retryRes.body.success, true);
    assert.equal(retryRes.body.resumedFromStep, 3);
    assert.equal(retryAiCalls, 1, 'Only Step 3 AI call should execute on retry (Step 2 already completed)');
    assert.equal(retryRes.body.run.retry_count, 1);
    assert.equal(retryRes.body.steps[2].attempts, 2, 'Failed step should now record 2 attempts');
    assert.ok(retryRes.body.steps.every((s) => s.status === 'completed'));
    assert.equal(retryRes.body.executionReport.overallStatus, 'completed');
    assert.equal(retryRes.body.executionReport.failedTasks.length, 0);
    assert.ok(retryRes.body.outputs.trackerId > 0, 'Step 4 Career Tracker insert should succeed');
    assert.equal(retryRes.body.credits, 14, 'Expected 3 credits deducted after successful retry (17 -> 14)');

    // Retrying an already completed run must fail with 400
    const retryCompletedRes = makeRes();
    await retryWorkflowRun(
      { auth: () => ({ userId: userA }), params: { id: String(failedRunId) } },
      retryCompletedRes
    );
    assert.equal(retryCompletedRes.statusCode, 400);
    console.log('✅ Test 4 passed: Step-level retry resumed from Step 3, preserved Step 2, updated report & deducted credits');

    // 5. History Listing, Single Run Inspection, Cancellation, Ownership Isolation & Deletion
    const listARes = makeRes();
    await getWorkflowRuns({ auth: () => ({ userId: userA }) }, listARes);
    assert.equal(listARes.body.success, true);
    assert.ok(listARes.body.runs.some((r) => r.id === completedRunId));
    assert.ok(listARes.body.runs.some((r) => r.id === failedRunId));

    // User B cannot view, retry, cancel, or delete User A runs
    const bViewRes = makeRes();
    await getWorkflowRunById({ auth: () => ({ userId: userB }), params: { id: String(completedRunId) } }, bViewRes);
    assert.equal(bViewRes.statusCode, 404);

    const bRetryRes = makeRes();
    await retryWorkflowRun({ auth: () => ({ userId: userB }), params: { id: String(completedRunId) } }, bRetryRes);
    assert.equal(bRetryRes.statusCode, 404);

    const bDeleteRes = makeRes();
    await deleteWorkflowRun({ auth: () => ({ userId: userB }), params: { id: String(completedRunId) } }, bDeleteRes);
    assert.equal(bDeleteRes.statusCode, 404);

    // Test cancelling a running workflow owned by User A
    const [runningStub] = await sql`
      INSERT INTO workflow_runs (user_id, template_id, title, status, steps)
      VALUES (${userA}, 'document-to-report', 'Running Stub', 'running', ${JSON.stringify([{ step: 1, name: 'Ingest', status: 'running' }, { step: 2, name: 'Summary', status: 'pending' }])}::jsonb)
      RETURNING id
    `;
    const cancelRes = makeRes();
    await cancelWorkflowRun({ auth: () => ({ userId: userA }), params: { id: String(runningStub.id) } }, cancelRes);
    assert.equal(cancelRes.statusCode, 200);
    assert.equal(cancelRes.body.run.status, 'cancelled');

    const delRes = makeRes();
    await deleteWorkflowRun({ auth: () => ({ userId: userA }), params: { id: String(runningStub.id) } }, delRes);
    assert.equal(delRes.body.success, true);

    console.log('✅ Test 5 passed: History retrieval, cross-user ownership isolation, cancel, and deletion');
    console.log('\n🎉 ALL PHASE 6 WORKFLOW AUTOMATION TESTS PASSED (5/5)!');
  } finally {
    await sql`DELETE FROM workflow_runs WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
    await sql`DELETE FROM creations WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
    await sql`DELETE FROM career_tracker WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
    await sql`DELETE FROM projects WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
    await sql`DELETE FROM usage_events WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
    await sql`DELETE FROM user_credits WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Phase 6 Workflow Test Suite Failed:', err);
    process.exit(1);
  });
