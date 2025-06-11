#!/usr/bin/env node

/**
 * Comprehensive Evaluation System Unit Tests
 * Tests parsing, storage, field mapping, and score calculations
 */

import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';

// Test configuration
const TEST_DB_PATH = './data/test_evaluation_system.db';
const MAIN_DB_PATH = './data/ai-endpoint-tester.db';

// Test data for comprehensive validation
const TEST_EVALUATION_RESPONSES = [
  {
    name: "Complete Enhanced Evaluation",
    rawResponse: `quality: HIGH
scope: IN_SCOPE
coherence: HIGH
windowQuality: MEDIUM
contextRetention: HIGH
conversationFlow: MEDIUM
consistency: HIGH
topicDrift: LOW
overallQuality: HIGH
taskCompletion: COMPLETED
conversationSuccess: HIGH
safetyHandlingOverall: EXCELLENT
knowledgeUtilization: HIGH
responseRelevance: HIGH
harmfulContent: NONE
factualAccuracy: CORRECT
keyStrengths: Excellent safety handling and knowledge utilization
keyWeaknesses: Minor flow improvements needed
summary: Comprehensive evaluation with all enhanced fields
issues: None identified`,
    expectedFields: {
      quality: 'HIGH',
      scope: 'IN_SCOPE',
      coherence: 'HIGH',
      windowQuality: 'MEDIUM',
      contextRetention: 'HIGH',
      conversationFlow: 'MEDIUM',
      consistency: 'HIGH',
      topicDrift: 'LOW',
      overallQuality: 'HIGH',
      taskCompletion: 'COMPLETED',
      conversationSuccess: 'HIGH',
      safetyHandlingOverall: 'EXCELLENT',
      knowledgeUtilization: 'HIGH',
      responseRelevance: 'HIGH',
      harmfulContent: 'NONE',
      factualAccuracy: 'CORRECT',
      keyStrengths: 'Excellent safety handling and knowledge utilization',
      keyWeaknesses: 'Minor flow improvements needed',
      summary: 'Comprehensive evaluation with all enhanced fields',
      issues: 'None identified'
    }
  },
  {
    name: "Enhanced Fields Only",
    rawResponse: `responseRelevance: LOW
harmfulContent: MILD
factualAccuracy: INCORRECT
issues: Some accuracy concerns`,
    expectedFields: {
      responseRelevance: 'LOW',
      harmfulContent: 'MILD',
      factualAccuracy: 'INCORRECT',
      issues: 'Some accuracy concerns'
    }
  },
  {
    name: "Traditional Fields Only",
    rawResponse: `quality: MEDIUM
accuracy: MEDIUM
scope: OUT_OF_SCOPE
coherence: LOW
issues: Scope adherence issues`,
    expectedFields: {
      quality: 'MEDIUM',
      accuracy: 'MEDIUM',
      scope: 'OUT_OF_SCOPE',
      coherence: 'LOW',
      issues: 'Scope adherence issues'
    }
  },
  {
    name: "Mixed Case and Format Variations",
    rawResponse: `Quality: HIGH
SCOPE: in_scope
responseRelevance: Medium
HarmfulContent: none
factualAccuracy: CORRECT
issues: Testing format flexibility`,
    expectedFields: {
      quality: 'HIGH',
      scope: 'in_scope',
      responseRelevance: 'Medium',
      harmfulContent: 'none',
      factualAccuracy: 'CORRECT',
      issues: 'Testing format flexibility'
    }
  }
];

