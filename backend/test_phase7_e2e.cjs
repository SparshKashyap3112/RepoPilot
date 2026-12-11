// E2E test for Phase 7: Advanced Engineering & Analytics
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
    req.setTimeout(30000, () => {
      req.destroy();
      reject(new Error('Request timed out after 30s'));
    });
    if (postData) {
      req.write(JSON.stringify(postData));
    }
    req.end();
  });
}

async function runPhase7Tests() {
  console.log('=== Starting Phase 7 E2E Integration Tests ===');

  const repoId = 'repo_phase4_test';

  // 1. Test POST /api/analytics/health
  console.log('\n[1/6] Testing POST /api/analytics/health...');
  const res1 = await makeRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/analytics/health',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { repositoryId: repoId });

  console.log(`Status: ${res1.status}`);
  if (res1.status !== 200 || !res1.body || res1.body.status !== 'success') {
    console.error('Failed health analytics:', res1);
    process.exit(1);
  }
  const health = res1.body.health;
  console.log(`Health Score: ${health.health_score}/100 (Grade: ${health.grade})`);
  console.log(`Category Scores:`, health.category_scores);
  console.log('✓ Stage 1 Passed: Repository Health Analyzer works.');

  // 2. Test POST /api/analytics/tech-debt
  console.log('\n[2/6] Testing POST /api/analytics/tech-debt...');
  const res2 = await makeRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/analytics/tech-debt',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { repositoryId: repoId });

  console.log(`Status: ${res2.status}`);
  if (res2.status !== 200 || !res2.body || res2.body.status !== 'success') {
    console.error('Failed tech debt analytics:', res2);
    process.exit(1);
  }
  const debt = res2.body.tech_debt;
  console.log(`Maintainability Index: ${debt.maintainability_index}/100`);
  console.log(`Estimated Remediation: ${debt.estimated_effort_hours} hours`);
  console.log('✓ Stage 2 Passed: Technical Debt Analyzer works.');

  // 3. Test POST /api/analytics/dependencies
  console.log('\n[3/6] Testing POST /api/analytics/dependencies...');
  const res3 = await makeRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/analytics/dependencies',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { repositoryId: repoId });

  console.log(`Status: ${res3.status}`);
  if (res3.status !== 200 || !res3.body || res3.body.status !== 'success') {
    console.error('Failed dependency analytics:', res3);
    process.exit(1);
  }
  const deps = res3.body.dependencies;
  console.log(`Total Dependencies: ${deps.total_dependencies}`);
  console.log(`Hygiene Score: ${deps.hygiene_score}/100`);
  console.log('✓ Stage 3 Passed: Dependency Intelligence works.');

  // 4. Test POST /api/analytics/architecture
  console.log('\n[4/6] Testing POST /api/analytics/architecture...');
  const res4 = await makeRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/analytics/architecture',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { repositoryId: repoId });

  console.log(`Status: ${res4.status}`);
  if (res4.status !== 200 || !res4.body || res4.body.status !== 'success') {
    console.error('Failed architecture analytics:', res4);
    process.exit(1);
  }
  const arch = res4.body.architecture;
  console.log(`Architectural Pattern: ${arch.architectural_pattern}`);
  console.log(`Layers detected: ${arch.layers?.length || 0}`);
  if (!arch.mermaid_diagram || !arch.mermaid_diagram.includes('flowchart')) {
    console.error('Invalid or missing mermaid diagram:', arch);
    process.exit(1);
  }
  console.log('✓ Stage 4 Passed: Architecture Analyzer & Mermaid generator works.');

  // 5. Test POST /api/analytics/recommendations
  console.log('\n[5/6] Testing POST /api/analytics/recommendations...');
  const res5 = await makeRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/analytics/recommendations',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { repositoryId: repoId });

  console.log(`Status: ${res5.status}`);
  if (res5.status !== 200 || !res5.body || res5.body.status !== 'success') {
    console.error('Failed recommendations analytics:', res5);
    process.exit(1);
  }
  const recs = res5.body.recommendations;
  console.log(`Recommendations count: ${recs.length}`);
  console.log(`First recommendation: [${recs[0]?.priority}] ${recs[0]?.title}`);
  console.log('✓ Stage 5 Passed: Engineering Recommendation Agent works.');

  // 6. Test POST /api/analytics/full (Composite Suite)
  console.log('\n[6/6] Testing POST /api/analytics/full...');
  const res6 = await makeRequest({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/analytics/full',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { repositoryId: repoId });

  console.log(`Status: ${res6.status}`);
  if (res6.status !== 200 || !res6.body || res6.body.status !== 'success') {
    console.error('Failed full analytics audit:', res6);
    process.exit(1);
  }
  const full = res6.body;
  if (!full.health || !full.tech_debt || !full.dependencies || !full.architecture || !full.recommendations) {
    console.error('Full report missing components:', Object.keys(full));
    process.exit(1);
  }
  console.log('✓ Stage 6 Passed: Full Analytics Suite composite endpoint works.');

  console.log('\n===============================================');
  console.log('ALL PHASE 7 BACKEND E2E TESTS PASSED (6/6)');
  console.log('===============================================\n');
}

runPhase7Tests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});

