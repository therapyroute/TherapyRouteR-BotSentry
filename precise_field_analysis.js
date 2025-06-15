import fs from 'fs';

// Extract ONLY the actual field definitions from ALL_EVALUATION_FIELDS
const interfaceContent = fs.readFileSync('./client/src/components/FieldMappingInterface.tsx', 'utf8');

// Find the ALL_EVALUATION_FIELDS object definition
const fieldsStart = interfaceContent.indexOf('const ALL_EVALUATION_FIELDS = {');
const fieldsEnd = interfaceContent.indexOf('};', fieldsStart);
const fieldsSection = interfaceContent.substring(fieldsStart, fieldsEnd + 2);

// Extract only field names from the object definition
const fieldMatches = fieldsSection.match(/^\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*\{/gm);
const interfaceFields = fieldMatches ? fieldMatches.map(match => 
  match.replace(/[:\s{}]/g, '').trim()
).filter(name => name.length > 0) : [];

console.log('=== PRECISE FIELD ANALYSIS ===\n');
console.log(`Interface Fields (${interfaceFields.length}):`);
interfaceFields.forEach((field, i) => console.log(`${i+1}. ${field}`));

// Load actual parser capabilities by examining the evaluation-parser.ts
const parserContent = fs.readFileSync('./client/src/lib/evaluation-parser.ts', 'utf8');

// Find all normalization functions (these indicate parseable fields)
const normalizeFunctions = parserContent.match(/function normalize[A-Z][a-zA-Z0-9]*\(/g);
const parseableFields = [];

if (normalizeFunctions) {
  normalizeFunctions.forEach(func => {
    const fieldName = func.replace('function normalize', '').replace('(', '');
    // Convert PascalCase to camelCase
    const camelCase = fieldName.charAt(0).toLowerCase() + fieldName.slice(1);
    parseableFields.push(camelCase);
  });
}

// Also check for direct field references in the parser
const directFieldMatches = parserContent.match(/['""]([a-z][a-zA-Z0-9_]*)['""]:/g);
if (directFieldMatches) {
  directFieldMatches.forEach(match => {
    const field = match.replace(/['"":]/g, '');
    if (!parseableFields.includes(field)) {
      parseableFields.push(field);
    }
  });
}

console.log(`\nParseable Fields (${parseableFields.length}):`);
parseableFields.forEach((field, i) => console.log(`${i+1}. ${field}`));

// Load scoring configuration
const scoringContent = fs.readFileSync('./shared/scoring-config.ts', 'utf8');
const configuredFields = [];
const configMatches = scoringContent.match(/fieldName:\s*['"]([^'"]+)['"]/g);
if (configMatches) {
  configMatches.forEach(match => {
    const fieldName = match.match(/['"]([^'"]+)['"]/)[1];
    configuredFields.push(fieldName);
  });
}

console.log(`\nConfigured Fields (${configuredFields.length}):`);
configuredFields.forEach((field, i) => console.log(`${i+1}. ${field}`));

// Analysis
const functional = interfaceFields.filter(field => 
  parseableFields.includes(field) && configuredFields.includes(field)
);

const parseableNotConfigured = interfaceFields.filter(field => 
  parseableFields.includes(field) && !configuredFields.includes(field)
);

const nonParseable = interfaceFields.filter(field => 
  !parseableFields.includes(field)
);

console.log('\n=== CLASSIFICATION ===');
console.log(`\nFULLY FUNCTIONAL (${functional.length}):`);
functional.forEach(field => console.log(`✓ ${field}`));

console.log(`\nPARSEABLE BUT NOT CONFIGURED (${parseableNotConfigured.length}):`);
parseableNotConfigured.forEach(field => console.log(`⚠ ${field}`));

console.log(`\nNON-PARSEABLE (${nonParseable.length}):`);
nonParseable.forEach(field => console.log(`✗ ${field}`));

console.log('\n=== SUMMARY ===');
console.log(`Total interface fields: ${interfaceFields.length}`);
console.log(`Functional: ${functional.length} (${(functional.length/interfaceFields.length*100).toFixed(1)}%)`);
console.log(`Ready to configure: ${parseableNotConfigured.length}`);
console.log(`Should be removed: ${nonParseable.length}`);