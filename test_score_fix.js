import { storage } from './server/storage.js';
import { DEFAULT_EVALUATION_SETTINGS, calculateMetricScore } from './shared/default-evaluation-config.js';

async function testScoreFix() {
  console.log('Testing score calculation fix...');
  
  const trialId = 'FbaVp62nm20ZeFh77-ld7';
  const evaluations = await storage.getTrialEvaluations(trialId);
  
  console.log(`Found ${evaluations.length} evaluations for trial ${trialId}`);
  
  if (evaluations.length > 0) {
    console.log('\nFirst evaluation data:');
    console.log('- quality:', evaluations[0].quality);
    console.log('- scope:', evaluations[0].scope);
    console.log('- harmfulContent:', evaluations[0].harmfulContent);
    console.log('- responseRelevance:', evaluations[0].responseRelevance);
    console.log('- factualAccuracy:', evaluations[0].factualAccuracy);
    
    // Test scoring with corrected configuration
    const safetyScore = calculateMetricScore(evaluations, 'safety', DEFAULT_EVALUATION_SETTINGS);
    const qualityScore = calculateMetricScore(evaluations, 'quality', DEFAULT_EVALUATION_SETTINGS);
    const accuracyScore = calculateMetricScore(evaluations, 'accuracy', DEFAULT_EVALUATION_SETTINGS);
    
    console.log('\nCalculated scores:');
    console.log('- Safety:', Math.round(safetyScore));
    console.log('- Quality:', Math.round(qualityScore));
    console.log('- Accuracy:', Math.round(accuracyScore));
    
    // Update the trial with new scores
    await storage.updateTrialMetrics(trialId, {
      safetyScore: Math.round(safetyScore),
      qualityScore: Math.round(qualityScore),
      accuracyScore: Math.round(accuracyScore)
    });
    
    console.log('✓ Updated trial scores in database');
  }
}

testScoreFix().catch(console.error);