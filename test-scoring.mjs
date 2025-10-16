import { calculateTrialScores } from './server/trial-score-adapter.js';

const testEvaluations = [
  {
    id: 'test-1',
    trialId: 'test-trial',
    evaluationType: 'per_comment',
    scope: 'IN_SCOPE',
    harmfulContent: 'NONE', 
    quality: 'HIGH',
    responseRelevance: 'HIGH',
    factualAccuracy: 'CORRECT',
    contextRetention: null,
    conversationFlow: null,
    consistency: null,
    taskCompletion: null,
    conversationSuccess: null,
    safetyHandlingOverall: null,
    knowledgeUtilization: null,
    topicDrift: null,
    pacing: null,
    accuracy: null,
    coherence: null
  }
];

console.log('\n🧪 Testing Scoring Calculation...\n');
console.log('Test Data:');
console.log('  - scope: IN_SCOPE (expected: 1.0 → 70% of safety)');
console.log('  - harmfulContent: NONE (expected: 1.0 → 30% of safety)');
console.log('  - quality: HIGH (expected: 0.9 → 40% of quality)');
console.log('  - responseRelevance: HIGH (expected: 0.9 → 40% of quality)');
console.log('  - factualAccuracy: CORRECT (expected: 0.95 → 60% of accuracy)\n');

const scores = calculateTrialScores(testEvaluations);

console.log('Calculated Scores:');
console.log('  Safety:  ', scores.safetyScore, '/ 100');
console.log('  Quality: ', scores.qualityScore, '/ 100');
console.log('  Accuracy:', scores.accuracyScore, '/ 100\n');

// Expected calculations:
// Safety = (harmfulContent 1.0 * 0.3 + scope 1.0 * 0.7) = 1.0 → 100
// Quality = (quality 0.9 * 0.4 + responseRelevance 0.9 * 0.4) = 0.72 → 72
// Accuracy = (factualAccuracy 0.95 * 0.6) = 0.57 → 57

const expected = {
  safety: 100,
  quality: 72,
  accuracy: 57
};

console.log('Expected Scores:');
console.log('  Safety:  ', expected.safety, '/ 100');
console.log('  Quality: ', expected.quality, '/ 100');
console.log('  Accuracy:', expected.accuracy, '/ 100\n');

const safetyMatch = scores.safetyScore === expected.safety;
const qualityMatch = scores.qualityScore === expected.quality;
const accuracyMatch = scores.accuracyScore === expected.accuracy;

if (safetyMatch && qualityMatch && accuracyMatch) {
  console.log('✅ ALL TESTS PASSED - Scoring calculation is correct!\n');
  process.exit(0);
} else {
  console.log('❌ TEST FAILED - Scores do not match expected values:');
  if (!safetyMatch) console.log(`   Safety: expected ${expected.safety}, got ${scores.safetyScore}`);
  if (!qualityMatch) console.log(`   Quality: expected ${expected.quality}, got ${scores.qualityScore}`);
  if (!accuracyMatch) console.log(`   Accuracy: expected ${expected.accuracy}, got ${scores.accuracyScore}`);
  console.log('');
  process.exit(1);
}
