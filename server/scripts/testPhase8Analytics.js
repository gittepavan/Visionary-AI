import 'dotenv/config';
import assert from 'node:assert/strict';
import sql from '../configs/db.js';
import { getUnifiedHistory, getUsageStats } from '../controllers/historyController.js';
import { getAdminFeedbackAnalytics, getAdminOverview } from '../controllers/adminController.js';
import { adminAuth, deductUserCredits, requireFeatureAccess } from '../middlewares/auth.js';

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
  console.log('   VISIONARY.AI PHASE 8 & 9 ANALYTICS SUITE       ');
  console.log('==================================================\n');

  const userA = `phase8_user_a_${Date.now()}`;
  const userEmpty = `phase8_empty_${Date.now()}`;

  try {
    await sql`
      INSERT INTO user_credits (user_id, credits_balance, total_purchased)
      VALUES (${userA}, 2, 0), (${userEmpty}, 10, 0)
      ON CONFLICT (user_id) DO NOTHING
    `;

    // 1. Empty Analytics Handling (new user with zero records)
    const emptyStatsRes = makeRes();
    await getUsageStats(
      { auth: () => ({ userId: userEmpty }), plan: 'free', free_usage: 0, query: { days: '30' } },
      emptyStatsRes
    );
    assert.equal(emptyStatsRes.statusCode, 200);
    assert.equal(emptyStatsRes.body.success, true);
    assert.equal(emptyStatsRes.body.stats.totalAiOperations, 0);
    assert.equal(emptyStatsRes.body.stats.usageOverTime.length, 0);
    assert.equal(emptyStatsRes.body.stats.workflowStats.successRatePct, null);

    const emptyHistRes = makeRes();
    await getUnifiedHistory({ auth: () => ({ userId: userEmpty }), query: {} }, emptyHistRes);
    assert.equal(emptyHistRes.body.history.length, 0);
    console.log('✅ Test 1 passed: Empty analytics state returns clean zeros & null rates');

    // 2. Date Validation Rejection
    const badDateRes = makeRes();
    await getUsageStats(
      {
        auth: () => ({ userId: userA }),
        query: { startDate: '2026-99-99', endDate: 'not-a-date' },
      },
      badDateRes
    );
    assert.equal(badDateRes.statusCode, 400, 'Invalid date filter must return HTTP 400');

    const invertedDateRes = makeRes();
    await getUsageStats(
      {
        auth: () => ({ userId: userA }),
        query: { startDate: '2026-12-10', endDate: '2026-12-01' },
      },
      invertedDateRes
    );
    assert.equal(invertedDateRes.statusCode, 400, 'Inverted custom date range must return HTTP 400');
    console.log('✅ Test 2 passed: Analytics custom date validation guards');

    // 3. Seed Real Operations for User A & Verify Isolation + Aggregations
    await sql`
      INSERT INTO creations (user_id, prompt, content, type, title)
      VALUES (${userA}, 'Analytics Seed Prompt', 'Generated text', 'article', 'Seed Article')
    `;
    await sql`
      INSERT INTO workflow_runs (user_id, template_id, title, status, duration_ms)
      VALUES (${userA}, 'code-review-to-tests', 'Seed WF', 'completed', 2400),
             (${userA}, 'document-to-report', 'Failed WF', 'failed', 1100)
    `;
    await sql`
      INSERT INTO usage_events (user_id, module, operation, status, metadata)
      VALUES (${userA}, 'writing', 'generate_article', 'success', ${JSON.stringify({ creditsUsed: 1 })}::jsonb),
             (${userA}, 'workflow_automation', 'run_workflow', 'failed', ${JSON.stringify({ creditsUsed: 0 })}::jsonb)
    `;

    const statsARes = makeRes();
    await getUsageStats(
      { auth: () => ({ userId: userA }), plan: 'free', free_usage: 0, query: { days: '7' } },
      statsARes
    );
    assert.equal(statsARes.body.success, true);
    assert.equal(statsARes.body.stats.totalCreations, 1);
    assert.equal(statsARes.body.stats.totalWorkflows, 2);
    assert.equal(statsARes.body.stats.workflowStats.completed, 1);
    assert.equal(statsARes.body.stats.workflowStats.failed, 1);
    assert.equal(statsARes.body.stats.workflowStats.successRatePct, 50);
    assert.equal(statsARes.body.stats.creditsUsed, 1);
    assert.ok(statsARes.body.stats.totalAiOperations >= 3);
    assert.ok(statsARes.body.stats.usageOverTime.length >= 1);

    // Ensure User Empty STILL sees 0 (ownership isolation)
    const isolationStatsRes = makeRes();
    await getUsageStats(
      { auth: () => ({ userId: userEmpty }), plan: 'free', free_usage: 0, query: { days: '30' } },
      isolationStatsRes
    );
    assert.equal(isolationStatsRes.body.stats.totalAiOperations, 0);
    console.log('✅ Test 3 passed: Populated user analytics, date filters & cross-user isolation');

    // 4. Admin Telemetry Endpoints & Authorization Gate
    const adminBlockedRes = makeRes();
    let adminAllowed = false;
    await adminAuth({ auth: async () => ({ userId: null }) }, adminBlockedRes, () => {
      adminAllowed = true;
    });
    assert.equal(adminAllowed, false);
    assert.equal(adminBlockedRes.statusCode, 401);

    const adminOverRes = makeRes();
    await getAdminOverview({ query: { days: '30' } }, adminOverRes);
    assert.equal(adminOverRes.body.success, true);
    assert.ok(adminOverRes.body.overview.activeUsers.inWindow >= 1);
    assert.ok(adminOverRes.body.overview.totalAiOperations >= 3);
    assert.ok('failureRatePct' in adminOverRes.body.overview.errorStats);
    assert.ok('totalRemainingCredits' in adminOverRes.body.overview.creditSummary);

    const adminFbRes = makeRes();
    await getAdminFeedbackAnalytics({ query: { days: '30' } }, adminFbRes);
    assert.equal(adminFbRes.body.success, true);
    assert.ok(Array.isArray(adminFbRes.body.evaluationTrends));
    console.log('✅ Test 4 passed: Admin overview, active users, workflow/error telemetry, and evaluation trends');

    // 5. Credit Race / Insufficient Credit Guard
    // User A starts with balance = 2; launch 3 concurrent 1-credit deductions -> must end cleanly at 0 (never negative!)
    const results = await Promise.all([
      deductUserCredits(userA, 1),
      deductUserCredits(userA, 1),
      deductUserCredits(userA, 1),
    ]);
    results.forEach((bal) => assert.ok(bal >= 0, 'Credit balance must never drop below zero'));
    const [finalCreditRow] = await sql`SELECT credits_balance FROM user_credits WHERE user_id = ${userA}`;
    assert.equal(finalCreditRow.credits_balance, 0);

    // Zero-credit user must be blocked by requireFeatureAccess
    const blockedGateRes = makeRes();
    let gatePassed = false;
    await requireFeatureAccess({ requiredPlan: 'free', creditCost: 1 })(
      { auth: () => ({ userId: userA }), plan: 'free', credits_balance: 0 },
      blockedGateRes,
      () => { gatePassed = true; }
    );
    assert.equal(gatePassed, false);
    assert.equal(blockedGateRes.body.outOfCredits, true);

    console.log('✅ Test 5 passed: Parallel credit clamping (non-negative) & zero-credit enforcement');
    console.log('\n🎉 ALL PHASE 8 & 9 ANALYTICS & RELIABILITY TESTS PASSED (5/5)!');
  } finally {
    await sql`DELETE FROM workflow_runs WHERE user_id IN (${userA}, ${userEmpty})`.catch(() => {});
    await sql`DELETE FROM creations WHERE user_id IN (${userA}, ${userEmpty})`.catch(() => {});
    await sql`DELETE FROM usage_events WHERE user_id IN (${userA}, ${userEmpty})`.catch(() => {});
    await sql`DELETE FROM user_credits WHERE user_id IN (${userA}, ${userEmpty})`.catch(() => {});
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Phase 8 & 9 Analytics Test Suite Failed:', err);
    process.exit(1);
  });
