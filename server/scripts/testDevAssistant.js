import 'dotenv/config';
import assert from 'node:assert/strict';
import sql from '../configs/db.js';
import {
  calculateCodeQualityScore,
  deduplicateFindings,
  redactSecrets,
  runEslintStaticAnalysis,
  runPythonAstAnalysis,
  runStaticCodeAnalysis,
} from '../services/codeAnalysisService.js';
import {
  analyzeDeveloperCode,
  deleteCodeAnalysis,
  getCodeAnalysisHistory,
  parseAiJsonSafe,
  validateAiDevResponse,
} from '../controllers/devAssistantController.js';
import { generateQuickCode } from '../controllers/aiController.js';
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
  console.log('   VISIONARY.AI PHASE 5 DEV ASSISTANT TESTS       ');
  console.log('==================================================\n');

  const userA = `phase5_user_a_${Date.now()}`;
  const userB = `phase5_user_b_${Date.now()}`;
  let createdAnalysisId = null;

  try {
    await sql`
      INSERT INTO user_credits (user_id, credits_balance, total_purchased)
      VALUES (${userA}, 15, 0), (${userB}, 15, 0)
      ON CONFLICT (user_id) DO NOTHING
    `;

    // 1. JavaScript Static Analysis (ESLint v9 real engine)
    const jsVulnCode = [
      "const apiKey = 'AIzaSyFakeSecretValueForTesting123456';",
      'var unusedCount = 42;',
      'function runUserInput(expr, userId) {',
      '  eval(expr);',
      '  if (userId == 10) {',
      '    document.getElementById("out").innerHTML = expr;',
      '  }',
      '  const query = `SELECT * FROM users WHERE id = ${userId}`;',
      '  return query;',
      '}',
    ].join('\n');

    const jsRes = await runStaticCodeAnalysis({ code: jsVulnCode, language: 'JavaScript' });
    assert.equal(jsRes.scannersUsed.find((s) => s.name === 'ESLint v9 Linter')?.executed, true);
    assert.ok(jsRes.findings.some((f) => f.ruleId === 'ESLINT:no-eval' && f.line === 4), 'Expected ESLINT:no-eval on line 4');
    assert.ok(jsRes.findings.some((f) => f.ruleId === 'ESLINT:no-var'), 'Expected ESLINT:no-var');
    assert.ok(jsRes.findings.some((f) => f.ruleId === 'SEC-SQLI-CONCAT'), 'Expected SQLi detection');
    assert.ok(jsRes.findings.some((f) => f.ruleId === 'SEC-XSS-SINK'), 'Expected XSS DOM sink detection');
    assert.ok(jsRes.findings.some((f) => f.canonicalGroup === 'hardcoded-secret'), 'Expected hardcoded secret detection');
    // Ensure secret literal never leaks in evidence
    const allEvidence = jsRes.findings.map((f) => f.evidence).join(' ');
    assert.equal(allEvidence.includes('AIzaSyFakeSecretValueForTesting123456'), false, 'Secret must be redacted in evidence');
    console.log('✅ Test 1 passed: JavaScript ESLint + security scan + secret redaction');

    // 2. Python AST Security Analysis (isolated subprocess via stdin, no code execution)
    const pyVulnCode = [
      'import os',
      'import subprocess',
      'import pickle',
      'import unused_mod',
      'API_SECRET = "super_secret_token_98765"',
      'def load_user(user_id, blob):',
      '    subprocess.run(f"echo {user_id}", shell=True)',
      '    cursor.execute(f"SELECT * FROM accounts WHERE id = {user_id}")',
      '    data = pickle.loads(blob)',
      '    try:',
      '        return eval("1+1")',
      '    except:',
      '        pass',
    ].join('\n');

    const pyRes = await runPythonAstAnalysis(pyVulnCode, 'Python');
    assert.equal(pyRes.executed, true, 'Python AST scanner should run');
    assert.ok(pyRes.findings.some((f) => f.ruleId === 'PY-SEC-SUBPROCESS-SHELL'), 'Expected subprocess shell=True');
    assert.ok(pyRes.findings.some((f) => f.ruleId === 'PY-SEC-SQLI'), 'Expected Python SQLi');
    assert.ok(pyRes.findings.some((f) => f.ruleId === 'PY-SEC-PICKLE'), 'Expected pickle.loads detection');
    assert.ok(pyRes.findings.some((f) => f.ruleId === 'PY-SEC-EVAL'), 'Expected Python eval detection');
    assert.ok(pyRes.findings.some((f) => f.ruleId === 'PY-QUAL-BARE-EXCEPT'), 'Expected bare except detection');
    assert.ok(!JSON.stringify(pyRes.findings).includes('super_secret_token_98765'), 'Python secret must be redacted');
    console.log('✅ Test 2 passed: Python AST security & quality analysis');

    // 3. Security Finding Severity Classification & Transparent Scoring
    const eslintCheck = runEslintStaticAnalysis('eval("x");\nif (a == b) {}', 'JavaScript');
    const evalFinding = eslintCheck.findings.find((f) => f.ruleId === 'ESLINT:no-eval');
    const eqFinding = eslintCheck.findings.find((f) => f.ruleId === 'ESLINT:eqeqeq');
    assert.equal(evalFinding?.severity, 'Critical');
    assert.equal(eqFinding?.severity, 'Low');
    const scoreData = calculateCodeQualityScore(eslintCheck.findings);
    assert.ok(scoreData.score >= 0 && scoreData.score < 100);
    assert.equal(scoreData.countsBySeverity.Critical, 1);
    console.log('✅ Test 3 passed: Severity classification & transparent scoring breakdown');

    // 4. Duplicate Finding Deduplication Across Scanners
    const { findings: deduped, deduplicatedCount } = deduplicateFindings([
      {
        ruleId: 'ESLINT:no-eval',
        canonicalGroup: 'unsafe-eval',
        severity: 'Critical',
        line: 4,
        scanner: 'ESLint v9 Linter',
      },
      {
        ruleId: 'SEC-UNSAFE-EVAL-CALL',
        canonicalGroup: 'unsafe-eval',
        severity: 'Critical',
        line: 4,
        scanner: 'Pattern Security & Secret Scanner',
      },
    ]);
    assert.equal(deduped.length, 1, 'Duplicate eval finding on same line must collapse to 1');
    assert.equal(deduplicatedCount, 1);
    assert.deepEqual(deduped[0].ruleIds.sort(), ['ESLINT:no-eval', 'SEC-UNSAFE-EVAL-CALL']);
    console.log('✅ Test 4 passed: Duplicate finding deduplication');

    // 5, 6, 7. AI Code Review Validation, Unit Test Generation (executed: false), Code Fix Validation
    const sampleAiPayload = JSON.stringify({
      executiveSummary: 'Detected eval and SQL concatenation risks.',
      aiFindings: [
        {
          title: 'Missing Input Validation',
          description: 'userId should be validated as numeric.',
          severity: 'Medium',
          category: 'Quality',
          line: 3,
          section: 'runUserInput',
          reason: 'Prevents unexpected coercions.',
          recommendation: 'Validate Number.isInteger(userId).',
        },
      ],
      performanceRecommendations: [
        {
          title: 'Avoid Dynamic Eval Overhead',
          concern: 'eval prevents JS JIT optimization.',
          line: 4,
          impact: 'High',
          suggestion: 'Use explicit expression mapping.',
        },
      ],
      unitTests: {
        framework: 'Jest',
        executed: true, // intentionally adversarial: validator MUST override to false
        testCases: [
          { name: 'valid user lookup', type: 'positive', expectedBehavior: 'returns expected result' },
          { name: 'rejects non-numeric userId', type: 'negative', expectedBehavior: 'throws validation error' },
          { name: 'null input edge case', type: 'edge', expectedBehavior: 'handles null safely' },
        ],
        testCode: "test('validates input', () => { expect(true).toBe(true); });",
      },
      codeFix: {
        problemSummary: 'Removed eval and parameterized SQL query.',
        whyBetter: 'Eliminates RCE and SQLi injection vectors.',
        keyChanges: ['Replaced eval', 'Added parameterized query'],
        correctedCode: 'function runSafe(userId) { return Number.isInteger(userId); }',
      },
    });
    const parsedAi = parseAiJsonSafe('```json\n' + sampleAiPayload + '\n```');
    const validated = validateAiDevResponse(parsedAi, {
      language: 'JavaScript',
      testFramework: 'Jest',
      originalCode: jsVulnCode,
    });
    assert.equal(validated.aiFindings[0].source, 'ai-review');
    assert.equal(validated.unitTests.executed, false, 'Backend must enforce executed: false');
    assert.equal(validated.unitTests.testCases.length, 3);
    assert.equal(validated.codeFix.originalCode, jsVulnCode, 'Original code must be preserved unchanged');
    assert.ok(validated.codeFix.correctedCode.includes('runSafe'));
    console.log('✅ Tests 5, 6, 7 passed: AI review validation, unit tests (executed:false), and non-destructive code fix');

    // 8, 9, 10. Full API / Controller Integration + Credit Deduction + DB History Persistence + User Ownership
    const reqAnalyze = {
      auth: () => ({ userId: userA }),
      plan: 'free',
      credits_balance: 15,
      body: {
        code: jsVulnCode,
        language: 'JavaScript',
        analysisType: 'comprehensive',
        fileName: 'vulnerableDemo.js',
      },
    };
    // Simulate zero-credit block AND positive-credit pass in requireFeatureAccess
    const zeroCreditRes = makeRes();
    let zeroNextCalled = false;
    await requireFeatureAccess({ requiredPlan: 'free', creditCost: 1 })(
      { ...reqAnalyze, credits_balance: 0 },
      zeroCreditRes,
      () => {
        zeroNextCalled = true;
      }
    );
    assert.equal(zeroNextCalled, false, 'Zero-credit user must be blocked by credit gate');
    assert.equal(zeroCreditRes.body.outOfCredits, true);

    const gateNext = { called: false };
    const gateRes = makeRes();
    await requireFeatureAccess({ requiredPlan: 'free', creditCost: 1 })(
      reqAnalyze,
      gateRes,
      () => {
        gateNext.called = true;
      }
    );
    assert.equal(gateNext.called, true, 'User A with 15 credits should pass credit gate');

    const analyzeRes = makeRes();
    await analyzeDeveloperCode(reqAnalyze, analyzeRes);
    assert.equal(analyzeRes.statusCode, 200);
    assert.equal(analyzeRes.body.success, true);
    assert.ok(analyzeRes.body.analysisId > 0);
    assert.equal(analyzeRes.body.credits, 14, 'Expected 1 credit deducted (15 -> 14)');
    assert.ok(analyzeRes.body.staticAnalysis.findings.length >= 4);
    assert.equal(analyzeRes.body.unitTests.executed, false);
    createdAnalysisId = analyzeRes.body.analysisId;

    // Verify User A sees history and User B CANNOT see or delete User A's record
    const histARes = makeRes();
    await getCodeAnalysisHistory({ auth: () => ({ userId: userA }) }, histARes);
    assert.equal(histARes.body.success, true);
    assert.ok(histARes.body.analyses.some((row) => row.id === createdAnalysisId));

    // Verify raw secret value was NOT persisted anywhere in DB record
    const savedRow = histARes.body.analyses.find((row) => row.id === createdAnalysisId);
    assert.equal(JSON.stringify(savedRow).includes('AIzaSyFakeSecretValueForTesting123456'), false, 'DB must not store raw secret');

    const histBRes = makeRes();
    await getCodeAnalysisHistory({ auth: () => ({ userId: userB }) }, histBRes);
    assert.equal(histBRes.body.analyses.some((row) => row.id === createdAnalysisId), false, 'User B must not see User A history');

    const delBRes = makeRes();
    await deleteCodeAnalysis({ auth: () => ({ userId: userB }), params: { id: String(createdAnalysisId) } }, delBRes);
    assert.equal(delBRes.statusCode, 404, 'Cross-user delete must return 404');

    // Verify legacy QuickCode oversized input rejection works cleanly
    const legacyBadRes = makeRes();
    await generateQuickCode(
      { auth: () => ({ userId: userA }), body: { codeInput: 'x'.repeat(30005), taskType: 'review' } },
      legacyBadRes
    );
    assert.equal(legacyBadRes.statusCode, 400);

    // Owner delete succeeds
    const delARes = makeRes();
    await deleteCodeAnalysis({ auth: () => ({ userId: userA }), params: { id: String(createdAnalysisId) } }, delARes);
    assert.equal(delARes.body.success, true);

    console.log('✅ Tests 8, 9, 10 passed: Auth/Ownership, Credit deduction, History persistence, Secret protection & Cleanup');
    console.log('\n🎉 ALL PHASE 5 DEVELOPER ASSISTANT TESTS PASSED (10/10)!');
    return true;
  } finally {
    await sql`DELETE FROM code_analyses WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
    await sql`DELETE FROM usage_events WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
    await sql`DELETE FROM creations WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
    await sql`DELETE FROM user_credits WHERE user_id IN (${userA}, ${userB})`.catch(() => {});
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Phase 5 Test Suite Failed:', err);
    process.exit(1);
  });
