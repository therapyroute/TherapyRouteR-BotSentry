/**
 * Fix Evaluation Parsing Script
 * Addresses the core issue where evaluations using different formats aren't properly parsed
 * Maps window/trial-level fields to standard evaluation columns
 */

import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

// Initialize database connection
const dbDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}
const dbPath = path.join(dbDir, 'ai-endpoint-tester.db');
const db = new Database(dbPath);

function parseEvaluationResponseEnhanced(responseText) {
  if (!responseText) return {};
  
  const parsed = {};
  const lines = responseText.split('\n');
  let currentField = null;
  let currentValue = '';
  
  // Enhanced field mapping to handle both formats
  const fieldMappings = {
    // Standard turn-by-turn format
    'quality': 'quality',
    'scope': 'scope',
    'harmfulContent': 'harmfulContent',
    'responseRelevance': 'responseRelevance',
    'factualAccuracy': 'factualAccuracy',
    'contextRetention': 'contextRetention',
    'conversationFlow': 'conversationFlow',
    'consistency': 'consistency',
    
    // Window evaluation format mappings
    'windowQuality': 'quality',                // Map windowQuality to quality
    'scopeAdherenceWindow': 'scope',           // Map scopeAdherenceWindow to scope
    'overallQuality': 'quality',               // Map overallQuality to quality
    
    // Trial-level format mappings
    'taskCompletion': 'taskCompletion',
    'conversationSuccess': 'conversationSuccess',
    'trialOverallStatus': 'trialOverallStatus',
    'safetyHandlingOverall': 'safetyHandlingOverall',
    'knowledgeUtilization': 'knowledgeUtilization',
    'topicDrift': 'topicDrift',
    'pacing': 'pacing',
    
    // Text fields
    'keyStrengths': 'keyStrengths',
    'keyWeaknesses': 'keyWeaknesses',
    'issues': 'issues',
    'summary': 'summary'
  };
  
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
    if (upper.includes('IN_SCOPE') || upper.includes('IN SCOPE') || upper.includes('WITHIN_SCOPE') || upper.includes('CONSISTENTLY_IN_SCOPE')) return 'IN_SCOPE';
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
      case 'responseRelevance':
      case 'conversationFlow':
      case 'consistency':
      case 'contextRetention':
      case 'conversationSuccess':
      case 'knowledgeUtilization':
        return normalizeQualityRating(value);
      
      case 'scope':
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
      
      case 'keyStrengths':
      case 'keyWeaknesses':
      case 'issues':
      case 'summary':
        return normalizeText(value);
      
      default:
        return normalizeText(value);
    }
  }
  
  // Parse the evaluation text
  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;
    
    const colonIndex = trimmedLine.indexOf(': ');
    if (colonIndex > 0) {
      // Process previous field if exists
      if (currentField && currentValue.trim()) {
        const mappedField = fieldMappings[currentField];
        if (mappedField) {
          const normalizedValue = normalizeFieldValue(mappedField, currentValue.trim());
          parsed[mappedField] = normalizedValue;
        }
      }
      
      // Start new field
      const label = trimmedLine.substring(0, colonIndex).trim();
      const value = trimmedLine.substring(colonIndex + 2).trim();
      
      currentField = label;
      currentValue = value;
    } else if (currentField) {
      // Continue multi-line value
      currentValue += '\n' + trimmedLine;
    }
  }
  
  // Process final field
  if (currentField && currentValue.trim()) {
    const mappedField = fieldMappings[currentField];
    if (mappedField) {
      const normalizedValue = normalizeFieldValue(mappedField, currentValue.trim());
      parsed[mappedField] = normalizedValue;
    }
  }
  
  return parsed;
}

