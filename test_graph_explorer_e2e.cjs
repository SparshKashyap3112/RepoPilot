const assert = require('assert');

async function runE2E() {
  console.log('🚀 Running Codebase Dependency Graph Explorer E2E Verification...\n');

  const BASE_URL = 'http://localhost:5000/api/graph';
  const REPO_ID = 'repo_codebase_showcase';

  // 1. Test /api/graph/data
  console.log('1. Testing POST /api/graph/data ...');
  const dataRes = await fetch(`${BASE_URL}/data`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repositoryId: REPO_ID, includeExternal: true }),
  });
  assert.strictEqual(dataRes.status, 200, `Expected 200, got ${dataRes.status}`);
  const data = await dataRes.json();
  assert.strictEqual(data.status, 'success');
  assert.ok(data.summary.total_nodes > 10, 'Should have more than 10 nodes');
  assert.ok(data.summary.total_edges > 10, 'Should have more than 10 edges');
  assert.ok(data.summary.communities_count >= 5, 'Should have multiple communities');
  assert.ok(data.summary.circular_dependencies_count >= 1, 'Should detect circular loop');
  assert.ok(data.summary.isolated_files_count >= 1, 'Should detect isolated files');
  console.log(`   ✅ Graph Data Verified: ${data.summary.total_nodes} nodes, ${data.summary.total_edges} edges, ${data.summary.communities_count} communities, ${data.summary.circular_dependencies_count} cycles.`);

  // 2. Test /api/graph/trace
  console.log('\n2. Testing POST /api/graph/trace ...');
  const traceRes = await fetch(`${BASE_URL}/trace`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repositoryId: REPO_ID,
      sourceId: 'frontend/App.tsx',
      targetId: 'frontend/components/Button.tsx',
    }),
  });
  assert.strictEqual(traceRes.status, 200, `Expected 200, got ${traceRes.status}`);
  const trace = await traceRes.json();
  assert.strictEqual(trace.status, 'success');
  assert.strictEqual(trace.trace.found, true);
  assert.strictEqual(trace.trace.hops, 3);
  console.log(`   ✅ Dependency Trace Verified: Found path with ${trace.trace.hops} hops: ${trace.trace.path_nodes.join(' ➔ ')}`);

  // 3. Test /api/graph/impact
  console.log('\n3. Testing POST /api/graph/impact ...');
  const impactRes = await fetch(`${BASE_URL}/impact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repositoryId: REPO_ID,
      targetFileId: 'frontend/components/Button.tsx',
    }),
  });
  assert.strictEqual(impactRes.status, 200, `Expected 200, got ${impactRes.status}`);
  const impact = await impactRes.json();
  assert.strictEqual(impact.status, 'success');
  assert.ok(impact.impact.total_affected_count >= 3, 'Should affect at least 3 files');
  assert.ok(impact.impact.blast_radius_percent > 10, 'Blast radius percent should be > 10%');
  console.log(`   ✅ Impact Blast Radius Verified: ${impact.impact.blast_radius_percent}% of repo affected (${impact.impact.total_affected_count} cascading files).`);

  console.log('\n🎉 ALL DEPENDENCY GRAPH EXPLORER TESTS PASSED CLEANLY!\n');
}

runE2E().catch((err) => {
  console.error('❌ E2E Verification failed:', err);
  process.exit(1);
});

