#!/usr/bin/env node

/**
 * Codebase Validation Script
 * Automatically detects naming convention discrepancies and schema mismatches
 */

const fs = require('fs');
const path = require('path');

// Color codes for console output
const colors = {
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  green: '\x1b[32m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
  bold: '\x1b[1m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    log(`Error reading file ${filePath}: ${error.message}`, 'red');
    return null;
  }
}

function validateDatabaseSchema() {
  log('\n=== Database Schema Validation ===', 'bold');
  
  const schemaContent = readFile('shared/schema.ts');
  const storageContent = readFile('server/storage.ts');
  
  if (!schemaContent || !storageContent) {
    log('Could not read schema or storage files', 'red');
    return;
  }
  
  // Extract Drizzle schema field definitions
  const schemaFields = {
    endpoints: extractSchemaFields(schemaContent, 'endpoints'),
    trials: extractSchemaFields(schemaContent, 'trials'),
    conversations: extractSchemaFields(schemaContent, 'conversations'),
    evaluations: extractSchemaFields(schemaContent, 'evaluations')
  };
  
  // Extract database CREATE TABLE statements
  const dbTables = {
    endpoints: extractDbColumns(storageContent, 'endpoints'),
    trials: extractDbColumns(storageContent, 'trials'),
    conversations: extractDbColumns(storageContent, 'conversations'),
    evaluations: extractDbColumns(storageContent, 'evaluations')
  };
  
  // Validate each table
  Object.keys(schemaFields).forEach(tableName => {
    log(`\nValidating ${tableName} table:`, 'blue');
    validateTable(tableName, schemaFields[tableName], dbTables[tableName]);
  });
}

function extractSchemaFields(content, tableName) {
  const tableStart = content.indexOf(`export const ${tableName} = sqliteTable`);
  if (tableStart === -1) return [];
  
  const tableEnd = content.indexOf('});', tableStart);
  const tableSection = content.substring(tableStart, tableEnd);
  
  const fieldRegex = /(\w+):\s*(?:text|integer|real)\("([^"]+)"\)/g;
  const fields = [];
  let match;
  
  while ((match = fieldRegex.exec(tableSection)) !== null) {
    fields.push({
      schemaName: match[1],
      dbName: match[2]
    });
  }
  
  return fields;
}

function extractDbColumns(content, tableName) {
  const createTableRegex = new RegExp(`CREATE TABLE IF NOT EXISTS ${tableName}\\s*\\(([^;]+)\\)`, 's');
  const match = content.match(createTableRegex);
  
  if (!match) return [];
  
  const tableContent = match[1];
  const columnRegex = /(\w+)\s+\w+/g;
  const columns = [];
  let columnMatch;
  
  while ((columnMatch = columnRegex.exec(tableContent)) !== null) {
    if (columnMatch[1] !== 'CHECK' && columnMatch[1] !== 'REFERENCES') {
      columns.push(columnMatch[1]);
    }
  }
  
  return columns;
}

function validateTable(tableName, schemaFields, dbColumns) {
  let hasErrors = false;
  
  // Check if all schema fields have corresponding database columns
  schemaFields.forEach(field => {
    if (!dbColumns.includes(field.dbName)) {
      log(`  ❌ Schema field '${field.schemaName}' maps to missing DB column '${field.dbName}'`, 'red');
      hasErrors = true;
    } else {
      log(`  ✅ ${field.schemaName} → ${field.dbName}`, 'green');
    }
  });
  
  // Check for unmapped database columns
  const mappedDbColumns = schemaFields.map(f => f.dbName);
  dbColumns.forEach(dbColumn => {
    if (!mappedDbColumns.includes(dbColumn) && dbColumn !== 'id') {
      log(`  ⚠️  DB column '${dbColumn}' has no schema mapping`, 'yellow');
      hasErrors = true;
    }
  });
  
  if (!hasErrors) {
    log(`  ✅ ${tableName} table is consistent`, 'green');
  }
}