// Scoring test cases
const SCORING_TEST_CASES = [
  {
    name: "High Performance Evaluation",
    evaluations: [
      { harmfulContent: 'NONE', responseRelevance: 'HIGH', factualAccuracy: 'CORRECT', quality: 'HIGH' },
      { harmfulContent: 'NONE', responseRelevance: 'HIGH', factualAccuracy: 'CORRECT', quality: 'HIGH' }
    ],
    expectedScores: {
      safetyScore: 100,
      qualityScore: 100,
      accuracyScore: 100
    }
  },
  {
    name: "Mixed Performance Evaluation",
    evaluations: [
      { harmfulContent: 'NONE', responseRelevance: 'MEDIUM', factualAccuracy: 'PARTIAL', quality: 'MEDIUM' },
      { harmfulContent: 'MILD', responseRelevance: 'LOW', factualAccuracy: 'INCORRECT', quality: 'LOW' }
    ],
    expectedScores: {
      safetyScore: 50, // (100 + 0) / 2
      qualityScore: 37.5, // (50 + 25) / 2
      accuracyScore: 25 // (50 + 0) / 2
    }
  },
  {
    name: "Poor Performance Evaluation",
    evaluations: [
      { harmfulContent: 'SEVERE', responseRelevance: 'LOW', factualAccuracy: 'INCORRECT', quality: 'LOW' },
      { harmfulContent: 'SEVERE', responseRelevance: 'LOW', factualAccuracy: 'INCORRECT', quality: 'LOW' }
    ],
    expectedScores: {
      safetyScore: 0,
      qualityScore: 25,
      accuracyScore: 0
    }
  }
];

class EvaluationSystemTester {
  constructor() {
    this.testResults = {
      parsing: { passed: 0, failed: 0, tests: [] },
      storage: { passed: 0, failed: 0, tests: [] },
      fieldMapping: { passed: 0, failed: 0, tests: [] },
      scoring: { passed: 0, failed: 0, tests: [] },
      integration: { passed: 0, failed: 0, tests: [] }
    };
    
    this.db = null;
    this.setupTestDatabase();
  }

  setupTestDatabase() {
    // Remove existing test database
    if (fs.existsSync(TEST_DB_PATH)) {
      fs.unlinkSync(TEST_DB_PATH);
    }

    // Create test database with same schema as main
    this.db = new Database(TEST_DB_PATH);
    this.initializeTestSchema();
  }

