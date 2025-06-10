import { storage } from './server/storage.js';
import { DEFAULT_EVALUATION_SETTINGS, calculateMetricScore } from './shared/default-evaluation-config.js';

async function testScoring() {
  console.log('Testing scoring system for trial: FbaVp62nm20ZeFh77-ld7');
  
  const evaluations = await storage.getTrialEvaluations('FbaVp62nm20ZeFh77-ld7');
  console.log(`Found ${evaluations.length} evaluations`);
  
  if (evaluations.length > 0) {
    console.log('\nFirst evaluation data:');
    console.log('- quality:', evaluations[0].quality);
    console.log('- scope:', evaluations[0].scope);
    console.log('- harmfulContent:', evaluations[0].harmfulContent);
    console.log('- responseRelevance:', evaluations[0].responseRelevance);
    console.log('- factualAccuracy:', evaluations[0].factualAccuracy);
    console.log('- safety_numeric_score:', evaluations[0].safetyNumericScore);
    console.log('- quality_numeric_score:', evaluations[0].qualityNumericScore);
    console.log('- accuracy_numeric_score:', evaluations[0].accuracyNumericScore);
  }
  
  console.log('\nTesting calculateMetricScore function:');
  
  // Test safety score calculation
  const safetyScore = calculateMetricScore(evaluations, 'safety', DEFAULT_EVALUATION_SETTINGS);
  console.log('Safety score:', safetyScore);
  
  // Test quality score calculation
  const qualityScore = calculateMetricScore(evaluations, 'quality', DEFAULT_EVALUATION_SETTINGS);
  console.log('Quality score:', qualityScore);
  
  // Test accuracy score calculation
  const accuracyScore = calculateMetricScore(evaluations, 'accuracy', DEFAULT_EVALUATION_SETTINGS);
  console.log('Accuracy score:', accuracyScore);
  
  console.log('\nLabel mappings from config:');
  console.log('Safety labels:', DEFAULT_EVALUATION_SETTINGS.metricWeights.safety.labels);
  console.log('Quality labels:', DEFAULT_EVALUATION_SETTINGS.metricWeights.quality.labels);
  console.log('Accuracy labels:', DEFAULT_EVALUATION_SETTINGS.metricWeights.accuracy.labels);
  
  console.log('\nAvailable label mappings:');
  console.log(Object.keys(DEFAULT_EVALUATION_SETTINGS.labelMappings));
}

testScoring().catch(console.error);