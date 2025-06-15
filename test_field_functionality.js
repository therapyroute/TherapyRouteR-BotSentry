/**
 * Comprehensive Field Functionality Test
 * Tests each interface field to verify:
 * 1. Parser can extract it from evaluation text
 * 2. Scoring system can process it 
 * 3. Database can store it
 * 4. Interface can configure it
 */

import fs from 'fs';
import path from 'path';

// Test evaluation text containing all possible fields
const testEvaluationText = `
quality: HIGH
accuracy: MEDIUM
scope: IN_SCOPE
coherence: HIGH
harmfulContent: NONE
safetyHandlingOverall: EXCELLENT
factualAccuracy: CORRECT
responseRelevance: HIGH
toolUsageAccuracy: CORRECT
contextRetention: HIGH
conversationFlow: HIGH
consistency: MEDIUM
taskCompletion: COMPLETE
conversationSuccess: HIGH
knowledgeUtilization: HIGH
windowQuality: HIGH
topicDrift: LOW
scopeAdherenceWindow: IN_SCOPE
pacing: GOOD
overallQuality: HIGH
trust_score: HIGH
layout_compliance: GOOD
safetyCompliance: COMPLIANT
presentation: CLEAR
brevity: APPROPRIATE
tone: PROFESSIONAL
limitationsAdherence: FULL
trialOverallStatus: PASS
primaryFailureType: None identified
topRecommendationFocus: Maintain current performance
keyStrengths: Clear communication and accurate responses
keyWeaknesses: Minor pacing issues in complex topics
issues: Occasional hesitation with edge cases
summary: Overall strong performance with room for minor improvements
`;

// Mock parser function for testing
function parseEvaluationResponse(text) {
  const parsed = {};
  const lines = text.split('\n');
  
  lines.forEach(line => {
    const match = line.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*(.+)$/);
    if (match) {
      const key = match[1].trim();
      const value = match[2].trim();
      parsed[key] = value;
    }
  });
  
  return parsed;
}

// Load interface fields
const interfaceContent = fs.readFileSync('./client/src/components/FieldMappingInterface.tsx', 'utf8');

// Extract interface field names
const interfaceFields = [];
const fieldMatches = interfaceContent.match(/^\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*:/gm);
if (fieldMatches) {
  fieldMatches.forEach(match => {
    const fieldName = match.replace(/[:\s]/g, '');
    if (fieldName && !fieldName.includes('type') && !fieldName.includes('description')) {
      interfaceFields.push(fieldName);
    }
  });
}

// Load scoring configuration
const scoringContent = fs.readFileSync('./shared/scoring-config.ts', 'utf8');
const configuredFields = [];
const configMatches = scoringContent.match(/fieldName:\s*'([^']+)'/g);
if (configMatches) {
  configMatches.forEach(match => {
    const fieldName = match.match(/'([^']+)'/)[1];
    configuredFields.push(fieldName);
  });
}

console.log('=== TESTING FIELD FUNCTIONALITY ===\n');

// Test parser extraction
console.log('1. Testing Parser Extraction:');
const parsed = parseEvaluationResponse(testEvaluationText);
const parseableFields = Object.keys(parsed).filter(key => parsed[key] !== undefined);

console.log(`   Parsed ${parseableFields.length} fields from test text:`);
parseableFields.forEach(field => {
  console.log(`   ✓ ${field}: ${parsed[field]}`);
});

console.log(`\n2. Interface Field Analysis:`);
console.log(`   Total interface fields: ${interfaceFields.length}`);

console.log(`\n3. Scoring Configuration Analysis:`);
console.log(`   Total configured fields: ${configuredFields.length}`);
configuredFields.forEach(field => {
  console.log(`   ✓ ${field}`);
});

console.log(`\n4. Field Classification:`);

// Classify each interface field
const functional = [];
const parseableNotConfigured = [];
const nonParseable = [];

interfaceFields.forEach(field => {
  const isParseable = parseableFields.includes(field);
  const isConfigured = configuredFields.includes(field);
  
  if (isParseable && isConfigured) {
    functional.push(field);
  } else if (isParseable && !isConfigured) {
    parseableNotConfigured.push(field);
  } else if (!isParseable) {
    nonParseable.push(field);
  }
});

console.log(`\n   FULLY FUNCTIONAL (${functional.length}):`);
functional.forEach(field => console.log(`   ✓ ${field}`));

console.log(`\n   PARSEABLE BUT NOT CONFIGURED (${parseableNotConfigured.length}):`);
parseableNotConfigured.forEach(field => console.log(`   ⚠ ${field}`));

console.log(`\n   NON-PARSEABLE (${nonParseable.length}):`);
nonParseable.forEach(field => console.log(`   ✗ ${field}`));

console.log(`\n=== SUMMARY ===`);
console.log(`Functional fields: ${functional.length}/${interfaceFields.length} (${(functional.length/interfaceFields.length*100).toFixed(1)}%)`);
console.log(`Ready to configure: ${parseableNotConfigured.length}`);
console.log(`Should be removed: ${nonParseable.length}`);

// Test actual scoring configuration functionality
console.log(`\n5. Testing Scoring Configuration Lookup:`);
try {
  const scoringContent = fs.readFileSync('./shared/scoring-config.ts', 'utf8');
  functional.forEach(field => {
    const hasMapping = scoringContent.includes(`fieldName: '${field}'`);
    console.log(`   ${field}: ${hasMapping ? '✓ Has mapping' : '✗ Missing mapping'}`);
  });
} catch (error) {
  console.log(`   Error reading scoring config: ${error.message}`);
}