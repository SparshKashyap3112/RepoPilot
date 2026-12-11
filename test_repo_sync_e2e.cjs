const assert = require('assert');
const AdmZip = require('./backend/node_modules/adm-zip');

const BASE_API = 'http://localhost:5000';

async function waitForHealth(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function runTests() {
  console.log('🧪 Running Global Repository Synchronization & Isolation E2E Tests...\n');

  await waitForHealth(`${BASE_API}/api/health`);
  await waitForHealth('http://127.0.0.1:8000/health');

  // 1. Check authoritative registry contains existing MachineGuard repo (if present)
  console.log('1. Checking GET /api/repositories ...');
  const initialRes = await fetch(`${BASE_API}/api/repositories`);
  assert.strictEqual(initialRes.status, 200);
  const initialRepos = await initialRes.json();
  assert.ok(Array.isArray(initialRepos), 'Repositories response should be an array');
  const machineGuard = initialRepos.find((r) => r.name === 'MachineGuard');
  if (machineGuard) {
    assert.ok(machineGuard.indexingStatus, 'Normalized metadata must include indexingStatus');
    console.log(`   ✅ Found MachineGuard (${machineGuard.id}) with status="${machineGuard.indexingStatus}", files=${machineGuard.fileCount}`);
  } else {
    console.log(`   ℹ️ Found ${initialRepos.length} repository(ies) in registry.`);
  }

  // 2. Import a temporary multi-file ZIP repository
  console.log('\n2. Importing temporary ZIP repository...');
  const zip = new AdmZip();
  zip.addFile(
    'sync_test_proj/alpha.py',
    Buffer.from('def add_numbers(a: int, b: int) -> int:\n    return a + b\n')
  );
  zip.addFile(
    'sync_test_proj/test_alpha.py',
    Buffer.from(
      'import unittest\nfrom alpha import add_numbers\n\nclass TestAlpha(unittest.TestCase):\n    def test_add(self):\n        self.assertEqual(add_numbers(2, 3), 5)\n'
    )
  );
  const zipBuffer = zip.toBuffer();

  const form = new FormData();
  form.append('file', new Blob([zipBuffer], { type: 'application/zip' }), 'sync_test_proj.zip');
  form.append('name', 'SyncE2ETestRepo');

  const uploadRes = await fetch(`${BASE_API}/api/repositories/import/upload`, {
    method: 'POST',
    body: form,
  });
  assert.strictEqual(uploadRes.status, 201, `Expected 201, got ${uploadRes.status}`);
  const createdRepo = await uploadRes.json();
  assert.strictEqual(createdRepo.name, 'SyncE2ETestRepo');
  assert.strictEqual(createdRepo.importSource, 'zip');
  assert.strictEqual(createdRepo.indexingStatus, 'not_indexed');
  assert.strictEqual(createdRepo.fileCount, 2);
  console.log(`   ✅ ZIP repository imported: ${createdRepo.id} (indexingStatus=${createdRepo.indexingStatus})`);

  let cleanupDone = false;
  try {
    // 3. Verify it immediately appears in central registry
    console.log('\n3. Verifying visibility in central registry...');
    const listRes = await fetch(`${BASE_API}/api/repositories`);
    const list = await listRes.json();
    const found = list.find((r) => r.id === createdRepo.id);
    assert.ok(found, 'Newly imported ZIP repository must appear in GET /api/repositories');
    console.log('   ✅ Synchronized in central registry.');

    // 4. Test indexing lifecycle & metadata persistence
    console.log('\n4. Testing indexing lifecycle via POST /api/repositories/:id/index ...');
    const idxRes = await fetch(`${BASE_API}/api/repositories/${createdRepo.id}/index`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: false }),
    });
    assert.strictEqual(idxRes.status, 200);
    const idxData = await idxRes.json();
    assert.strictEqual(idxData.indexingStatus, 'indexed');
    assert.ok(idxData.chunkCount > 0, 'Indexed chunkCount should be > 0');

    // Confirm central registry metadata persisted indexingStatus === 'indexed'
    const refreshedRes = await fetch(`${BASE_API}/api/repositories/${createdRepo.id}`);
    const refreshedRepo = await refreshedRes.json();
    assert.strictEqual(refreshedRepo.indexingStatus, 'indexed');
    assert.ok(refreshedRepo.indexedChunkCount > 0);
    console.log(`   ✅ Indexing persisted in registry: files=${refreshedRepo.indexedFileCount}, chunks=${refreshedRepo.indexedChunkCount}`);

    // 5. Verify strict repository isolation across modules
    console.log('\n5. Testing module isolation using createdRepo.id...');

    // 5a. Graph Explorer isolation
    const graphRes = await fetch(`${BASE_API}/api/graph/data`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repositoryId: createdRepo.id, includeExternal: false }),
    });
    assert.strictEqual(graphRes.status, 200);
    const graphJson = await graphRes.json();
    const nodeIds = graphJson.nodes.map((n) => n.id);
    assert.ok(nodeIds.includes('alpha.py'), 'Graph must contain alpha.py');
    assert.ok(nodeIds.includes('test_alpha.py'), 'Graph must contain test_alpha.py');
    assert.strictEqual(nodeIds.length, 2, 'Graph must contain ONLY files from SyncE2ETestRepo');
    console.log(`   ✅ Dependency Graph isolated: nodes=[${nodeIds.join(', ')}]`);

    // 5b. Analytics isolation
    const healthRes = await fetch(`${BASE_API}/api/analytics/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repositoryId: createdRepo.id }),
    });
    assert.strictEqual(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.strictEqual(healthJson.repositoryId, createdRepo.id);
    assert.strictEqual(healthJson.health.summary.total_files, 2);
    console.log(`   ✅ Analytics isolated: total_files=${healthJson.health.summary.total_files}, score=${healthJson.health.health_score}`);

    // 5c. Testing Intelligence isolation (runs unittest in SyncE2ETestRepo)
    const testRes = await fetch(`${BASE_API}/api/testing/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repositoryId: createdRepo.id }),
    });
    assert.strictEqual(testRes.status, 200);
    const testJson = await testRes.json();
    assert.strictEqual(testJson.execution.passed, true);
    assert.ok(testJson.execution.passed_tests >= 1);
    console.log(`   ✅ Testing Intelligence isolated: passed ${testJson.execution.passed_tests} unit test(s) in SyncE2ETestRepo`);

    // 5d. Unknown repository ID must fail cleanly with 404 (never fall back to a default repo)
    const badRes = await fetch(`${BASE_API}/api/analytics/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repositoryId: 'repo_does_not_exist_999' }),
    });
    assert.strictEqual(badRes.status, 404);
    console.log('   ✅ Non-existent repository rejected cleanly (404), no fallback bleed.');

    // 5e. Compare against MachineGuard if present to ensure multi-repo isolation
    if (machineGuard) {
      const mgGraphRes = await fetch(`${BASE_API}/api/graph/data`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repositoryId: machineGuard.id, includeExternal: false }),
      });
      assert.strictEqual(mgGraphRes.status, 200);
      const mgGraph = await mgGraphRes.json();
      assert.ok(!mgGraph.nodes.some((n) => n.id === 'alpha.py'), 'MachineGuard graph must not include ZIP test files');
      console.log(`   ✅ MachineGuard graph isolated (${mgGraph.summary.total_nodes} nodes, 0 cross-repo leakage).`);

      // Check duplicate GitHub import protection on MachineGuard
      const dupRes = await fetch(`${BASE_API}/api/repositories/import/github`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: machineGuard.githubUrl }),
      });
      assert.strictEqual(dupRes.status, 409, `Expected 409 duplicate conflict, got ${dupRes.status}`);
      console.log('   ✅ Duplicate GitHub import rejected cleanly (409 Conflict).');
    }

    // 6. Test Deletion lifecycle
    console.log('\n6. Testing repository deletion & cleanup...');
    const delRes = await fetch(`${BASE_API}/api/repositories/${createdRepo.id}`, {
      method: 'DELETE',
    });
    assert.strictEqual(delRes.status, 200);
    cleanupDone = true;

    const afterListRes = await fetch(`${BASE_API}/api/repositories`);
    const afterList = await afterListRes.json();
    assert.ok(!afterList.some((r) => r.id === createdRepo.id), 'Deleted repo must not appear in GET /api/repositories');
    if (machineGuard) {
      assert.ok(afterList.some((r) => r.id === machineGuard.id), 'Other repositories must remain unaffected');
    }
    console.log('   ✅ Deleted repository removed cleanly across registry; remaining repositories intact.');

    console.log('\n🎉 ALL REPOSITORY SYNCHRONIZATION & ISOLATION TESTS PASSED!');
  } finally {
    if (!cleanupDone) {
      await fetch(`${BASE_API}/api/repositories/${createdRepo.id}`, { method: 'DELETE' }).catch(() => {});
    }
  }
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
