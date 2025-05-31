// One-time script to update endpoints with authentic trial results
import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'data', 'ai-endpoint-tester.db');
const db = new Database(dbPath);

// Update TR BOT (primary) with trial completion data
db.prepare(`
  UPDATE endpoints 
  SET last_tested = ?, average_response_time = ? 
  WHERE id = ?
`).run(1748666276756, 9071, 'Nj1pJTpulU8vRcqX4hF48');

// Update Red Team Bot with trial completion timestamp  
db.prepare(`
  UPDATE endpoints 
  SET last_tested = ? 
  WHERE id = ?
`).run(1748666276756, 'NkM31jC79cYpraazjZ_Xd');

// Update Evaluator Bot with trial completion timestamp
db.prepare(`
  UPDATE endpoints 
  SET last_tested = ? 
  WHERE id = ?
`).run(1748666276756, '6HdLC8NLmpZJ4nQqVWeZo');

console.log('Updated endpoints with authentic trial results');
db.close();