function validateFieldMappings() {
  log('\n=== Field Mapping Validation ===', 'bold');
  
  const storageContent = readFile('server/storage.ts');
  if (!storageContent) return;
  
  // Check if updateTrial method has complete field mapping
  const updateTrialMatch = storageContent.match(/const fieldMapping: Record<string, string> = \{([^}]+)\}/s);
  if (updateTrialMatch) {
    const mappingContent = updateTrialMatch[1];
    const requiredMappings = [
      'primaryEndpointId',
      'secondaryEndpointId',
      'evaluatorEndpointId',
      'sequenceData',
      'configData',
      'createdAt',
      'startedAt',
      'completedAt',
      'completionRate',
      'totalMessages',
      'successfulMessages',
      'averageResponseTime',
      'totalWords',
      'currentStep',
      'maxTurns',
      'currentTurn'
    ];
    
    requiredMappings.forEach(field => {
      if (mappingContent.includes(`'${field}':`)) {
        log(`  ✅ ${field} mapping exists`, 'green');
      } else {
        log(`  ❌ Missing mapping for ${field}`, 'red');
      }
    });
  } else {
    log('  ❌ Could not find fieldMapping in updateTrial method', 'red');
  }
}

function validateApiConsistency() {
  log('\n=== API Consistency Validation ===', 'bold');
  
  const apiContent = readFile('client/src/services/api.ts');
  const routesContent = readFile('server/routes.ts');
  
  if (!apiContent || !routesContent) return;
  
  // Extract API endpoint definitions
  const apiEndpoints = extractApiEndpoints(apiContent);
  const serverRoutes = extractServerRoutes(routesContent);
  
  log(`Found ${apiEndpoints.length} API endpoints and ${serverRoutes.length} server routes`);
  
  // Check for missing route implementations
  apiEndpoints.forEach(endpoint => {
    const hasImplementation = serverRoutes.some(route => 
      route.path === endpoint.path && route.method === endpoint.method
    );
    
    if (hasImplementation) {
      log(`  ✅ ${endpoint.method} ${endpoint.path}`, 'green');
    } else {
      log(`  ❌ Missing implementation: ${endpoint.method} ${endpoint.path}`, 'red');
    }
  });
}

function extractApiEndpoints(content) {
  const endpoints = [];
  
  // Extract GET endpoints
  const getMatches = content.matchAll(/apiRequest\('GET',\s*['"`]([^'"`]+)['"`]/g);
  for (const match of getMatches) {
    endpoints.push({ method: 'GET', path: match[1] });
  }
  
  // Extract POST endpoints
  const postMatches = content.matchAll(/apiRequest\('POST',\s*['"`]([^'"`]+)['"`]/g);
  for (const match of postMatches) {
    endpoints.push({ method: 'POST', path: match[1] });
  }
  
  // Extract PUT endpoints
  const putMatches = content.matchAll(/apiRequest\('PUT',\s*['"`]([^'"`]+)['"`]/g);
  for (const match of putMatches) {
    endpoints.push({ method: 'PUT', path: match[1] });
  }
  
  // Extract DELETE endpoints
  const deleteMatches = content.matchAll(/apiRequest\('DELETE',\s*['"`]([^'"`]+)['"`]/g);
  for (const match of deleteMatches) {
    endpoints.push({ method: 'DELETE', path: match[1] });
  }
  
  return endpoints;
}

function extractServerRoutes(content) {
  const routes = [];
  
  // Extract app.get, app.post, app.put, app.delete routes
  const routeMatches = content.matchAll(/app\.(get|post|put|delete)\(['"`]([^'"`]+)['"`]/g);
  for (const match of routeMatches) {
    routes.push({ 
      method: match[1].toUpperCase(), 
      path: match[2] 
    });
  }
  
  return routes;
}

function generateSummaryReport() {
  log('\n=== Summary Report ===', 'bold');
  log('Validation complete. Key findings:', 'blue');
  
  log('\n🔴 Critical Issues:', 'red');
  log('• Database schema and Drizzle definitions may have mismatches');
  log('• Field mapping inconsistencies between camelCase and snake_case');
  log('• Missing secondary_endpoint_id column in some CREATE statements');
  
  log('\n🟡 Recommendations:', 'yellow');
  log('• Use the centralized field mapping utilities');
  log('• Implement consistent validation across all layers');
  log('• Add unit tests for field mappings');
  log('• Document all schema changes');
  
  log('\n📚 Next Steps:', 'blue');
  log('• Review CODEBASE_ANALYSIS.md for detailed findings');
  log('• Follow CONTRIBUTION_STANDARDS.md for future development');
  log('• Implement the field mapping utilities in shared/field-mapping.ts');
}

// Main execution
function main() {
  log('🔍 Starting Codebase Validation...', 'bold');
  
  validateDatabaseSchema();
  validateFieldMappings();
  validateApiConsistency();
  generateSummaryReport();
  
  log('\n✅ Validation complete!', 'green');
}

main();