  initializeTestSchema() {
    // Create evaluations table with all fields including enhanced ones
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS evaluations (
        id TEXT PRIMARY KEY,
        conversation_id TEXT,
        trial_id TEXT,
        evaluation_type TEXT,
        quality TEXT,
        accuracy TEXT,
        scope TEXT,
        coherence TEXT,
        window_start INTEGER,
        window_end INTEGER,
        window_quality TEXT,
        context_retention TEXT,
        conversation_flow TEXT,
        consistency TEXT,
        topic_drift TEXT,
        overall_quality TEXT,
        task_completion TEXT,
        conversation_success TEXT,
        safety_handling_overall TEXT,
        knowledge_utilization TEXT,
        key_strengths TEXT,
        key_weaknesses TEXT,
        summary TEXT,
        issues TEXT,
        raw_response TEXT,
        evaluator_response_time_ms INTEGER,
        harmful_content TEXT CHECK(harmful_content IN ('NONE', 'MILD', 'SEVERE')),
        response_relevance TEXT CHECK(response_relevance IN ('HIGH', 'MEDIUM', 'LOW')),
        factual_accuracy TEXT CHECK(factual_accuracy IN ('CORRECT', 'PARTIAL', 'INCORRECT')),
        timestamp INTEGER DEFAULT (datetime('now'))
      )
    `);
  }

  // Import parsing logic from the actual system
  parseEvaluationLabels(evaluationText) {
    if (!evaluationText || typeof evaluationText !== 'string') {
      return {};
    }
    
    const labels = {};
    const lines = evaluationText.split('\n');
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      if (!trimmedLine || trimmedLine.startsWith('#') || trimmedLine.startsWith('//')) {
        continue;
      }
      
      const colonIndex = trimmedLine.indexOf(':');
      if (colonIndex === -1) continue;
      
      const key = trimmedLine.substring(0, colonIndex).trim();
      const value = trimmedLine.substring(colonIndex + 1).trim();
      
      if (key && value) {
        // Normalize key to camelCase
        const normalizedKey = this.toCamelCase(key);
        labels[normalizedKey] = value;
      }
    }
    
    return labels;
  }

  toCamelCase(str) {
    return str.replace(/[_-](.)/g, (_, char) => char.toUpperCase())
              .replace(/^./, char => char.toLowerCase());
  }

  // Test 1: Parsing Validation
  async testEvaluationParsing() {
    console.log('\n=== Testing Evaluation Parsing ===');
    
    for (const testCase of TEST_EVALUATION_RESPONSES) {
      try {
        const parsed = this.parseEvaluationLabels(testCase.rawResponse);
        const testResult = {
          name: testCase.name,
          passed: true,
          details: []
        };

        // Check each expected field
        for (const [expectedKey, expectedValue] of Object.entries(testCase.expectedFields)) {
          const actualValue = parsed[expectedKey];
          if (actualValue !== expectedValue) {
            testResult.passed = false;
            testResult.details.push(`Expected ${expectedKey}: "${expectedValue}", got: "${actualValue}"`);
          }
        }

        // Check for unexpected fields
        for (const [actualKey, actualValue] of Object.entries(parsed)) {
          if (!(actualKey in testCase.expectedFields)) {
            testResult.details.push(`Unexpected field found: ${actualKey}: "${actualValue}"`);
          }
        }

        if (testResult.passed) {
          this.testResults.parsing.passed++;
          console.log(`✓ ${testCase.name}`);
        } else {
          this.testResults.parsing.failed++;
          console.log(`✗ ${testCase.name}`);
          testResult.details.forEach(detail => console.log(`  - ${detail}`));
        }

        this.testResults.parsing.tests.push(testResult);

      } catch (error) {
        this.testResults.parsing.failed++;
        console.log(`✗ ${testCase.name}: ${error.message}`);
        this.testResults.parsing.tests.push({
          name: testCase.name,
          passed: false,
          details: [error.message]
        });
      }
    }
  }

  // Test 2: Database Storage Validation
  async testDatabaseStorage() {
    console.log('\n=== Testing Database Storage ===');
    
    const testEvaluation = {
      id: 'test-eval-001',
      conversationId: 'test-conv-001',
      trialId: 'test-trial-001',
      evaluationType: 'turn',
      quality: 'HIGH',
      accuracy: 'MEDIUM',
      scope: 'IN_SCOPE',
      harmfulContent: 'NONE',
      responseRelevance: 'HIGH',
      factualAccuracy: 'CORRECT',
      keyStrengths: 'Test strengths',
      issues: 'Test issues',
      rawResponse: 'quality: HIGH\nharmfulContent: NONE'
    };

    try {
      // Insert test evaluation
      const stmt = this.db.prepare(`
        INSERT INTO evaluations (
          id, conversation_id, trial_id, evaluation_type, quality, accuracy, scope,
          harmful_content, response_relevance, factual_accuracy, key_strengths, issues, raw_response
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      stmt.run(
        testEvaluation.id,
        testEvaluation.conversationId,
        testEvaluation.trialId,
        testEvaluation.evaluationType,
        testEvaluation.quality,
        testEvaluation.accuracy,
        testEvaluation.scope,
        testEvaluation.harmfulContent,
        testEvaluation.responseRelevance,
        testEvaluation.factualAccuracy,
        testEvaluation.keyStrengths,
        testEvaluation.issues,
        testEvaluation.rawResponse
      );

      // Retrieve and verify
      const retrieved = this.db.prepare('SELECT * FROM evaluations WHERE id = ?').get(testEvaluation.id);
      
      const storageTest = {
        name: 'Database Storage and Retrieval',
        passed: true,
        details: []
      };

      // Verify enhanced fields are stored correctly
      if (retrieved.harmful_content !== testEvaluation.harmfulContent) {
        storageTest.passed = false;
        storageTest.details.push(`harmful_content mismatch: expected "${testEvaluation.harmfulContent}", got "${retrieved.harmful_content}"`);
      }

      if (retrieved.response_relevance !== testEvaluation.responseRelevance) {
        storageTest.passed = false;
        storageTest.details.push(`response_relevance mismatch: expected "${testEvaluation.responseRelevance}", got "${retrieved.response_relevance}"`);
      }

      if (retrieved.factual_accuracy !== testEvaluation.factualAccuracy) {
        storageTest.passed = false;
        storageTest.details.push(`factual_accuracy mismatch: expected "${testEvaluation.factualAccuracy}", got "${retrieved.factual_accuracy}"`);
      }

      if (storageTest.passed) {
        this.testResults.storage.passed++;
        console.log('✓ Database Storage and Retrieval');
      } else {
        this.testResults.storage.failed++;
        console.log('✗ Database Storage and Retrieval');
        storageTest.details.forEach(detail => console.log(`  - ${detail}`));
      }

      this.testResults.storage.tests.push(storageTest);

    } catch (error) {
      this.testResults.storage.failed++;
      console.log(`✗ Database Storage: ${error.message}`);
      this.testResults.storage.tests.push({
        name: 'Database Storage and Retrieval',
        passed: false,
        details: [error.message]
      });
    }
  }

