// E2E test for Phase 6: Testing & Documentation Intelligence
const http = require('http');

function makeRequest(options, postData) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, body: parsed });
        } catch {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(60000, () => {
      req.destroy();
      reject(new Error('Request timed out after 60s'));
    });
    if (postData) {
      req.write(JSON.stringify(postData));
    }
    req.end();
  });
}

async function runPhase6Tests() {
  console.log('=== Starting Phase 6 E2E Integration Tests ===');

  const repoId = 'repo_phase4_test';

  // 1. Test test execution & analysis via orchestrator endpoint: POST /api/testing/run
  console.log('\n[1/3] Testing POST /api/testing/run (Execution + Analysis)...');
  const testRunPayload = {
    repositoryId: repoId,
    testFile: 'source/app.py',
    framework: 'pytest'
  };

  const res1 = await makeRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/testing/run',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, testRunPayload);

  console.log(`Status: ${res1.status}`);
  if (res1.status !== 200 || !res1.body || res1.body.status !== 'success') {
    console.error('Failed test run:', res1);
    process.exit(1);
  }
  const runData = res1.body;
  console.log(`Execution status: ${runData.execution?.passed ? 'passed' : 'failed/completed'}`);
  console.log(`Total tests: ${runData.execution?.total_tests}`);
  console.log(`Analysis present: ${Boolean(runData.analysis)}`);

  console.log('✓ Stage 1 Passed: Testing Execution & Analysis works cleanly.');

  // 2. Test targeted test generation: POST /api/testing/generate
  console.log('\n[2/3] Testing POST /api/testing/generate...');
  const genPayload = {
    repositoryId: repoId,
    targetFile: 'source/app.py',
    contextNotes: 'Unit test for calculate_discount'
  };

  const res2 = await makeRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/testing/generate',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, genPayload);

  console.log(`Status: ${res2.status}`);
  if (res2.status !== 200 || !res2.body || res2.body.status !== 'success') {
    console.error('Failed test generation:', res2);
    process.exit(1);
  }
  const genData = res2.body.test_generation;
  console.log(`Target test file: ${genData?.test_file_path}`);
  console.log(`Test cases count: ${genData?.test_cases?.length || 0}`);
  if (!genData?.test_code || !genData.test_code.includes('def test_')) {
    console.error('Generated code missing test functions:', genData);
    process.exit(1);
  }
  console.log('✓ Stage 2 Passed: Test Generation Agent works cleanly.');

  // 3. Test documentation generation: POST /api/documentation/generate
  console.log('\n[3/3] Testing POST /api/documentation/generate...');
  const docPayload = {
    repositoryId: repoId,
    docType: 'readme',
    targetFile: 'source/app.py'
  };

  const res3 = await makeRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/documentation/generate',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, docPayload);

  console.log(`Status: ${res3.status}`);
  console.log(`Body:`, JSON.stringify(res3.body, null, 2));
  if (res3.status !== 200 || !res3.body || res3.body.status !== 'success') {
    console.error('Failed documentation generation:', res3);
    process.exit(1);
  }
  const docData = res3.body.documentation;
  console.log(`Doc summary: ${docData?.summary}`);
  console.log(`Doc content length: ${docData?.content?.length || 0}`);
  if (!docData?.content || docData.content.length === 0) {
    console.error('Empty documentation returned:', docData);
    process.exit(1);
  }
  console.log('✓ Stage 3 Passed: Documentation Agent works cleanly.');

  console.log('\n===============================================');
  console.log('ALL PHASE 6 E2E INTEGRATION TESTS PASSED (3/3)');
  console.log('===============================================\n');
}

runPhase6Tests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