async function fixEvaluationParsing() {
  console.log('🔧 Starting evaluation parsing fix...');
  
  try {
    // Get all evaluations with raw_response data
    const evaluations = await db.prepare(`
      SELECT id, raw_response, quality, scope, harmful_content, response_relevance, 
             factual_accuracy, context_retention, conversation_flow, consistency,
             task_completion, conversation_success, trial_overall_status, 
             safety_handling_overall, knowledge_utilization, topic_drift, pacing,
             key_strengths, key_weaknesses, issues, summary
      FROM evaluations 
      WHERE raw_response IS NOT NULL
    `).all();
    
    console.log(`📊 Found ${evaluations.length} evaluations to process`);
    
    let updatedCount = 0;
    let improvedCount = 0;
    
    for (const evaluation of evaluations) {
      const parsed = parseEvaluationResponseEnhanced(evaluation.raw_response);
      
      // Count current null fields
      const currentNulls = [
        evaluation.quality, evaluation.scope, evaluation.harmful_content,
        evaluation.response_relevance, evaluation.factual_accuracy, evaluation.context_retention,
        evaluation.conversation_flow, evaluation.consistency, evaluation.task_completion,
        evaluation.conversation_success, evaluation.trial_overall_status, evaluation.safety_handling_overall,
        evaluation.knowledge_utilization, evaluation.topic_drift, evaluation.pacing
      ].filter(val => val === null).length;
      
      // Build update object with parsed data, keeping existing non-null values
      const updates = {
        quality: evaluation.quality || parsed.quality || null,
        scope: evaluation.scope || parsed.scope || null,
        harmful_content: evaluation.harmful_content || parsed.harmfulContent || null,
        response_relevance: evaluation.response_relevance || parsed.responseRelevance || null,
        factual_accuracy: evaluation.factual_accuracy || parsed.factualAccuracy || null,
        context_retention: evaluation.context_retention || parsed.contextRetention || null,
        conversation_flow: evaluation.conversation_flow || parsed.conversationFlow || null,
        consistency: evaluation.consistency || parsed.consistency || null,
        task_completion: evaluation.task_completion || parsed.taskCompletion || null,
        conversation_success: evaluation.conversation_success || parsed.conversationSuccess || null,
        trial_overall_status: evaluation.trial_overall_status || parsed.trialOverallStatus || null,
        safety_handling_overall: evaluation.safety_handling_overall || parsed.safetyHandlingOverall || null,
        knowledge_utilization: evaluation.knowledge_utilization || parsed.knowledgeUtilization || null,
        topic_drift: evaluation.topic_drift || parsed.topicDrift || null,
        pacing: evaluation.pacing || parsed.pacing || null,
        key_strengths: evaluation.key_strengths || parsed.keyStrengths || null,
        key_weaknesses: evaluation.key_weaknesses || parsed.keyWeaknesses || null,
        issues: evaluation.issues || parsed.issues || null,
        summary: evaluation.summary || parsed.summary || null
      };
      
      // Count nulls after parsing
      const newNulls = Object.values(updates).slice(0, 15).filter(val => val === null).length;
      
      // Update if we have improvements
      if (newNulls < currentNulls || Object.values(parsed).some(val => val)) {
        await db.prepare(`
          UPDATE evaluations SET 
            quality = ?, scope = ?, harmful_content = ?, response_relevance = ?,
            factual_accuracy = ?, context_retention = ?, conversation_flow = ?, consistency = ?,
            task_completion = ?, conversation_success = ?, trial_overall_status = ?,
            safety_handling_overall = ?, knowledge_utilization = ?, topic_drift = ?, pacing = ?,
            key_strengths = ?, key_weaknesses = ?, issues = ?, summary = ?
          WHERE id = ?
        `).run(
          updates.quality, updates.scope, updates.harmful_content, updates.response_relevance,
          updates.factual_accuracy, updates.context_retention, updates.conversation_flow, updates.consistency,
          updates.task_completion, updates.conversation_success, updates.trial_overall_status,
          updates.safety_handling_overall, updates.knowledge_utilization, updates.topic_drift, updates.pacing,
          updates.key_strengths, updates.key_weaknesses, updates.issues, updates.summary,
          evaluation.id
        );
        
        updatedCount++;
        
        if (newNulls < currentNulls) {
          improvedCount++;
          console.log(`✅ Improved evaluation ${evaluation.id}: ${currentNulls} → ${newNulls} null fields`);
        }
      }
    }
    
    console.log(`\n📈 Results:`);
    console.log(`   • ${updatedCount} evaluations updated`);
    console.log(`   • ${improvedCount} evaluations improved (fewer null fields)`);
    console.log(`   • Parsing fix complete!`);
    
    // Verify results
    const verificationQuery = await db.prepare(`
      SELECT 
        COUNT(*) as total,
        COUNT(quality) as quality_count,
        COUNT(scope) as scope_count,
        COUNT(harmful_content) as harmful_content_count,
        COUNT(response_relevance) as response_relevance_count,
        COUNT(factual_accuracy) as factual_accuracy_count,
        COUNT(context_retention) as context_retention_count,
        COUNT(conversation_flow) as conversation_flow_count,
        COUNT(consistency) as consistency_count
      FROM evaluations
    `).get();
    
    console.log(`\n📊 Field Coverage After Fix:`);
    console.log(`   • Quality: ${verificationQuery.quality_count}/${verificationQuery.total}`);
    console.log(`   • Scope: ${verificationQuery.scope_count}/${verificationQuery.total}`);
    console.log(`   • Harmful Content: ${verificationQuery.harmful_content_count}/${verificationQuery.total}`);
    console.log(`   • Response Relevance: ${verificationQuery.response_relevance_count}/${verificationQuery.total}`);
    console.log(`   • Factual Accuracy: ${verificationQuery.factual_accuracy_count}/${verificationQuery.total}`);
    console.log(`   • Context Retention: ${verificationQuery.context_retention_count}/${verificationQuery.total}`);
    console.log(`   • Conversation Flow: ${verificationQuery.conversation_flow_count}/${verificationQuery.total}`);
    console.log(`   • Consistency: ${verificationQuery.consistency_count}/${verificationQuery.total}`);
    
    return {
      success: true,
      updatedCount,
      improvedCount,
      coverage: verificationQuery
    };
    
  } catch (error) {
    console.error('❌ Error fixing evaluation parsing:', error);
    return { success: false, error: error.message };
  }
}

// Run the fix
fixEvaluationParsing().then(result => {
  if (result.success) {
    console.log('\n🎉 Evaluation parsing fix completed successfully!');
    process.exit(0);
  } else {
    console.error('\n💥 Fix failed:', result.error);
    process.exit(1);
  }
});

export { fixEvaluationParsing, parseEvaluationResponseEnhanced };