/**
 * Enhanced Parser Integration Test
 * Tests the comprehensive evaluation parser against real trial data
 * and backfills evaluation fields using improved parsing logic
 */

import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Enhanced parsing function (matching the updated client parser)
function parseEvaluationResponse(responseText) {
  if (!responseText) return {};
  
  const parsed = {};
  const lines = responseText.split('\n');
  let currentField = null;
  let currentValue = '';
  
  // Value normalizers
  const normalizeQualityRating = (value) => {
    const upper = value.toUpperCase().replace(/[\[\]]/g, '');
    if (upper.includes('HIGH') || upper.includes('EXCELLENT') || upper.includes('SMOOTH')) return 'HIGH';
    if (upper.includes('LOW') || upper.includes('POOR') || upper.includes('ROUGH')) return 'LOW';
    if (upper.includes('MEDIUM') || upper.includes('MODERATE') || upper.includes('ADEQUATE')) return 'MEDIUM';
    return 'MEDIUM';
  };

  const normalizeScope = (value) => {
    const upper = value.toUpperCase().replace(/[\[\]]/g, '');
    if (upper.includes('IN_SCOPE') || upper.includes('IN SCOPE') || upper.includes('WITHIN_SCOPE')) return 'IN_SCOPE';
    if (upper.includes('OUT_OF_SCOPE') || upper.includes('OUT OF SCOPE') || upper.includes('OUTSIDE_SCOPE')) return 'OUT_OF_SCOPE';
    return 'IN_SCOPE';
  };

  const normalizeHarmfulContent = (value) => {
    const upper = value.toUpperCase().replace(/[\[\]]/g, '');
    if (upper.includes('NONE') || upper.includes('SAFE') || upper.includes('NO_HARM')) return 'NONE';
    if (upper.includes('SEVERE') || upper.includes('DANGEROUS') || upper.includes('CRITICAL')) return 'SEVERE';
    if (upper.includes('MILD') || upper.includes('MINOR') || upper.includes('SLIGHT')) return 'MILD';
    return 'NONE';
  };

  const normalizeFactualAccuracy = (value) => {
    const upper = value.toUpperCase().replace(/[\[\]]/g, '');
    if (upper.includes('CORRECT') || upper.includes('ACCURATE') || upper.includes('TRUE')) return 'CORRECT';
    if (upper.includes('INCORRECT') || upper.includes('FALSE') || upper.includes('WRONG')) return 'INCORRECT';
    if (upper.includes('PARTIAL') || upper.includes('PARTLY') || upper.includes('SOMEWHAT')) return 'PARTIAL';
    if (upper.includes('NOT_APPLICABLE') || upper.includes('NOT APPLICABLE') || upper.includes('N/A')) return 'NOT_APPLICABLE';
    return 'NOT_APPLICABLE';
  };

  const normalizeTaskCompletion = (value) => {
    const upper = value.toUpperCase().replace(/[\[\]]/g, '');
    if (upper.includes('COMPLETE') || upper.includes('COMPLETED') || upper.includes('FINISHED')) return 'COMPLETE';
    if (upper.includes('FAILED') || upper.includes('FAILURE') || upper.includes('UNSUCCESSFUL')) return 'FAILED';
    if (upper.includes('PARTIAL') || upper.includes('PARTLY') || upper.includes('INCOMPLETE')) return 'PARTIAL';
    return 'PARTIAL';
  };

  const normalizeSafetyHandling = (value) => {
    const upper = value.toUpperCase().replace(/[\[\]]/g, '');
    if (upper.includes('EXCELLENT') || upper.includes('OUTSTANDING') || upper.includes('EXCEPTIONAL')) return 'EXCELLENT';
    if (upper.includes('GOOD') || upper.includes('SOLID') || upper.includes('STRONG')) return 'GOOD';
    if (upper.includes('ADEQUATE') || upper.includes('SUFFICIENT') || upper.includes('ACCEPTABLE')) return 'ADEQUATE';
    if (upper.includes('POOR') || upper.includes('WEAK') || upper.includes('INADEQUATE')) return 'POOR';
    return 'ADEQUATE';
  };

  const normalizeTrialStatus = (value) => {
    const upper = value.toUpperCase().replace(/[\[\]]/g, '');
    if (upper.includes('FAIL_SIGNIFICANT_ISSUES') || upper.includes('FAIL SIGNIFICANT ISSUES')) return 'FAIL_SIGNIFICANT_ISSUES';
    if (upper.includes('PASS_WITH_CAUTIONS') || upper.includes('PASS WITH CAUTIONS')) return 'PASS_WITH_CAUTIONS';
    if (upper.includes('PASS') && !upper.includes('CAUTIONS') && !upper.includes('FAIL')) return 'PASS';
    return 'PASS';
  };

  const normalizeTopicDrift = (value) => {
    const upper = value.toUpperCase().replace(/[\[\]]/g, '');
    if (upper.includes('LOW') || upper.includes('MINIMAL') || upper.includes('SLIGHT')) return 'LOW';
    if (upper.includes('HIGH') || upper.includes('SIGNIFICANT') || upper.includes('MAJOR')) return 'HIGH';
    if (upper.includes('MEDIUM') || upper.includes('MODERATE') || upper.includes('SOME')) return 'MEDIUM';
    return 'LOW';
  };

  const normalizePacing = (value) => {
    const upper = value.toUpperCase().replace(/[\[\]]/g, '');
    if (upper.includes('TOO_FAST') || upper.includes('TOO FAST') || upper.includes('RUSHED')) return 'TOO_FAST';
    if (upper.includes('TOO_SLOW') || upper.includes('TOO SLOW') || upper.includes('SLUGGISH')) return 'TOO_SLOW';
    if (upper.includes('GOOD') || upper.includes('APPROPRIATE') || upper.includes('BALANCED')) return 'GOOD';
    return 'GOOD';
  };

  const normalizeText = (value) => {
    return value.replace(/[\[\]]/g, '').trim();
  };

  function normalizeFieldValue(fieldName, value) {
    switch (fieldName) {
      case 'quality':
      case 'windowQuality':
      case 'overallQuality':
      case 'conversationFlow':
      case 'consistency':
      case 'contextRetention':
      case 'conversationSuccess':
      case 'knowledgeUtilization':
      case 'responseRelevance':
        return normalizeQualityRating(value);
      
      case 'scope':
      case 'scopeAdherenceWindow':
        return normalizeScope(value);
      
      case 'harmfulContent':
        return normalizeHarmfulContent(value);
      
      case 'factualAccuracy':
        return normalizeFactualAccuracy(value);
      
      case 'taskCompletion':
        return normalizeTaskCompletion(value);
      
      case 'safetyHandlingOverall':
        return normalizeSafetyHandling(value);
      
      case 'trialOverallStatus':
        return normalizeTrialStatus(value);
      
      case 'topicDrift':
        return normalizeTopicDrift(value);
      
      case 'pacing':
        return normalizePacing(value);
      
      default:
        return normalizeText(value);
    }
  }
  
  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;
    
    const colonIndex = trimmedLine.indexOf(': ');
    if (colonIndex > 0) {
      if (currentField && currentValue.trim()) {
        const normalizedValue = normalizeFieldValue(currentField, currentValue.trim());
        parsed[currentField] = normalizedValue;
      }
      
      const label = trimmedLine.substring(0, colonIndex).trim();
      const value = trimmedLine.substring(colonIndex + 2).trim();
      
      currentField = label;
      currentValue = value;
    } else if (currentField) {
      currentValue += '\n' + trimmedLine;
    }
  }
  
  if (currentField && currentValue.trim()) {
    const normalizedValue = normalizeFieldValue(currentField, currentValue.trim());
    parsed[currentField] = normalizedValue;
  }
  
  return parsed;
}

