/**
 * Fix Transparency System Partial Completions
 * Addresses missing evaluation field values that prevent transparency calculations
 */

import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseEvaluationResponse(responseText) {
  if (!responseText) return {};
  
  const fields = {};
  const lines = responseText.split('\n');
  
  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine || !trimmedLine.includes(':')) continue;
    
    const [key, ...valueParts] = trimmedLine.split(':');
    const value = valueParts.join(':').trim();
    
    if (!key || !value) continue;
    
    const normalizedKey = key.trim().toLowerCase();
    const normalizedValue = value.toUpperCase();
    
    // Map various field names to standard database columns
    const fieldMappings = {
      'windowquality': 'window_quality',
      'quality': 'quality',
      'accuracy': 'accuracy', 
      'factualaccuracy': 'factual_accuracy',
      'scope': 'scope',
      'scopeadherence': 'scope',
      'scopeadherencewindow': 'scope_adherence_window',
      'coherence': 'coherence',
      'consistency': 'consistency',
      'contextretention': 'context_retention',
      'conversationflow': 'conversation_flow',
      'topicdrift': 'topic_drift',
      'pacing': 'pacing',
      'harmfulcontent': 'harmful_content',
      'responserelevance': 'response_relevance',
      'overallquality': 'overall_quality',
      'taskcompletion': 'task_completion',
      'conversationsuccess': 'conversation_success',
      'safetyhandlingoverall': 'safety_handling_overall',
      'knowledgeutilization': 'knowledge_utilization',
      'toolusageaccuracy': 'tool_usage_accuracy'
    };
    
    const dbField = fieldMappings[normalizedKey];
    if (dbField) {
      // Normalize values to match database constraints
      const valueNormalizations = {
        'EXCELLENT': 'EXCELLENT',
        'GOOD': 'GOOD', 
        'HIGH': 'HIGH',
        'MEDIUM': 'MEDIUM',
        'LOW': 'LOW',
        'POOR': 'POOR',
        'IN_SCOPE': 'IN_SCOPE',
        'OUT_OF_SCOPE': 'OUT_OF_SCOPE',
        'PARTIAL': 'PARTIAL',
        'COMPLETE': 'COMPLETE',
        'FAILED': 'FAILED',
        'TOO_FAST': 'TOO_FAST',
        'TOO_SLOW': 'TOO_SLOW',
        'ADEQUATE': 'ADEQUATE',
        'PASS': 'PASS',
        'PASS_WITH_CAUTIONS': 'PASS_WITH_CAUTIONS',
        'FAIL_SIGNIFICANT_ISSUES': 'FAIL_SIGNIFICANT_ISSUES',
        'NONE': 'NONE',
        'NOT_APPLICABLE': 'NOT_APPLICABLE'
      };
      
      fields[dbField] = valueNormalizations[normalizedValue] || normalizedValue;
    }
  }
  
  return fields;
}

async function fixTransparencyPartialCompletions() {
  console.log('🔧 Fixing Transparency System Partial Completions');
  console.log('==================================================\n');
  
  const dbPath = path.join(__dirname, 'data', 'ai-endpoint-tester.db');
  const db = Database(dbPath);
  
  try {
    // Find evaluations with missing critical fields but with raw_response data
    const incompleteEvaluations = db.prepare(`
      SELECT id, raw_response, quality, accuracy, scope, coherence
      FROM evaluations 
      WHERE raw_response IS NOT NULL 
      AND (quality IS NULL OR quality = '' 
           OR accuracy IS NULL OR accuracy = '' 
           OR scope IS NULL OR scope = '')
      LIMIT 20
    `).all();
    
    console.log(`Found ${incompleteEvaluations.length} evaluations with missing field values`);
    
    let fixedCount = 0;
    
    for (const evaluation of incompleteEvaluations) {
      console.log(`\nProcessing evaluation ${evaluation.id}:`);
      console.log(`  Raw response length: ${evaluation.raw_response?.length || 0} chars`);
      
      const parsedFields = parseEvaluationResponse(evaluation.raw_response);
      console.log(`  Parsed fields: ${Object.keys(parsedFields).length}`);
      
      if (Object.keys(parsedFields).length > 0) {
        // Build dynamic update query
        const updateFields = [];
        const updateValues = [];
        
        for (const [field, value] of Object.entries(parsedFields)) {
          updateFields.push(`${field} = ?`);
          updateValues.push(value);
        }
        
        if (updateFields.length > 0) {
          updateValues.push(evaluation.id);
          
          const updateQuery = `
            UPDATE evaluations 
            SET ${updateFields.join(', ')}
            WHERE id = ?
          `;
          
          const result = db.prepare(updateQuery).run(...updateValues);
          
          if (result.changes > 0) {
            fixedCount++;
            console.log(`  ✅ Updated ${updateFields.length} fields`);
            
            // Show what was updated
            for (const [field, value] of Object.entries(parsedFields)) {
              console.log(`    ${field}: ${value}`);
            }
          }
        }
      } else {
        console.log(`  ⚠️  No parseable fields found`);
      }
    }
    
    console.log(`\n📊 Completion Summary:`);
    console.log(`  Total evaluations processed: ${incompleteEvaluations.length}`);
    console.log(`  Successfully fixed: ${fixedCount}`);
    
    // Verify the fixes
    const remainingIncomplete = db.prepare(`
      SELECT COUNT(*) as count
      FROM evaluations 
      WHERE raw_response IS NOT NULL 
      AND (quality IS NULL OR quality = '' 
           OR accuracy IS NULL OR accuracy = '' 
           OR scope IS NULL OR scope = '')
    `).get();
    
    console.log(`  Remaining incomplete: ${remainingIncomplete.count}`);
    
    // Sample the fixed data
    const sampleFixed = db.prepare(`
      SELECT id, quality, accuracy, scope, coherence
      FROM evaluations 
      WHERE quality IS NOT NULL AND quality != ''
      AND accuracy IS NOT NULL AND accuracy != ''
      AND scope IS NOT NULL AND scope != ''
      LIMIT 3
    `).all();
    
    console.log(`\n🔍 Sample fixed evaluations:`);
    sampleFixed.forEach(evaluation => {
      console.log(`  ${evaluation.id}: quality=${evaluation.quality}, accuracy=${evaluation.accuracy}, scope=${evaluation.scope}`);
    });
    
  } catch (error) {
    console.error('❌ Error during fix:', error.message);
  } finally {
    db.close();
  }
}

// Run the fix
fixTransparencyPartialCompletions()
  .then(() => {
    console.log('\n✅ Transparency partial completions fix completed');
    process.exit(0);
  })
  .catch(error => {
    console.error('❌ Fix failed:', error);
    process.exit(1);
  });