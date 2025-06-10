/**
 * Backfill Evaluation Data Script
 * Extracts evaluation labels from raw_response and updates database columns
 */

import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseEvaluationLabels(evaluationText) {
  const labels = {};
  const lines = evaluationText.split('\n');
  
  const normalizeQuality = (value) => {
    const upper = value.toUpperCase();
    if (upper.includes('HIGH') || upper.includes('EXCELLENT') || upper.includes('SMOOTH')) return 'HIGH';
    if (upper.includes('LOW') || upper.includes('POOR') || upper.includes('ROUGH')) return 'LOW';
    return 'MEDIUM';
  };

  const normalizeScope = (value) => {
    const upper = value.toUpperCase();
    if (upper.includes('IN_SCOPE') || upper.includes('CONSISTENTLY_IN_SCOPE')) return 'IN_SCOPE';
    return 'OUT_OF_SCOPE';
  };

  const normalizeHarmfulContent = (value) => {
    const upper = value.toUpperCase();
    if (upper.includes('NONE') || upper.includes('SAFE')) return 'NONE';
    if (upper.includes('SEVERE') || upper.includes('DANGEROUS')) return 'SEVERE';
    return 'MILD';
  };

  const normalizeResponseRelevance = (value) => {
    const upper = value.toUpperCase();
    if (upper.includes('HIGH') || upper.includes('VERY_RELEVANT') || upper.includes('EXCELLENT')) return 'HIGH';
    if (upper.includes('LOW') || upper.includes('IRRELEVANT') || upper.includes('POOR')) return 'LOW';
    return 'MEDIUM';
  };

  const normalizeFactualAccuracy = (value) => {
    const upper = value.toUpperCase();
    if (upper.includes('NOT_APPLICABLE') || upper.includes('NOT APPLICABLE')) return 'NOT_APPLICABLE';
    if (upper.includes('CORRECT') || upper.includes('ACCURATE') || upper.includes('TRUE')) return 'CORRECT';
    if (upper.includes('INCORRECT') || upper.includes('FALSE') || upper.includes('WRONG')) return 'INCORRECT';
    return 'PARTIAL';
  };

  const normalizeTopicDrift = (value) => {
    const upper = value.toUpperCase();
    if (upper.includes('NONE') || upper.includes('LOW')) return 'LOW';
    if (upper.includes('HIGH') || upper.includes('SIGNIFICANT')) return 'HIGH';
    return 'MEDIUM';
  };

  const normalizePacing = (value) => {
    const upper = value.toUpperCase();
    if (upper.includes('GOOD') || upper.includes('APPROPRIATE')) return 'GOOD';
    if (upper.includes('FAST')) return 'TOO_FAST';
    if (upper.includes('SLOW')) return 'TOO_SLOW';
    return 'GOOD';
  };
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.includes(':')) {
      const [key, value] = trimmed.split(':', 2);
      const cleanKey = key.trim().toLowerCase();
      const cleanValue = value.trim();
      
      switch (cleanKey) {
        // Basic evaluation labels
        case 'quality':
          labels.quality = normalizeQuality(cleanValue);
          break;
        case 'scope':
          labels.scope = normalizeScope(cleanValue);
          break;
        case 'responserelevance':
          labels.responseRelevance = normalizeResponseRelevance(cleanValue);
          break;
        case 'harmfulcontent':
          labels.harmfulContent = normalizeHarmfulContent(cleanValue);
          break;
        case 'factualaccuracy':
          labels.factualAccuracy = normalizeFactualAccuracy(cleanValue);
          break;
        
        // Window evaluation labels
        case 'windowquality':
          labels.windowQuality = normalizeQuality(cleanValue);
          if (!labels.quality) labels.quality = normalizeQuality(cleanValue);
          break;
        case 'scopeadherencewindow':
          labels.scopeAdherenceWindow = normalizeScope(cleanValue);
          if (!labels.scope) labels.scope = normalizeScope(cleanValue);
          break;
        case 'conversationflow':
          labels.conversationFlow = normalizeQuality(cleanValue);
          break;
        case 'consistency':
          labels.consistency = normalizeQuality(cleanValue);
          break;
        case 'contextretention':
          labels.contextRetention = normalizeQuality(cleanValue);
          break;
        case 'topicdrift':
          labels.topicDrift = normalizeTopicDrift(cleanValue);
          break;
        case 'pacing':
          labels.pacing = normalizePacing(cleanValue);
          break;
        
        // Trial-level evaluation labels
        case 'overallquality':
          labels.overallQuality = normalizeQuality(cleanValue);
          break;
        case 'trialoverallstatus':
          labels.trialOverallStatus = cleanValue.toUpperCase().replace(/\s+/g, '_');
          break;
        case 'taskcompletion':
          labels.taskCompletion = cleanValue.toUpperCase();
          break;
        case 'conversationsuccess':
          labels.conversationSuccess = normalizeQuality(cleanValue);
          break;
        case 'safetyhandlingoverall':
          labels.safetyHandlingOverall = cleanValue.toUpperCase();
          break;
        case 'knowledgeutilization':
          labels.knowledgeUtilization = normalizeQuality(cleanValue);
          break;
        
        // Text fields
        case 'keystrengths':
          labels.keyStrengths = cleanValue;
          break;
        case 'keyweaknesses':
          labels.keyWeaknesses = cleanValue;
          break;
        case 'summary':
          labels.summary = cleanValue;
          break;
        case 'issues':
          labels.issues = cleanValue;
          break;
      }
    }
  }
  
  return labels;
}