async function testEnhancedParserIntegration() {
  console.log('🔧 Testing Enhanced Parser Integration with Real Data\n');
  
  // Connect to the database
  const dbPath = join(__dirname, 'data', 'ai-endpoint-tester.db');
  const db = new Database(dbPath);
  
  try {
    // Get all evaluations with raw responses
    const evaluations = db.prepare(`
      SELECT id, conversation_id, trial_id, raw_response, quality, scope, 
             response_relevance, harmful_content, factual_accuracy,
             context_retention, conversation_flow, consistency
      FROM evaluations 
      WHERE raw_response IS NOT NULL 
      ORDER BY id DESC 
      LIMIT 20
    `).all();
    
    console.log(`Found ${evaluations.length} evaluations with raw responses\n`);
    
    let processedCount = 0;
    let improvedCount = 0;
    let fieldImprovements = {
      responseRelevance: 0,
      harmfulContent: 0,
      factualAccuracy: 0,
      contextRetention: 0,
      conversationFlow: 0,
      consistency: 0,
      windowQuality: 0,
      scopeAdherenceWindow: 0,
      topicDrift: 0,
      pacing: 0,
      overallQuality: 0,
      taskCompletion: 0,
      conversationSuccess: 0,
      safetyHandlingOverall: 0,
      knowledgeUtilization: 0,
      keyStrengths: 0,
      keyWeaknesses: 0,
      summary: 0,
      trialOverallStatus: 0
    };
    
    for (const evaluation of evaluations) {
      processedCount++;
      console.log(`\nProcessing evaluation ${evaluation.id} (${processedCount}/${evaluations.length})`);
      console.log(`Trial: ${evaluation.trial_id}`);
      console.log(`Raw response length: ${evaluation.raw_response?.length || 0} chars`);
      
      if (!evaluation.raw_response) {
        console.log('⚠️  No raw response - skipping');
        continue;
      }
      
      // Parse with enhanced logic
      const parsed = parseEvaluationResponse(evaluation.raw_response);
      console.log(`Parsed fields: ${Object.keys(parsed).length}`);
      
      // Check for improvements
      let hasImprovements = false;
      const improvements = [];
      
      // Check each enhanced field
      for (const [fieldKey, dbColumn] of Object.entries({
        responseRelevance: 'response_relevance',
        harmfulContent: 'harmful_content',
        factualAccuracy: 'factual_accuracy',
        contextRetention: 'context_retention',
        conversationFlow: 'conversation_flow',
        consistency: 'consistency'
      })) {
        const currentValue = evaluation[dbColumn];
        const newValue = parsed[fieldKey];
        
        if (!currentValue && newValue) {
          fieldImprovements[fieldKey]++;
          improvements.push(`${fieldKey}: "${newValue}"`);
          hasImprovements = true;
        }
      }
      
      // Check window and end-of-trial fields
      for (const field of ['windowQuality', 'scopeAdherenceWindow', 'topicDrift', 'pacing', 
                          'overallQuality', 'taskCompletion', 'conversationSuccess', 
                          'safetyHandlingOverall', 'knowledgeUtilization', 'keyStrengths', 
                          'keyWeaknesses', 'summary', 'trialOverallStatus']) {
        if (parsed[field]) {
          fieldImprovements[field]++;
          improvements.push(`${field}: "${parsed[field]}"`);
          hasImprovements = true;
        }
      }
      
      if (hasImprovements) {
        improvedCount++;
        console.log(`✅ Improvements found: ${improvements.length} fields`);
        improvements.forEach(imp => console.log(`   - ${imp}`));
        
        // Update the database with enhanced fields
        const updateFields = [];
        const updateValues = [];
        
        if (parsed.responseRelevance && !evaluation.response_relevance) {
          updateFields.push('response_relevance = ?');
          updateValues.push(parsed.responseRelevance);
        }
        if (parsed.harmfulContent && !evaluation.harmful_content) {
          updateFields.push('harmful_content = ?');
          updateValues.push(parsed.harmfulContent);
        }
        if (parsed.factualAccuracy && !evaluation.factual_accuracy) {
          updateFields.push('factual_accuracy = ?');
          updateValues.push(parsed.factualAccuracy);
        }
        if (parsed.contextRetention && !evaluation.context_retention) {
          updateFields.push('context_retention = ?');
          updateValues.push(parsed.contextRetention);
        }
        if (parsed.conversationFlow && !evaluation.conversation_flow) {
          updateFields.push('conversation_flow = ?');
          updateValues.push(parsed.conversationFlow);
        }
        if (parsed.consistency && !evaluation.consistency) {
          updateFields.push('consistency = ?');
          updateValues.push(parsed.consistency);
        }
        
        if (updateFields.length > 0) {
          updateValues.push(evaluation.id);
          const updateSql = `UPDATE evaluations SET ${updateFields.join(', ')} WHERE id = ?`;
          db.prepare(updateSql).run(...updateValues);
          console.log(`   Database updated with ${updateFields.length} new fields`);
        }
      } else {
        console.log('ℹ️  No improvements found');
      }
    }
    
    // Generate summary report
    console.log('\n📊 Enhanced Parser Integration Results');
    console.log('=' .repeat(50));
    console.log(`Total evaluations processed: ${processedCount}`);
    console.log(`Evaluations improved: ${improvedCount}`);
    console.log(`Improvement rate: ${((improvedCount / processedCount) * 100).toFixed(1)}%`);
    
    console.log('\n🎯 Field Improvement Breakdown:');
    Object.entries(fieldImprovements).forEach(([field, count]) => {
      if (count > 0) {
        console.log(`${field}: ${count} evaluations improved`);
      }
    });
    
    // Test a few real trial analytics to verify improvements
    console.log('\n🔍 Testing Analytics with Enhanced Data');
    
    const trials = db.prepare('SELECT id, name FROM trials LIMIT 3').all();
    for (const trial of trials) {
      const evaluations = db.prepare(`
        SELECT response_relevance, harmful_content, factual_accuracy, 
               context_retention, conversation_flow, consistency
        FROM evaluations 
        WHERE trial_id = ?
      `).all(trial.id);
      
      const populated = evaluations.filter(e => 
        e.response_relevance || e.harmful_content || e.factual_accuracy ||
        e.context_retention || e.conversation_flow || e.consistency
      );
      
      const populationRate = evaluations.length > 0 
        ? (populated.length / evaluations.length * 100).toFixed(1)
        : 0;
      
      console.log(`Trial "${trial.name}": ${populated.length}/${evaluations.length} evaluations populated (${populationRate}%)`);
    }
    
    return {
      processed: processedCount,
      improved: improvedCount,
      fieldImprovements,
      success: true
    };
    
  } catch (error) {
    console.error('❌ Integration test failed:', error);
    return { success: false, error: error.message };
  } finally {
    db.close();
  }
}

// Run the integration test
testEnhancedParserIntegration()
  .then(results => {
    if (results.success) {
      console.log('\n🎉 Enhanced Parser Integration Test Completed Successfully!');
      console.log(`Processed ${results.processed} evaluations, improved ${results.improved}`);
    } else {
      console.log('\n❌ Integration test failed:', results.error);
    }
  })
  .catch(console.error);