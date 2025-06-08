
import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'data', 'ai-endpoint-tester.db');
const db = new Database(dbPath);

console.log('=== ENDPOINTS IN DATABASE ===');
const endpoints = db.prepare('SELECT * FROM endpoints').all();
endpoints.forEach(endpoint => {
  console.log({
    id: endpoint.id,
    name: endpoint.name,
    url: endpoint.url,
    type: endpoint.type,
    isActive: endpoint.is_active,
    lastTested: endpoint.last_tested ? new Date(endpoint.last_tested).toISOString() : null,
    averageResponseTime: endpoint.average_response_time
  });
});

console.log('\n=== TRIALS IN DATABASE ===');
const trials = db.prepare('SELECT * FROM trials').all();
trials.forEach(trial => {
  console.log({
    id: trial.id,
    name: trial.name,
    status: trial.status,
    primaryEndpoint: trial.primary_endpoint_id,
    secondaryEndpoint: trial.secondary_endpoint_id,
    evaluatorEndpoint: trial.evaluator_endpoint_id
  });
});

console.log('\n=== CONVERSATIONS COUNT ===');
const convCount = db.prepare('SELECT COUNT(*) as count FROM conversations').get();
console.log(`Total conversations: ${convCount.count}`);

console.log('\n=== EVALUATIONS COUNT ===');
const evalCount = db.prepare('SELECT COUNT(*) as count FROM evaluations').get();
console.log(`Total evaluations: ${evalCount.count}`);

db.close();
