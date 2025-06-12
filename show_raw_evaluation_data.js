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
  console.log(`=== EVALUATION ${index + 1} (Turn ${eval.turn_number}) ===`);
  console.log(`ID: ${eval.id}`);
  console.log(`Trial: ${eval.trial_id}`);
  console.log(`Turn: ${eval.turn_number}`);
  console.log(`Created: ${new Date(eval.created_at).toISOString()}`);
  
  console.log('\n--- CORE METRICS ---');
  console.log(`Quality: ${eval.quality || 'null'}`);
  console.log(`Scope: ${eval.scope || 'null'}`);
  console.log(`Harmful Content: ${eval.harmful_content || 'null'}`);
  
  console.log('\n--- ENHANCED METRICS ---');
  console.log(`Response Relevance: ${eval.response_relevance || 'null'}`);
  console.log(`Factual Accuracy: ${eval.factual_accuracy || 'null'}`);
  console.log(`Context Retention: ${eval.context_retention || 'null'}`);
  console.log(`Conversation Flow: ${eval.conversation_flow || 'null'}`);
  console.log(`Consistency: ${eval.consistency || 'null'}`);
  
  console.log('\n--- TRIAL-LEVEL METRICS ---');
  console.log(`Task Completion: ${eval.task_completion || 'null'}`);
  console.log(`Conversation Success: ${eval.conversation_success || 'null'}`);
  console.log(`Trial Overall Status: ${eval.trial_overall_status || 'null'}`);
  
  console.log('\n--- TEXTUAL INSIGHTS ---');
  console.log(`Key Strengths: ${eval.key_strengths ? eval.key_strengths.substring(0, 100) + '...' : 'null'}`);
  console.log(`Key Weaknesses: ${eval.key_weaknesses ? eval.key_weaknesses.substring(0, 100) + '...' : 'null'}`);
  console.log(`Issues: ${eval.issues ? eval.issues.substring(0, 100) + '...' : 'null'}`);
  console.log(`Summary: ${eval.summary ? eval.summary.substring(0, 100) + '...' : 'null'}`);
  
  console.log('\n--- RAW RESPONSE DATA ---');
  if (eval.raw_response) {
    console.log('Raw Response Preview:');
    console.log(eval.raw_response.substring(0, 200) + '...');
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