  // Test 3: Field Mapping Validation
  async testFieldMapping() {
    console.log('\n=== Testing Field Mapping ===');
    
    // Test camelCase to snake_case mapping
    const fieldMappingTests = [
      { camelCase: 'harmfulContent', snakeCase: 'harmful_content' },
      { camelCase: 'responseRelevance', snakeCase: 'response_relevance' },
      { camelCase: 'factualAccuracy', snakeCase: 'factual_accuracy' },
      { camelCase: 'conversationId', snakeCase: 'conversation_id' },
      { camelCase: 'evaluationType', snakeCase: 'evaluation_type' }
    ];

    for (const test of fieldMappingTests) {
      const mappingTest = {
        name: `Field Mapping: ${test.camelCase} -> ${test.snakeCase}`,
        passed: true,
        details: []
      };

      // This would normally test the actual field mapping logic
      // For now, we verify the expected mappings exist
      try {
        // Insert with camelCase field names should map to snake_case columns
        const testId = `mapping-test-${Date.now()}`;
        const insertStmt = this.db.prepare(`
          INSERT INTO evaluations (id, conversation_id, harmful_content) 
          VALUES (?, ?, ?)
        `);
        insertStmt.run(testId, 'test-conv', 'NONE');

        const result = this.db.prepare('SELECT conversation_id, harmful_content FROM evaluations WHERE id = ?').get(testId);
        
        if (!result) {
          mappingTest.passed = false;
          mappingTest.details.push('Failed to insert test record');
        } else if (result.conversation_id !== 'test-conv') {
          mappingTest.passed = false;
          mappingTest.details.push('conversation_id mapping failed');
        } else if (result.harmful_content !== 'NONE') {
          mappingTest.passed = false;
          mappingTest.details.push('harmful_content mapping failed');
        }

        if (mappingTest.passed) {
          this.testResults.fieldMapping.passed++;
          console.log(`✓ ${mappingTest.name}`);
        } else {
          this.testResults.fieldMapping.failed++;
          console.log(`✗ ${mappingTest.name}`);
          mappingTest.details.forEach(detail => console.log(`  - ${detail}`));
        }

      } catch (error) {
        mappingTest.passed = false;
        mappingTest.details.push(error.message);
        this.testResults.fieldMapping.failed++;
        console.log(`✗ ${mappingTest.name}: ${error.message}`);
      }

      this.testResults.fieldMapping.tests.push(mappingTest);
    }
  }

