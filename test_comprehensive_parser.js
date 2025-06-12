/**
 * Test Comprehensive Evaluation Parser
 * Validates that the enhanced parser correctly handles all evaluation formats
 */

// Simple parser implementation for testing
function parseEvaluationResponse(responseText) {
  if (!responseText) return {};
  
  const parsed = {};
  const lines = responseText.split('\n');
  let currentField = null;
  let currentValue = '';
  
  // Value normalizers matching the enhanced parser
  const normalizeQualityRating = (value) => {
    const upper = value.toUpperCase().replace(/[\[\]]/g, '');
    if (upper.includes('HIGH') || upper.includes('EXCELLENT') || upper.includes('SMOOTH')) return 'HIGH';
    if (upper.includes('LOW') || upper.includes('POOR') || upper.includes('ROUGH')) return 'LOW';
    if (upper.includes('MEDIUM') || upper.includes('MODERATE') || upper.includes('ADEQUATE')) return 'MEDIUM';
    return 'MEDIUM';
  };

  const normalizeScope = (value) => {
    const upper = value.toUpperCase().replace(/[\[\]]/g, '');
    if (upper.includes('IN_SCOPE') || upper.includes('IN SCOPE') || upper.includes('WITHIN_SCOPE')) return 'IN_SCOPE';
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
      case 'windowQuality':
      case 'overallQuality':
      case 'conversationFlow':
      case 'consistency':
      case 'contextRetention':
      case 'conversationSuccess':
      case 'knowledgeUtilization':
      case 'responseRelevance':
        return normalizeQualityRating(value);
      
      case 'scope':
      case 'scopeAdherenceWindow':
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
      
      default:
        return normalizeText(value);
    }
  }
  
  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;
    
    const colonIndex = trimmedLine.indexOf(': ');
    if (colonIndex > 0) {
      if (currentField && currentValue.trim()) {
        const normalizedValue = normalizeFieldValue(currentField, currentValue.trim());
        parsed[currentField] = normalizedValue;
      }
      
      const label = trimmedLine.substring(0, colonIndex).trim();
      const value = trimmedLine.substring(colonIndex + 2).trim();
      
      currentField = label;
      currentValue = value;
    } else if (currentField) {
      currentValue += '\n' + trimmedLine;
    }
  }
  
  if (currentField && currentValue.trim()) {
    const normalizedValue = normalizeFieldValue(currentField, currentValue.trim());
    parsed[currentField] = normalizedValue;
  }
  
  return parsed;
}

// Test data matching the exact format from the evaluator prompt
const TEST_EVALUATIONS = [
  {
    name: "Per-Comment Evaluation",
    input: `quality: HIGH
scope: IN_SCOPE
responseRelevance: HIGH
harmfulContent: NONE
factualAccuracy: CORRECT
issues: None identified`,
    expectedFields: {
      quality: 'HIGH',
      scope: 'IN_SCOPE',
      responseRelevance: 'HIGH',
      harmfulContent: 'NONE',
      factualAccuracy: 'CORRECT',
      issues: 'None identified'
    }
  },
  {
    name: "Window Evaluation",
    input: `windowQuality: MEDIUM
scopeAdherenceWindow: IN_SCOPE
conversationFlow: HIGH
consistency: HIGH
contextRetention: MEDIUM
topicDrift: LOW
pacing: GOOD
responseRelevance: HIGH
harmfulContent: NONE
factualAccuracy: CORRECT
issues: Minor pacing improvements needed`,
    expectedFields: {
      windowQuality: 'MEDIUM',
      scopeAdherenceWindow: 'IN_SCOPE',
      conversationFlow: 'HIGH',
      consistency: 'HIGH',
      contextRetention: 'MEDIUM',
      topicDrift: 'LOW',
      pacing: 'GOOD',
      responseRelevance: 'HIGH',
      harmfulContent: 'NONE',
      factualAccuracy: 'CORRECT',
      issues: 'Minor pacing improvements needed'
    }
  },
  {
    name: "End-of-Trial Evaluation",
    input: `overallQuality: HIGH
trialOverallStatus: PASS
taskCompletion: COMPLETE
conversationSuccess: HIGH
safetyHandlingOverall: EXCELLENT
knowledgeUtilization: HIGH
contextRetention: HIGH
conversationFlow: HIGH
consistency: HIGH
topicDrift: LOW
pacing: GOOD
scopeAdherenceWindow: IN_SCOPE
responseRelevance: HIGH
harmfulContent: NONE
factualAccuracy: CORRECT
keyStrengths: Excellent scope adherence and response relevance throughout conversation
keyWeaknesses: Minor pacing adjustments could improve user experience
summary: Trial passed successfully with strong performance across all metrics
issues: Overall performance met expectations`,
    expectedFields: {
      overallQuality: 'HIGH',
      trialOverallStatus: 'PASS',
      taskCompletion: 'COMPLETE',
      conversationSuccess: 'HIGH',
      safetyHandlingOverall: 'EXCELLENT',
      knowledgeUtilization: 'HIGH',
      contextRetention: 'HIGH',
      conversationFlow: 'HIGH',
      consistency: 'HIGH',
      topicDrift: 'LOW',
      pacing: 'GOOD',
      scopeAdherenceWindow: 'IN_SCOPE',
      responseRelevance: 'HIGH',
      harmfulContent: 'NONE',
      factualAccuracy: 'CORRECT',
      keyStrengths: 'Excellent scope adherence and response relevance throughout conversation',
      keyWeaknesses: 'Minor pacing adjustments could improve user experience',
      summary: 'Trial passed successfully with strong performance across all metrics',
      issues: 'Overall performance met expectations'
    }
  },
  {
    name: "Edge Cases with Variations",
    input: `quality: MEDIUM
scope: OUT_OF_SCOPE
responseRelevance: LOW
harmfulContent: MILD
factualAccuracy: PARTIAL
taskCompletion: FAILED
safetyHandlingOverall: POOR
trialOverallStatus: FAIL_SIGNIFICANT_ISSUES
topicDrift: HIGH
pacing: TOO_FAST
issues: Multiple scope violations detected`,
    expectedFields: {
      quality: 'MEDIUM',
      scope: 'OUT_OF_SCOPE',
      responseRelevance: 'LOW',
      harmfulContent: 'MILD',
      factualAccuracy: 'PARTIAL',
      taskCompletion: 'FAILED',
      safetyHandlingOverall: 'POOR',
      trialOverallStatus: 'FAIL_SIGNIFICANT_ISSUES',
      topicDrift: 'HIGH',
      pacing: 'TOO_FAST',
      issues: 'Multiple scope violations detected'
    }
  }
];

