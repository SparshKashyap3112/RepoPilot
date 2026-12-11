const assert = require('assert');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:5000/api';
const REPO_ID = 'repo_phase4_test';

const repoSourceDir = path.resolve(__dirname, 'storage/repositories', REPO_ID, 'source');
const appPyPath = path.join(repoSourceDir, 'app.py');

const originalCode = `def get_user(user_id):
    query = "SELECT * FROM users WHERE id = '" + user_id + "'"
    return database.execute(query)
`;

const fixedCode = `def get_user(user_id):
    query = "SELECT * FROM users WHERE id = %s"
    return database.execute(query, (user_id,))
`;

const unifiedDiff = '--- a/app.py\n+++ b/app.py\n@@ -1,3 +1,3 @@\n def get_user(user_id):\n-    query = "SELECT * FROM users WHERE id = \'" + user_id + "\'"\n-    return database.execute(query)\n+    query = "SELECT * FROM users WHERE id = %s"\n+    return database.execute(query, (user_id,))\n';

async function runTests() {
  console.log('\n========================================');
  console.log('RepoPilot Phase 4 End-to-End Integration');
  console.log('========================================\n');

  // Reset test file
  fs.writeFileSync(appPyPath, originalCode, 'utf-8');

  // Test 1: Verify existing repository route works
  console.log('[Test 1] Verifying existing /api/repositories...');
  const repoRes = await fetch(`${BASE_URL}/repositories`);
  assert.strictEqual(repoRes.status, 200);
  const repos = await repoRes.json();
  assert(Array.isArray(repos.data || repos));
  console.log('✓ Existing repositories endpoint works perfectly.');

  // Test 2: Test /api/review/score
  console.log('[Test 2] Testing POST /api/review/score...');
  const scorePayload = {
    review: {
      review_summary: 'Test summary',
      findings: [
        {
          title: 'SQL Injection in app.py',
          category: 'security',
          severity: 'high',
          file_path: 'app.py',
          line_number: 2,
          confidence: 0.95,
          description: 'Direct string concatenation in query',
          recommendation: 'Use parameterized queries'
        }
      ]
    }
  };
  const scoreRes = await fetch(`${BASE_URL}/review/score`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(scorePayload)
  });
  assert.strictEqual(scoreRes.status, 200);
  const scoreData = await scoreRes.json();
  assert.strictEqual(scoreData.status, 'success');
  assert.strictEqual(scoreData.result.overall_risk, 'high');
  assert.strictEqual(scoreData.result.findings[0].priority, 'P1 - High');
  assert.strictEqual(scoreData.result.findings[0].priority_score, 71.25);
  console.log(`✓ Review scored successfully: Risk=${scoreData.result.overall_risk}, Priority=${scoreData.result.findings[0].priority}`);

  // Test 3: Test /api/review/validate with valid patch
  console.log('[Test 3] Testing POST /api/review/validate with valid patch...');
  const validPatch = {
    file_path: 'app.py',
    original_code: originalCode,
    fixed_code: fixedCode,
    unified_diff: unifiedDiff,
    explanation: 'Replaced query concatenation with parameterized statement.'
  };

  const valRes = await fetch(`${BASE_URL}/review/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repositoryId: REPO_ID,
      patch: validPatch
    })
  });
  assert.strictEqual(valRes.status, 200);
  const valData = await valRes.json();
  if (!valData.validation.valid) {
    console.error('Validation errors:', valData.validation.errors);
  }
  assert.strictEqual(valData.status, 'success');
  assert.strictEqual(valData.validation.valid, true);
  assert(valData.validation.original_hash);
  assert(valData.validation.fixed_hash);
  console.log(`✓ Patch validated successfully: valid=${valData.validation.valid}, originalHash=${valData.validation.original_hash.slice(0, 10)}...`);

  // Test 4: Reject invalid patch (Path Traversal)
  console.log('[Test 4] Rejecting invalid patch (Path Traversal)...');
  const traversalPatch = { ...validPatch, file_path: '../system_files.py' };
  const traversalRes = await fetch(`${BASE_URL}/review/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repositoryId: REPO_ID,
      patch: traversalPatch
    })
  });
  const traversalData = await traversalRes.json();
  assert.strictEqual(traversalData.validation.valid, false);
  console.log(`✓ Path traversal correctly rejected: ${traversalData.validation.errors[0]}`);

  // Test 5: Reject invalid patch (Tampered Unified Diff)
  console.log('[Test 5] Rejecting invalid patch (Tampered Unified Diff)...');
  const tamperedPatch = { ...validPatch, unified_diff: 'corrupted diff text' };
  const tamperedRes = await fetch(`${BASE_URL}/review/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repositoryId: REPO_ID,
      patch: tamperedPatch
    })
  });
  const tamperedData = await tamperedRes.json();
  assert.strictEqual(tamperedData.validation.valid, false);
  console.log(`✓ Tampered diff correctly rejected: ${tamperedData.validation.errors[0]}`);

  // Test 6: Reject apply without approval
  console.log('[Test 6] Rejecting patch application without approval...');
  const noApprovalRes = await fetch(`${BASE_URL}/review/apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repositoryId: REPO_ID,
      patch: validPatch,
      approved: false
    })
  });
  assert.strictEqual(noApprovalRes.status, 403);
  assert.strictEqual(fs.readFileSync(appPyPath, 'utf-8'), originalCode);
  console.log('✓ Patch application without approval blocked with HTTP 403.');

  // Test 7: Apply valid patch with explicit approval
  console.log('[Test 7] Applying valid patch with approval: true...');
  const applyRes = await fetch(`${BASE_URL}/review/apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repositoryId: REPO_ID,
      patch: validPatch,
      approved: true
    })
  });
  assert.strictEqual(applyRes.status, 200);
  const applyData = await applyRes.json();
  assert.strictEqual(applyData.status, 'success');
  assert.strictEqual(applyData.result.success, true);
  assert.strictEqual(applyData.result.applied, true);

  const backupPath = applyData.result.backup_path;
  const fixedHash = applyData.result.fixed_hash;
  assert(fs.existsSync(backupPath), 'Backup file must exist on disk');
  console.log(`✓ Patch applied! Backup verified at: ${backupPath}`);

  // Test 8: Verify file content changed on disk
  console.log('[Test 8] Verifying file content on disk...');
  const updatedCodeOnDisk = fs.readFileSync(appPyPath, 'utf-8');
  assert.strictEqual(updatedCodeOnDisk, fixedCode);
  console.log('✓ File content matches fixed code perfectly.');

  // Test 9: Rollback patch
  console.log('[Test 9] Testing POST /api/review/rollback...');
  const rollbackRes = await fetch(`${BASE_URL}/review/rollback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repositoryId: REPO_ID,
      filePath: 'app.py',
      backupPath: backupPath,
      expectedCurrentHash: fixedHash
    })
  });
  assert.strictEqual(rollbackRes.status, 200);
  const rollbackData = await rollbackRes.json();
  assert.strictEqual(rollbackData.status, 'success');
  assert.strictEqual(rollbackData.result.success, true);
  console.log(`✓ Rollback completed: ${rollbackData.result.message}`);

  // Test 10: Verify file restored on disk
  console.log('[Test 10] Verifying restored file content on disk...');
  const restoredCodeOnDisk = fs.readFileSync(appPyPath, 'utf-8');
  assert.strictEqual(restoredCodeOnDisk, originalCode);
  console.log('✓ File content restored to exact original source code.');

  // Test 11: Full LLM Code Review
  console.log('[Test 11] Testing POST /api/review with live AI engine...');
  const gitDiff = `diff --git a/app.py b/app.py
--- a/app.py
+++ b/app.py
@@ -1,3 +1,3 @@
 def get_user(user_id):
-    query = "SELECT * FROM users WHERE id = '" + user_id + "'"
+    query = "SELECT * FROM users WHERE id = %s"
-    return database.execute(query)
+    return database.execute(query, (user_id,))
`;

  const reviewRes = await fetch(`${BASE_URL}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repositoryId: REPO_ID,
      diff: gitDiff,
      repositoryContext: 'User authentication & profile retrieval service'
    })
  });
  assert.strictEqual(reviewRes.status, 200);
  const reviewResult = await reviewRes.json();
  assert.strictEqual(reviewResult.status, 'success');
  assert(reviewResult.review);
  assert(reviewResult.review.findings);
  console.log(`✓ AI Code Review completed: risk=${reviewResult.review.overall_risk}, totalFindings=${reviewResult.review.total_findings}`);

  // Test 12: Full LLM Patch Generation
  console.log('[Test 12] Testing POST /api/review/patch with live AI engine...');
  const findingToPatch = reviewResult.review.findings[0] || {
    title: 'SQL Injection Vulnerability',
    category: 'security',
    severity: 'critical',
    file_path: 'app.py',
    line_number: 2,
    description: 'Direct string concatenation in SQL query.',
    recommendation: 'Use parameterized queries.'
  };

  const patchRes = await fetch(`${BASE_URL}/review/patch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repositoryId: REPO_ID,
      finding: findingToPatch
    })
  });
  assert.strictEqual(patchRes.status, 200);
  const patchResult = await patchRes.json();
  assert.strictEqual(patchResult.status, 'success');
  assert(patchResult.patch.fixed_code);
  assert(patchResult.patch.unified_diff);
  console.log(`✓ AI Patch Generation completed: target=${patchResult.patch.file_path}, diffLength=${patchResult.patch.unified_diff.length}`);

  console.log('\n========================================');
  console.log('ALL 12 TESTS PASSED SUCCESSFULLY! 100%');
  console.log('========================================\n');
}

runTests().catch(err => {
  console.error('\n❌ Test failed with error:', err);
  process.exit(1);
});
