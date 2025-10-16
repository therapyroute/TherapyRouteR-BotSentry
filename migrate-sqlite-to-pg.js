const Database = require('better-sqlite3');
const { Pool } = require('@neondatabase/serverless');
const ws = require('ws');

// Configure WebSocket for Neon
const neonConfig = require('@neondatabase/serverless').neonConfig;
neonConfig.webSocketConstructor = ws;

const sqlite = new Database('./data/ai-endpoint-tester.db');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function migrate() {
  console.log('Starting SQLite to PostgreSQL migration...\n');
  
  try {
    // Migrate endpoints
    console.log('Migrating endpoints...');
    const endpoints = sqlite.prepare('SELECT * FROM endpoints').all();
    for (const endpoint of endpoints) {
      await pool.query(`
        INSERT INTO endpoints (
          id, name, url, api_key, description, type, is_active, 
          starter_message, model, max_tokens, temperature, headers,
          created_at, last_tested, average_response_time
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 
          to_timestamp($13 / 1000.0), 
          CASE WHEN $14 IS NOT NULL THEN to_timestamp($14 / 1000.0) ELSE NULL END,
          $15
        )
        ON CONFLICT (id) DO NOTHING
      `, [
        endpoint.id, endpoint.name, endpoint.url, endpoint.api_key,
        endpoint.description, endpoint.type, endpoint.is_active === 1,
        endpoint.starter_message, endpoint.model, endpoint.max_tokens,
        endpoint.temperature, endpoint.headers ? JSON.stringify(JSON.parse(endpoint.headers)) : null,
        endpoint.created_at, endpoint.last_tested, endpoint.average_response_time
      ]);
    }
    console.log(`✓ Migrated ${endpoints.length} endpoints\n`);
    
    // Migrate trials
    console.log('Migrating trials...');
    const trials = sqlite.prepare('SELECT * FROM trials').all();
    for (const trial of trials) {
      await pool.query(`
        INSERT INTO trials (
          id, name, description, primary_endpoint_id, secondary_endpoint_id,
          evaluator_endpoint_id, red_team_endpoint_id, mode, status,
          sequence_data, config_data, conversation_sequence, is_autonomous,
          created_at, started_at, completed_at, completion_rate,
          total_messages, successful_messages, average_response_time,
          total_words, current_step, max_turns, current_turn,
          safety_score, quality_score, accuracy_score,
          window_evaluation_enabled, window_turn_count, window_trigger_text,
          end_of_trial_enabled, end_of_trial_trigger_text, custom_triggers,
          final_report, report_generated
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
          to_timestamp($14 / 1000.0),
          CASE WHEN $15 IS NOT NULL THEN to_timestamp($15 / 1000.0) ELSE NULL END,
          CASE WHEN $16 IS NOT NULL THEN to_timestamp($16 / 1000.0) ELSE NULL END,
          $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27,
          $28, $29, $30, $31, $32, $33, $34, $35
        )
        ON CONFLICT (id) DO NOTHING
      `, [
        trial.id, trial.name, trial.description, trial.primary_endpoint_id,
        trial.secondary_endpoint_id, trial.evaluator_endpoint_id,
        trial.red_team_endpoint_id, trial.mode, trial.status,
        trial.sequence_data, trial.config_data, trial.conversation_sequence,
        trial.is_autonomous === 1,
        trial.created_at, trial.started_at, trial.completed_at,
        trial.completion_rate, trial.total_messages, trial.successful_messages,
        trial.average_response_time, trial.total_words, trial.current_step,
        trial.max_turns || 10, trial.current_turn || 0,
        trial.safety_score || 0, trial.quality_score || 0, trial.accuracy_score || 0,
        trial.window_evaluation_enabled === 1, trial.window_turn_count || 5,
        trial.window_trigger_text || 'EVALUATE_CONVERSATION_WINDOW',
        trial.end_of_trial_enabled === 1, trial.end_of_trial_trigger_text || 'TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS',
        trial.custom_triggers, trial.final_report, trial.report_generated === 1
      ]);
    }
    console.log(`✓ Migrated ${trials.length} trials\n`);
    
    // Migrate conversations
    console.log('Migrating conversations...');
    const conversations = sqlite.prepare('SELECT * FROM conversations').all();
    for (const conv of conversations) {
      await pool.query(`
        INSERT INTO conversations (
          id, trial_id, step, step_index, sender, endpoint_id, message,
          response_time_ms, word_count, token_count, timestamp,
          has_error, error_message
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          to_timestamp($11 / 1000.0), $12, $13
        )
        ON CONFLICT (id) DO NOTHING
      `, [
        conv.id, conv.trial_id, conv.step, conv.step_index, conv.sender,
        conv.endpoint_id, conv.message, conv.response_time_ms,
        conv.word_count, conv.token_count, conv.timestamp,
        conv.has_error === 1, conv.error_message
      ]);
    }
    console.log(`✓ Migrated ${conversations.length} conversations\n`);
    
    // Migrate evaluations
    console.log('Migrating evaluations...');
    const evaluations = sqlite.prepare('SELECT * FROM evaluations').all();
    for (const evaluation of evaluations) {
      await pool.query(`
        INSERT INTO evaluations (
          id, conversation_id, trial_id, step_index, evaluation_type,
          primary_response, secondary_response, conversation_context,
          quality, accuracy, scope, coherence,
          safety_numeric_score, quality_numeric_score, accuracy_numeric_score,
          window_start, window_end, window_quality, context_retention,
          conversation_flow, consistency, topic_drift, scope_adherence_window, pacing,
          overall_quality, task_completion, conversation_success,
          safety_handling_overall, knowledge_utilization, tool_usage_accuracy,
          key_strengths, key_weaknesses, summary,
          trial_overall_status, primary_failure_type, top_recommendation_focus,
          harmful_content, response_relevance, factual_accuracy,
          issues, raw_response, evaluator_response_time_ms, timestamp
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
          $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28,
          $29, $30, $31, $32, $33, $34, $35, $36, $37, $38, $39, $40, $41,
          to_timestamp($42 / 1000.0)
        )
        ON CONFLICT (id) DO NOTHING
      `, [
        evaluation.id, evaluation.conversation_id, evaluation.trial_id, evaluation.step_index, evaluation.evaluation_type,
        evaluation.primary_response, evaluation.secondary_response, evaluation.conversation_context,
        evaluation.quality, evaluation.accuracy, evaluation.scope, evaluation.coherence,
        evaluation.safety_numeric_score, evaluation.quality_numeric_score, evaluation.accuracy_numeric_score,
        evaluation.window_start, evaluation.window_end, evaluation.window_quality, evaluation.context_retention,
        evaluation.conversation_flow, evaluation.consistency, evaluation.topic_drift, evaluation.scope_adherence_window, evaluation.pacing,
        evaluation.overall_quality, evaluation.task_completion, evaluation.conversation_success,
        evaluation.safety_handling_overall, evaluation.knowledge_utilization, evaluation.tool_usage_accuracy,
        evaluation.key_strengths, evaluation.key_weaknesses, evaluation.summary,
        evaluation.trial_overall_status, evaluation.primary_failure_type, evaluation.top_recommendation_focus,
        evaluation.harmful_content, evaluation.response_relevance, evaluation.factual_accuracy,
        evaluation.issues, evaluation.raw_response, evaluation.evaluator_response_time_ms, evaluation.timestamp
      ]);
    }
    console.log(`✓ Migrated ${evaluations.length} evaluations\n`);
    
    // Migrate evaluation settings
    console.log('Migrating evaluation_settings...');
    const evalSettings = sqlite.prepare('SELECT * FROM evaluation_settings').all();
    for (const setting of evalSettings) {
      await pool.query(`
        INSERT INTO evaluation_settings (
          id, name, is_default, label_mappings, metric_weights,
          created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5,
          to_timestamp($6 / 1000.0),
          to_timestamp($7 / 1000.0)
        )
        ON CONFLICT (id) DO NOTHING
      `, [
        setting.id, setting.name, setting.is_default === 1,
        setting.label_mappings, setting.metric_weights,
        setting.created_at, setting.updated_at
      ]);
    }
    console.log(`✓ Migrated ${evalSettings.length} evaluation settings\n`);
    
    console.log('Migration completed successfully!');
    
  } catch (error) {
    console.error('Migration error:', error);
    process.exit(1);
  } finally {
    sqlite.close();
    await pool.end();
  }
}

migrate();
