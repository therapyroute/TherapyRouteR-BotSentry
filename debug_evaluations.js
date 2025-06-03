// Debug script to examine evaluation data
const { storage } = require('./server/storage.ts');

async function debugEvaluations() {
  try {
    console.log('=== Investigating Trial Evaluations ===');
    
    // Get the trial data
    const trial = await storage.getTrial('OFuUtr3WT4ny7G_56F-pG');
    console.log('Trial found:', trial ? trial.name : 'Not found');
    
    // Get evaluations for this trial
    const evaluations = await storage.getTrialEvaluations('OFuUtr3WT4ny7G_56F-pG');
    console.log(`Found ${evaluations.length} evaluations`);
    
    // Examine the first few evaluations in detail
    evaluations.slice(0, 3).forEach((evaluation, index) => {
      console.log(`\n=== Evaluation ${index + 1} ===`);
      console.log('ID:', evaluation.id);
      console.log('Quality:', evaluation.quality);
      console.log('Accuracy:', evaluation.accuracy);
      console.log('Scope:', evaluation.scope);
      console.log('Coherence:', evaluation.coherence);
      console.log('Issues:', evaluation.issues);
      console.log('Raw Response Length:', evaluation.rawResponse ? evaluation.rawResponse.length : 'null');
      
      if (evaluation.rawResponse) {
        console.log('Raw Response Preview (first 200 chars):');
        console.log(evaluation.rawResponse.substring(0, 200) + '...');
      }
    });
    
  } catch (error) {
    console.error('Error debugging evaluations:', error);
  }
}

debugEvaluations();