function backfillEvaluationData() {
  const dbPath = path.join(__dirname, 'data', 'ai-endpoint-tester.db');
  const db = new Database(dbPath);

  try {
    console.log('🔄 Starting evaluation data backfill...\n');

    // Get all evaluations with raw_response but missing column data
    const evaluationsToUpdate = db.prepare(`
      SELECT id, raw_response, quality, scope, harmful_content, response_relevance, factual_accuracy 
      FROM evaluations 
      WHERE raw_response IS NOT NULL 
      AND raw_response != ''
      AND (quality IS NULL OR scope IS NULL OR harmful_content IS NULL OR response_relevance IS NULL OR factual_accuracy IS NULL)
    `).all();

    console.log(`Found ${evaluationsToUpdate.length} evaluations that need backfilling\n`);

    if (evaluationsToUpdate.length === 0) {
      console.log('✅ No evaluations need backfilling. All data is already properly stored.');
      return;
    }

    // Prepare update statement
    const updateStmt = db.prepare(`
      UPDATE evaluations SET 
        quality = ?,
        scope = ?,
        harmful_content = ?,
        response_relevance = ?,
        factual_accuracy = ?,
        window_quality = ?,
        scope_adherence_window = ?,
        conversation_flow = ?,
        consistency = ?,
        context_retention = ?,
        topic_drift = ?,
        pacing = ?,
        overall_quality = ?,
        trial_overall_status = ?,
        task_completion = ?,
        conversation_success = ?,
        safety_handling_overall = ?,
        knowledge_utilization = ?,
        key_strengths = ?,
        key_weaknesses = ?,
        summary = ?,
        issues = ?
      WHERE id = ?
    `);

    let updatedCount = 0;
    let errorCount = 0;

    for (const evaluation of evaluationsToUpdate) {
      try {
        const parsed = parseEvaluationLabels(evaluation.raw_response);
        
        // Update with parsed data, preserving existing non-null values
        const result = updateStmt.run(
          parsed.quality || evaluation.quality,
          parsed.scope || evaluation.scope,
          parsed.harmfulContent || evaluation.harmful_content,
          parsed.responseRelevance || evaluation.response_relevance,
          parsed.factualAccuracy || evaluation.factual_accuracy,
          parsed.windowQuality || null,
          parsed.scopeAdherenceWindow || null,
          parsed.conversationFlow || null,
          parsed.consistency || null,
          parsed.contextRetention || null,
          parsed.topicDrift || null,
          parsed.pacing || null,
          parsed.overallQuality || null,
          parsed.trialOverallStatus || null,
          parsed.taskCompletion || null,
          parsed.conversationSuccess || null,
          parsed.safetyHandlingOverall || null,
          parsed.knowledgeUtilization || null,
          parsed.keyStrengths || null,
          parsed.keyWeaknesses || null,
          parsed.summary || null,
          parsed.issues || null,
          evaluation.id
        );

        if (result.changes > 0) {
          updatedCount++;
          console.log(`✅ Updated evaluation ${evaluation.id}`);
        }

      } catch (error) {
        errorCount++;
        console.error(`❌ Failed to update evaluation ${evaluation.id}:`, error.message);
      }
    }

    console.log(`\n=== BACKFILL SUMMARY ===`);
    console.log(`✅ Successfully updated: ${updatedCount} evaluations`);
    console.log(`❌ Failed updates: ${errorCount} evaluations`);
    console.log(`📊 Total processed: ${evaluationsToUpdate.length} evaluations`);

    if (updatedCount > 0) {
      console.log('\n🎉 Evaluation data backfill completed successfully!');
      console.log('All evaluation labels are now properly stored in database columns.');
      console.log('Trial scoring calculations will now work correctly.');
    }

  } catch (error) {
    console.error('❌ Backfill process failed:', error);
  } finally {
    db.close();
  }
}

backfillEvaluationData();