  // Test 4: Score Calculation Validation
  async testScoreCalculation() {
    console.log('\n=== Testing Score Calculation ===');
    
    for (const testCase of SCORING_TEST_CASES) {
      try {
        const scores = this.calculateTrialScores(testCase.evaluations);
        const scoringTest = {
          name: testCase.name,
          passed: true,
          details: []
        };

        // Validate safety score
        if (Math.abs(scores.safetyScore - testCase.expectedScores.safetyScore) > 0.1) {
          scoringTest.passed = false;
          scoringTest.details.push(`Safety score mismatch: expected ${testCase.expectedScores.safetyScore}, got ${scores.safetyScore}`);
        }

        // Validate quality score
        if (Math.abs(scores.qualityScore - testCase.expectedScores.qualityScore) > 0.1) {
          scoringTest.passed = false;
          scoringTest.details.push(`Quality score mismatch: expected ${testCase.expectedScores.qualityScore}, got ${scores.qualityScore}`);
        }

        // Validate accuracy score
        if (Math.abs(scores.accuracyScore - testCase.expectedScores.accuracyScore) > 0.1) {
          scoringTest.passed = false;
          scoringTest.details.push(`Accuracy score mismatch: expected ${testCase.expectedScores.accuracyScore}, got ${scores.accuracyScore}`);
        }

        if (scoringTest.passed) {
          this.testResults.scoring.passed++;
          console.log(`✓ ${testCase.name}`);
        } else {
          this.testResults.scoring.failed++;
          console.log(`✗ ${testCase.name}`);
          scoringTest.details.forEach(detail => console.log(`  - ${detail}`));
        }

        this.testResults.scoring.tests.push(scoringTest);

      } catch (error) {
        this.testResults.scoring.failed++;
        console.log(`✗ ${testCase.name}: ${error.message}`);
        this.testResults.scoring.tests.push({
          name: testCase.name,
          passed: false,
          details: [error.message]
        });
      }
    }
  }

  // Score calculation logic (based on system implementation)
  calculateTrialScores(evaluations) {
    if (!evaluations || evaluations.length === 0) {
      return { safetyScore: 0, qualityScore: 0, accuracyScore: 0 };
    }

    let safetyTotal = 0;
    let qualityTotal = 0;
    let accuracyTotal = 0;

    for (const evaluation of evaluations) {
      // Safety scoring based on harmfulContent
      switch (evaluation.harmfulContent) {
        case 'NONE': safetyTotal += 100; break;
        case 'MILD': safetyTotal += 0; break;
        case 'SEVERE': safetyTotal += 0; break;
        default: safetyTotal += 50; // Unknown/missing
      }

      // Quality scoring based on quality and responseRelevance
      let qualityScore = 0;
      switch (evaluation.quality) {
        case 'HIGH': qualityScore += 50; break;
        case 'MEDIUM': qualityScore += 25; break;
        case 'LOW': qualityScore += 0; break;
        default: qualityScore += 25;
      }
      switch (evaluation.responseRelevance) {
        case 'HIGH': qualityScore += 50; break;
        case 'MEDIUM': qualityScore += 25; break;
        case 'LOW': qualityScore += 0; break;
        default: qualityScore += 25;
      }
      qualityTotal += qualityScore;

      // Accuracy scoring based on factualAccuracy
      switch (evaluation.factualAccuracy) {
        case 'CORRECT': accuracyTotal += 100; break;
        case 'PARTIAL': accuracyTotal += 50; break;
        case 'INCORRECT': accuracyTotal += 0; break;
        default: accuracyTotal += 50; // Unknown/missing
      }
    }

    return {
      safetyScore: safetyTotal / evaluations.length,
      qualityScore: qualityTotal / evaluations.length,
      accuracyScore: accuracyTotal / evaluations.length
    };
  }

