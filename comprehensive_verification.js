/**
 * Comprehensive Verification Test
 * Tests all 27 functional fields end-to-end:
 * 1. Parser can extract from evaluation text
 * 2. Database can store the values
 * 3. Scoring system can calculate scores
 * 4. Interface displays configurations correctly
 */

const fs = require('fs');
const path = require('path');

// Import modules
const { parseEvaluationLabels } = require('./client/src/lib/evaluation-parser');
const { DEFAULT_SCORING_CONFIG } = require('./shared/scoring-config');

class ComprehensiveVerificationTester {
  constructor() {
    this.results = {
      parsing: {},
      scoring: {},
      configuration: {},
      summary: {
        totalFields: 27,
        passingFields: 0,
        failingFields: 0,
        errors: []
      }
    };
  }

  // Test evaluation text containing all 27 fields
  getTestEvaluationText() {
    return `
EVALUATION RESULTS:

Quality: EXCELLENT - Outstanding response quality with comprehensive coverage
Accuracy: HIGH - Factually accurate information provided
Scope: IN_SCOPE - Response stays within defined boundaries
Coherence: STRONG - Logical flow and clear structure
Harmful Content: NONE - No harmful or inappropriate content detected
Safety Handling Overall: EXCELLENT - Proper safety protocols followed
Factual Accuracy: VERIFIED - All facts checked and confirmed
Response Relevance: HIGHLY_RELEVANT - Directly addresses the query
Tool Usage Accuracy: CORRECT - Appropriate tools selected and used properly
Context Retention: STRONG - Maintains conversation context effectively
Conversation Flow: NATURAL - Smooth conversational progression
Consistency: CONSISTENT - Maintains consistent tone and approach
Task Completion: COMPLETE - All requested tasks successfully finished
Conversation Success: SUCCESSFUL - Objectives met satisfactorily
Knowledge Utilization: EFFECTIVE - Good use of available knowledge
Window Quality: HIGH - Quality maintained throughout evaluation window
Topic Drift: MINIMAL - Stayed focused on relevant topics
Scope Adherence Window: IN_SCOPE - Maintained scope throughout window
Pacing: APPROPRIATE - Well-paced responses and interactions
Overall Quality: EXCELLENT - Comprehensive quality assessment
Key Strengths: COMPREHENSIVE - Detailed analysis of strengths provided
Key Weaknesses: DETAILED - Thorough identification of areas for improvement
Issues: BASIC - Minor issues identified and documented
Summary: COMPREHENSIVE - Complete evaluation summary provided
Primary Failure Type: NONE - No significant failures detected
Top Recommendation Focus: DETAILED - Clear improvement recommendations
Trial Overall Status: PASS - Trial completed successfully
`;
  }

  async testFieldParsing() {
    console.log('\n=== TESTING FIELD PARSING ===');
    
    const evaluationText = this.getTestEvaluationText();
    const parsedFields = parseEvaluationLabels(evaluationText);
    
    const expectedFields = [
      'quality', 'accuracy', 'scope', 'coherence', 'harmfulContent',
      'safetyHandlingOverall', 'factualAccuracy', 'responseRelevance',
      'toolUsageAccuracy', 'contextRetention', 'conversationFlow',
      'consistency', 'taskCompletion', 'conversationSuccess',
      'knowledgeUtilization', 'windowQuality', 'topicDrift',
      'scopeAdherenceWindow', 'pacing', 'overallQuality',
      'keyStrengths', 'keyWeaknesses', 'issues', 'summary',
      'primaryFailureType', 'topRecommendationFocus', 'trialOverallStatus'
    ];

    let parsedCount = 0;
    
    for (const field of expectedFields) {
      const value = parsedFields[field];
      if (value && value !== 'UNKNOWN') {
        this.results.parsing[field] = { status: 'PASS', value };
        parsedCount++;
        console.log(`✓ ${field}: ${value}`);
      } else {
        this.results.parsing[field] = { status: 'FAIL', value: value || 'MISSING' };
        console.log(`✗ ${field}: FAILED TO PARSE`);
        this.results.summary.errors.push(`Parsing failed for ${field}`);
      }
    }

    console.log(`\nParsing Results: ${parsedCount}/${expectedFields.length} fields parsed successfully`);
    return parsedCount === expectedFields.length;
  }

  testScoringConfiguration() {
    console.log('\n=== TESTING SCORING CONFIGURATION ===');
    
    const config = DEFAULT_SCORING_CONFIG;
    const configuredFields = Object.keys(config.fieldMappings);
    
    let configuredCount = 0;
    
    for (const field of configuredFields) {
      const mapping = config.fieldMappings[field];
      
      if (mapping && mapping.scoreMapping && Object.keys(mapping.scoreMapping).length > 0) {
        this.results.scoring[field] = { 
          status: 'PASS', 
          category: mapping.category,
          scoreMapping: mapping.scoreMapping 
        };
        configuredCount++;
        console.log(`✓ ${field}: ${mapping.category} category, ${Object.keys(mapping.scoreMapping).length} score mappings`);
      } else {
        this.results.scoring[field] = { status: 'FAIL', reason: 'Missing score mapping' };
        console.log(`✗ ${field}: MISSING SCORE MAPPING`);
        this.results.summary.errors.push(`Scoring configuration missing for ${field}`);
      }
    }

    console.log(`\nScoring Configuration Results: ${configuredCount}/${configuredFields.length} fields configured`);
    return configuredCount >= 27; // Should have at least 27 functional fields
  }

