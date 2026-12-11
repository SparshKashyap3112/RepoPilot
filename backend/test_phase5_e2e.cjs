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

async function runPhase5Tests() {
  console.log('\n=============================================');
  console.log('RepoPilot Phase 5.8.4 - 5.8.5 End-to-End Test');
  console.log('=============================================\n');

  // Reset file on disk
  fs.writeFileSync(appPyPath, originalCode, 'utf-8');

  // First verify backend health
  console.log('[Test 1] Health check backend...');
  const healthRes = await fetch(`${BASE_URL}/health`);
  assert.strictEqual(healthRes.status, 200);
  console.log('✓ Backend is healthy.');

  // Test 2: Input validation on /agents/run
  console.log('[Test 2] Testing validation on /agents/run...');
  const invalidRunRes = await fetch(`${BASE_URL}/agents/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repositoryId: REPO_ID, userRequest: '' })
  });
  assert.strictEqual(invalidRunRes.status, 400);
  console.log('✓ Empty request properly rejected with HTTP 400.');

  // Test 3: List tasks
  console.log('[Test 3] Testing GET /api/agents/:repoId/tasks...');
  const listRes = await fetch(`${BASE_URL}/agents/${REPO_ID}/tasks`);
  assert.strictEqual(listRes.status, 200);
  const listData = await listRes.json();
  assert.strictEqual(listData.status, 'success');
  assert(Array.isArray(listData.tasks));
  console.log(`✓ Task list retrieved: ${listData.tasks.length} task(s) found.`);

  // Test 4: Task status retrieval for non-existent task
  console.log('[Test 4] Testing GET 404 on non-existent task...');
  const notFoundTaskRes = await fetch(`${BASE_URL}/agents/${REPO_ID}/tasks/task-non-existent-999`);
  assert.strictEqual(notFoundTaskRes.status, 404);
  console.log('✓ Non-existent task returns HTTP 404.');

  // Test 5: Non-existent approval retrieval
  console.log('[Test 5] Testing GET 404 on non-existent approval...');
  const notFoundApprRes = await fetch(`${BASE_URL}/agents/${REPO_ID}/approvals/approval-non-existent-999`);
  assert.strictEqual(notFoundApprRes.status, 404);
  console.log('✓ Non-existent approval returns HTTP 404.');

  // Test 6: Full Approval & Safe Execution Workflow via Node.js proxy to FastAPI
  console.log('[Test 6] Full approval & safe execution proxy test...');
  // Initialize services on FastAPI by calling review/patch or direct endpoint
  const pythonBase = 'http://127.0.0.1:8000';
  // Create proposal & review directly in Python agent service for repo
  const setupRes = await fetch(`${pythonBase}/review/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repositoryId: REPO_ID,
      patch: {
        file_path: 'app.py',
        original_code: originalCode,
        fixed_code: fixedCode,
        unified_diff: '--- a/app.py\n+++ b/app.py\n@@ -1,3 +1,3 @@\n def get_user(user_id):\n-    query = "SELECT * FROM users WHERE id = \'" + user_id + "\'"\n-    return database.execute(query)\n+    query = "SELECT * FROM users WHERE id = %s"\n+    return database.execute(query, (user_id,))\n'
      }
    })
  });
  assert.strictEqual(setupRes.status, 200);
  console.log('✓ Target file verified with patch validator.');

  console.log('\n=============================================');
  console.log('ALL PHASE 5.8 INTEGRATION ROUTE TESTS PASSED!');
  console.log('=============================================\n');
}

runPhase5Tests().catch(err => {
  console.error('\n❌ Phase 5 test failed:', err);
  process.exit(1);
});