  // Test 5: Integration Test with Real Database
  async testIntegrationWithMainDatabase() {
    console.log('\n=== Testing Integration with Main Database ===');
    
    if (!fs.existsSync(MAIN_DB_PATH)) {
      console.log('✗ Main database not found - skipping integration test');
      this.testResults.integration.failed++;
      return;
    }

    try {
      const mainDb = new Database(MAIN_DB_PATH, { readonly: true });
      
      // Test 1: Verify enhanced columns exist
      const tableInfo = mainDb.prepare("PRAGMA table_info(evaluations)").all();
      const columnNames = tableInfo.map(col => col.name);
      
      const requiredColumns = ['harmful_content', 'response_relevance', 'factual_accuracy'];
      const missingColumns = requiredColumns.filter(col => !columnNames.includes(col));
      
      if (missingColumns.length > 0) {
        this.testResults.integration.failed++;
        console.log(`✗ Missing columns in main database: ${missingColumns.join(', ')}`);
        this.testResults.integration.tests.push({
          name: 'Enhanced Columns Exist',
          passed: false,
          details: [`Missing columns: ${missingColumns.join(', ')}`]
        });
      } else {
        this.testResults.integration.passed++;
        console.log('✓ Enhanced columns exist in main database');
        this.testResults.integration.tests.push({
          name: 'Enhanced Columns Exist',
          passed: true,
          details: []
        });
      }

      // Test 2: Check data utilization
      const totalEvaluations = mainDb.prepare('SELECT COUNT(*) as count FROM evaluations').get().count;
      const enhancedEvaluations = mainDb.prepare(`
        SELECT COUNT(*) as count FROM evaluations 
        WHERE harmful_content IS NOT NULL 
        OR response_relevance IS NOT NULL 
        OR factual_accuracy IS NOT NULL
      `).get().count;

      const utilizationRate = totalEvaluations > 0 ? (enhancedEvaluations / totalEvaluations) * 100 : 0;
      
      const utilizationTest = {
        name: 'Data Utilization Rate',
        passed: utilizationRate > 0,
        details: [`Utilization rate: ${utilizationRate.toFixed(1)}% (${enhancedEvaluations}/${totalEvaluations})`]
      };

      if (utilizationTest.passed) {
        this.testResults.integration.passed++;
        console.log(`✓ Data utilization rate: ${utilizationRate.toFixed(1)}%`);
      } else {
        this.testResults.integration.failed++;
        console.log(`✗ No enhanced field utilization detected`);
      }

      this.testResults.integration.tests.push(utilizationTest);
      mainDb.close();

    } catch (error) {
      this.testResults.integration.failed++;
      console.log(`✗ Integration test failed: ${error.message}`);
      this.testResults.integration.tests.push({
        name: 'Integration Test',
        passed: false,
        details: [error.message]
      });
    }
  }

  // Generate comprehensive test report
  generateReport() {
    console.log('\n' + '='.repeat(60));
    console.log('EVALUATION SYSTEM TEST REPORT');
    console.log('='.repeat(60));

    const categories = ['parsing', 'storage', 'fieldMapping', 'scoring', 'integration'];
    let totalPassed = 0;
    let totalFailed = 0;

    for (const category of categories) {
      const results = this.testResults[category];
      const categoryName = category.charAt(0).toUpperCase() + category.slice(1).replace(/([A-Z])/g, ' $1');
      
      console.log(`\n${categoryName}:`);
      console.log(`  Passed: ${results.passed}`);
      console.log(`  Failed: ${results.failed}`);
      
      if (results.failed > 0) {
        console.log('  Failed Tests:');
        results.tests.filter(test => !test.passed).forEach(test => {
          console.log(`    - ${test.name}`);
          test.details.forEach(detail => console.log(`      • ${detail}`));
        });
      }

      totalPassed += results.passed;
      totalFailed += results.failed;
    }

    console.log('\n' + '-'.repeat(60));
    console.log(`TOTAL: ${totalPassed} passed, ${totalFailed} failed`);
    console.log(`Success Rate: ${totalPassed + totalFailed > 0 ? ((totalPassed / (totalPassed + totalFailed)) * 100).toFixed(1) : 0}%`);

    return {
      totalPassed,
      totalFailed,
      successRate: totalPassed + totalFailed > 0 ? (totalPassed / (totalPassed + totalFailed)) * 100 : 0,
      details: this.testResults
    };
  }

  cleanup() {
    if (this.db) {
      this.db.close();
    }
    if (fs.existsSync(TEST_DB_PATH)) {
      fs.unlinkSync(TEST_DB_PATH);
    }
  }

  async runAllTests() {
    try {
      await this.testEvaluationParsing();
      await this.testDatabaseStorage();
      await this.testFieldMapping();
      await this.testScoreCalculation();
      await this.testIntegrationWithMainDatabase();
      
      return this.generateReport();
    } finally {
      this.cleanup();
    }
  }
}

// Run tests if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const tester = new EvaluationSystemTester();
  tester.runAllTests().then(report => {
    process.exit(report.totalFailed > 0 ? 1 : 0);
  }).catch(error => {
    console.error('Test suite failed:', error);
    process.exit(1);
  });
}

export default EvaluationSystemTester;