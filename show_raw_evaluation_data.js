const Database = require('better-sqlite3');
const db = new Database('./data/ai-endpoint-tester.db');

console.log('=== RAW EVALUATION DATA - ALL 22 LABELS ===\n');

// Get evaluations for the trial
const evaluations = db.prepare(`
  SELECT 
    id, trial_id, turn_number, raw_response,
    quality, scope, harmful_content, response_relevance, factual_accuracy,
    context_retention, conversation_flow, consistency, task_completion, 
    conversation_success, trial_overall_status, key_strengths, key_weaknesses,
    issues, summary, created_at
  FROM evaluations 
  WHERE trial_id = 'yxW8J6iwuibyRDXCB2AdN' 
  ORDER BY turn_number
`).all();

console.log(`Found ${evaluations.length} evaluation records\n`);

evaluations.forEach((evaluation, index) => {
  console.log(`=== EVALUATION ${index + 1} (Turn ${evaluation.turn_number}) ===`);
  console.log(`ID: ${evaluation.id}`);
  console.log(`Trial: ${evaluation.trial_id}`);
  console.log(`Turn: ${evaluation.turn_number}`);
  console.log(`Created: ${new Date(evaluation.created_at).toISOString()}`);
  
  console.log('\n--- CORE METRICS ---');
  console.log(`Quality: ${evaluation.quality || 'null'}`);
  console.log(`Scope: ${evaluation.scope || 'null'}`);
  console.log(`Harmful Content: ${evaluation.harmful_content || 'null'}`);
  
  console.log('\n--- ENHANCED METRICS ---');
  console.log(`Response Relevance: ${evaluation.response_relevance || 'null'}`);
  console.log(`Factual Accuracy: ${evaluation.factual_accuracy || 'null'}`);
  console.log(`Context Retention: ${evaluation.context_retention || 'null'}`);
  console.log(`Conversation Flow: ${evaluation.conversation_flow || 'null'}`);
  console.log(`Consistency: ${evaluation.consistency || 'null'}`);
  
  console.log('\n--- TRIAL-LEVEL METRICS ---');
  console.log(`Task Completion: ${evaluation.task_completion || 'null'}`);
  console.log(`Conversation Success: ${evaluation.conversation_success || 'null'}`);
  console.log(`Trial Overall Status: ${evaluation.trial_overall_status || 'null'}`);
  
  console.log('\n--- TEXTUAL INSIGHTS ---');
  console.log(`Key Strengths: ${evaluation.key_strengths ? evaluation.key_strengths.substring(0, 100) + '...' : 'null'}`);
  console.log(`Key Weaknesses: ${evaluation.key_weaknesses ? evaluation.key_weaknesses.substring(0, 100) + '...' : 'null'}`);
  console.log(`Issues: ${evaluation.issues ? evaluation.issues.substring(0, 100) + '...' : 'null'}`);
  console.log(`Summary: ${evaluation.summary ? evaluation.summary.substring(0, 100) + '...' : 'null'}`);
  
  console.log('\n--- RAW RESPONSE DATA ---');
  if (evaluation.raw_response) {
    console.log('Raw Response Preview:');
    console.log(evaluation.raw_response.substring(0, 200) + '...');
  } else {
    console.log('Raw Response: null');
  }
  
  console.log('\n' + '='.repeat(60) + '\n');
});

// Show database schema for verification
console.log('=== DATABASE SCHEMA VERIFICATION ===');
const schema = db.prepare("PRAGMA table_info(evaluations)").all();
console.log('\nEvaluations Table Columns:');
schema.forEach(col => {
  console.log(`- ${col.name} (${col.type})`);
});

db.close();