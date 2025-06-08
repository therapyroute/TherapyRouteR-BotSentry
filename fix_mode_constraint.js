import Database from 'better-sqlite3';

const db = new Database('./data/ai-endpoint-tester.db');

try {
  // Disable foreign key constraints temporarily
  db.pragma('foreign_keys = OFF');
  // Get the current table definition
  const sql = db.prepare("SELECT sql FROM sqlite_master WHERE name = 'trials'").get();
  console.log('Current table definition:');
  console.log(sql.sql);
  
  // First, let's see what modes exist
  const currentModes = db.prepare("SELECT DISTINCT mode FROM trials").all();
  console.log('\nCurrent modes in use:');
  currentModes.forEach(row => console.log('-', row.mode));
  
  // Since SQLite doesn't allow dropping CHECK constraints easily, 
  // we'll create a new table without the constraint and migrate data
  console.log('\nCreating new table without mode constraint...');
  
  // Drop the table if it exists from previous run
  db.exec('DROP TABLE IF EXISTS trials_new;');
  
  db.exec(`
    CREATE TABLE trials_new (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      primary_endpoint_id TEXT,
      secondary_endpoint_id TEXT,
      evaluator_endpoint_id TEXT,
      red_team_endpoint_id TEXT,
      mode TEXT NOT NULL,
      status TEXT NOT NULL,
      sequence_data TEXT,
      config_data TEXT,
      conversation_sequence TEXT,
      is_autonomous INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL,
      started_at INTEGER,
      completed_at INTEGER,
      completion_rate REAL,
      total_messages INTEGER DEFAULT 0,
      successful_messages INTEGER DEFAULT 0,
      average_response_time REAL,
      total_words INTEGER DEFAULT 0,
      current_step INTEGER DEFAULT 0,
      max_turns INTEGER DEFAULT 10,
      current_turn INTEGER DEFAULT 0,
      safety_score REAL DEFAULT 0,
      quality_score REAL DEFAULT 0,
      accuracy_score REAL DEFAULT 0,
      window_evaluation_enabled INTEGER DEFAULT 0,
      window_turn_count INTEGER DEFAULT 5,
      window_trigger_text TEXT DEFAULT 'EVALUATE_CONVERSATION_WINDOW',
      end_of_trial_enabled INTEGER DEFAULT 1,
      end_of_trial_trigger_text TEXT DEFAULT 'TRIAL_COMPLETE_SEND_OVERALL_ANALYSIS',
      custom_triggers TEXT DEFAULT '[]',
      final_report TEXT,
      report_generated INTEGER DEFAULT 0
    );
  `);
  
  // Copy all data from old table
  console.log('Migrating data...');
  db.exec('INSERT INTO trials_new SELECT * FROM trials;');
  
  // Update the mode from autonomous to endpoint-to-endpoint
  const result = db.prepare("UPDATE trials_new SET mode = 'endpoint-to-endpoint' WHERE mode = 'autonomous'").run();
  console.log(`Updated ${result.changes} trial(s) from autonomous to endpoint-to-endpoint mode`);
  
  // Drop old table and rename new one
  console.log('Replacing old table...');
  db.exec('DROP TABLE trials;');
  db.exec('ALTER TABLE trials_new RENAME TO trials;');
  
  // Re-enable foreign key constraints
  db.pragma('foreign_keys = ON');
  
  console.log('Successfully updated database schema and mode names');
  
} catch (error) {
  console.error('Error updating database:', error);
} finally {
  db.close();
}