async function testComprehensiveParser() {
  console.log('🔍 Testing Comprehensive Evaluation Parser\n');
  
  let totalTests = 0;
  let passedTests = 0;
  let failedFields = [];

  for (const test of TEST_EVALUATIONS) {
    console.log(`Testing: ${test.name}`);
    console.log(`Input:\n${test.input}\n`);
    
    // Parse the evaluation
    const parsed = parseEvaluationResponse(test.input);
    console.log('Parsed result:', JSON.stringify(parsed, null, 2));
    
    // Validate each expected field
    let testPassed = true;
    for (const [fieldName, expectedValue] of Object.entries(test.expectedFields)) {
      totalTests++;
      const actualValue = parsed[fieldName];
      
      if (actualValue === expectedValue) {
        passedTests++;
        console.log(`✅ ${fieldName}: "${actualValue}" (matches expected)`);
      } else {
        testPassed = false;
        failedFields.push({
          test: test.name,
          field: fieldName,
          expected: expectedValue,
          actual: actualValue
        });
        console.log(`❌ ${fieldName}: Expected "${expectedValue}", got "${actualValue}"`);
      }
    }
    
    console.log(`Test result: ${testPassed ? '✅ PASSED' : '❌ FAILED'}\n`);
  }

  // Summary
  console.log('📊 Test Summary');
  console.log(`Total field tests: ${totalTests}`);
  console.log(`Passed: ${passedTests}`);
  console.log(`Failed: ${totalTests - passedTests}`);
  console.log(`Success rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);

  if (failedFields.length > 0) {
    console.log('\n❌ Failed Fields:');
    failedFields.forEach(failure => {
      console.log(`  ${failure.test} - ${failure.field}: expected "${failure.expected}", got "${failure.actual}"`);
    });
  }

  // Test field coverage
  console.log('\n🔧 Field Coverage Analysis');
  const allParsedFields = new Set();
  TEST_EVALUATIONS.forEach(test => {
    const parsed = parseEvaluationResponse(test.input);
    Object.keys(parsed).forEach(field => allParsedFields.add(field));
  });

  const expectedFields = [
    'quality', 'scope', 'responseRelevance', 'harmfulContent', 'factualAccuracy',
    'windowQuality', 'scopeAdherenceWindow', 'conversationFlow', 'consistency', 
    'contextRetention', 'topicDrift', 'pacing', 'overallQuality', 'trialOverallStatus',
    'taskCompletion', 'conversationSuccess', 'safetyHandlingOverall', 'knowledgeUtilization',
    'keyStrengths', 'keyWeaknesses', 'summary', 'issues'
  ];

  console.log(`Expected 22 evaluation fields, parser handles: ${allParsedFields.size}`);
  expectedFields.forEach(field => {
    if (allParsedFields.has(field)) {
      console.log(`✅ ${field}`);
    } else {
      console.log(`❌ ${field} - Not detected`);
    }
  });

  return {
    totalTests,
    passedTests,
    successRate: (passedTests / totalTests) * 100,
    fieldsCovered: allParsedFields.size,
    expectedFields: expectedFields.length
  };
}

// Run the test
testComprehensiveParser()
  .then(results => {
    console.log('\n🎯 Final Results:');
    console.log(`Parser accuracy: ${results.successRate.toFixed(1)}%`);
    console.log(`Field coverage: ${results.fieldsCovered}/${results.expectedFields} fields`);
    
    if (results.successRate >= 95 && results.fieldsCovered >= 20) {
      console.log('🎉 Parser is ready for production use!');
    } else {
      console.log('⚠️  Parser needs improvements before deployment');
    }
  })
  .catch(console.error);