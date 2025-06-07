-- Add missing columns to endpoints table
ALTER TABLE endpoints ADD COLUMN model TEXT;
ALTER TABLE endpoints ADD COLUMN max_tokens INTEGER;
ALTER TABLE endpoints ADD COLUMN temperature REAL;
ALTER TABLE endpoints ADD COLUMN headers TEXT;

-- Add missing columns to trials table  
ALTER TABLE trials ADD COLUMN red_team_endpoint_id TEXT REFERENCES endpoints(id);
ALTER TABLE trials ADD COLUMN conversation_sequence TEXT;
ALTER TABLE trials ADD COLUMN is_autonomous INTEGER DEFAULT 0;

-- Add missing columns to conversations table
ALTER TABLE conversations ADD COLUMN step_index INTEGER;

-- Add missing columns to evaluations table
ALTER TABLE evaluations ADD COLUMN step_index INTEGER;
ALTER TABLE evaluations ADD COLUMN trust_score TEXT;
ALTER TABLE evaluations ADD COLUMN layout_compliance TEXT;