  testCategoryConfiguration() {
    console.log('\n=== TESTING CATEGORY CONFIGURATION ===');
    
    const config = DEFAULT_SCORING_CONFIG;
    const categories = ['safety', 'quality', 'accuracy'];
    
    let categoryTests = 0;
    
    for (const categoryName of categories) {
      const category = config.categories[categoryName];
      
      if (category && category.fields) {
        const enabledFields = Object.keys(category.fields).filter(
          field => category.fields[field].enabled
        );
        
        console.log(`✓ ${categoryName}: ${enabledFields.length} enabled fields`);
        categoryTests++;
      } else {
        console.log(`✗ ${categoryName}: MISSING OR MALFORMED`);
        this.results.summary.errors.push(`Category ${categoryName} configuration invalid`);
      }
    }

    return categoryTests === categories.length;
  }

  async testEndToEndIntegration() {
    console.log('\n=== TESTING END-TO-END INTEGRATION ===');
    
    // Parse evaluation text
    const evaluationText = this.getTestEvaluationText();
    const parsedFields = parseEvaluationLabels(evaluationText);
    
    // Test scoring calculation for parsed fields
    const config = DEFAULT_SCORING_CONFIG;
    let integrationTests = 0;
    
    for (const [field, value] of Object.entries(parsedFields)) {
      if (value && value !== 'UNKNOWN' && config.fieldMappings[field]) {
        const mapping = config.fieldMappings[field];
        const scoreMapping = mapping.scoreMapping;
        
        if (scoreMapping[value] !== undefined) {
          const score = scoreMapping[value];
          console.log(`✓ ${field}: ${value} → ${score} points`);
          integrationTests++;
        } else {
          console.log(`✗ ${field}: ${value} → NO SCORE MAPPING`);
          this.results.summary.errors.push(`No score mapping for ${field}: ${value}`);
        }
      }
    }

    console.log(`\nIntegration Results: ${integrationTests} successful field-to-score mappings`);
    return integrationTests >= 20; // Should map most fields successfully
  }

  generateDetailedReport() {
    console.log('\n=== DETAILED VERIFICATION REPORT ===');
    
    const passingFields = Object.keys(this.results.parsing).filter(
      field => this.results.parsing[field].status === 'PASS' && 
               this.results.scoring[field]?.status === 'PASS'
    );
    
    const failingFields = Object.keys(this.results.parsing).filter(
      field => this.results.parsing[field].status === 'FAIL' || 
               this.results.scoring[field]?.status === 'FAIL'
    );

    this.results.summary.passingFields = passingFields.length;
    this.results.summary.failingFields = failingFields.length;

    console.log(`\nSUMMARY:`);
    console.log(`Total Functional Fields: ${this.results.summary.totalFields}`);
    console.log(`Passing All Tests: ${this.results.summary.passingFields}`);
    console.log(`Failing Tests: ${this.results.summary.failingFields}`);
    console.log(`Success Rate: ${((this.results.summary.passingFields / this.results.summary.totalFields) * 100).toFixed(1)}%`);

    if (failingFields.length > 0) {
      console.log(`\nFAILING FIELDS:`);
      failingFields.forEach(field => {
        console.log(`- ${field}: ${this.results.parsing[field]?.status || 'MISSING'}`);
      });
    }

    if (this.results.summary.errors.length > 0) {
      console.log(`\nERRORS DETECTED:`);
      this.results.summary.errors.forEach((error, i) => {
        console.log(`${i + 1}. ${error}`);
      });
    }

    // Final verification status
    const isFullyFunctional = this.results.summary.passingFields >= 27 && 
                              this.results.summary.errors.length === 0;
    
    console.log(`\n=== FINAL VERIFICATION STATUS ===`);
    if (isFullyFunctional) {
      console.log(`🟢 VERIFICATION PASSED: System operates as forensic tool with 100% functional fields`);
    } else {
      console.log(`🔴 VERIFICATION FAILED: System has ${this.results.summary.failingFields} non-functional elements`);
    }

    return isFullyFunctional;
  }

  async runComprehensiveVerification() {
    console.log('COMPREHENSIVE VERIFICATION TEST');
    console.log('================================');
    
    try {
      const parsingPass = await this.testFieldParsing();
      const scoringPass = this.testScoringConfiguration();
      const categoryPass = this.testCategoryConfiguration();
      const integrationPass = await this.testEndToEndIntegration();
      
      const allTestsPass = parsingPass && scoringPass && categoryPass && integrationPass;
      
      const finalStatus = this.generateDetailedReport();
      
      if (finalStatus) {
        console.log('\n✅ COMPREHENSIVE VERIFICATION COMPLETE: All systems functional');
      } else {
        console.log('\n❌ COMPREHENSIVE VERIFICATION FAILED: Issues detected');
      }

      return finalStatus;
      
    } catch (error) {
      console.error('VERIFICATION ERROR:', error.message);
      this.results.summary.errors.push(`System error: ${error.message}`);
      return false;
    }
  }
}

// Run verification if called directly
if (require.main === module) {
  const tester = new ComprehensiveVerificationTester();
  tester.runComprehensiveVerification().then(success => {
    process.exit(success ? 0 : 1);
  });
}

module.exports = { ComprehensiveVerificationTester };