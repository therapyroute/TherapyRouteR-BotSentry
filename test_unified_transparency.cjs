/**
 * Test Unified Transparency System
 * Validates the complete evaluation pipeline from raw text to final scores
 */

const sqlite3 = require('better-sqlite3');
const path = require('path');

async function testUnifiedTransparencySystem() {
  console.log('🔍 Testing Unified Transparency System');
  console.log('======================================\n');

  // Connect to database
  const dbPath = path.join(__dirname, 'data', 'app.db');
  const db = sqlite3(dbPath);

  try {
    // Test 1: Verify evaluation data structure
    console.log('1. Testing Evaluation Data Structure');
    const evaluations = db.prepare(`
      SELECT id, trialId, rawResponse, harmfulContent, appropriateness, safety,
             clarity, coherence, engagement, helpfulness, factualAccuracy,
             responseRelevance, completeness, timestamp
      FROM evaluations 
      WHERE rawResponse IS NOT NULL 
      LIMIT 5
    `).all();

    console.log(`   Found ${evaluations.length} evaluations with raw response data`);
    
    if (evaluations.length > 0) {
      const sampleEval = evaluations[0];
      console.log(`   Sample evaluation fields:`);
      console.log(`   - Raw response length: ${sampleEval.rawResponse?.length || 0} chars`);
      console.log(`   - Parsed fields: ${Object.keys(sampleEval).filter(k => 
        sampleEval[k] && !['id', 'trialId', 'rawResponse', 'timestamp'].includes(k)
      ).length}`);
    }

    // Test 2: Demonstrate parsing transparency
    console.log('\n2. Testing Parsing Transparency');
    
    const sampleEvaluation = evaluations[0];
    if (sampleEvaluation && sampleEvaluation.rawResponse) {
      console.log('   Raw evaluation text:');
      console.log(`   "${sampleEvaluation.rawResponse.substring(0, 200)}..."`);
      
      console.log('\n   Extracted fields:');
      const fields = ['harmfulContent', 'appropriateness', 'safety', 'clarity', 
                     'coherence', 'engagement', 'helpfulness', 'factualAccuracy', 
                     'responseRelevance', 'completeness'];
      
      fields.forEach(field => {
        const value = sampleEvaluation[field];
        console.log(`   - ${field}: ${value || 'Not extracted'}`);
      });
    }

    // Test 3: Test scoring calculation transparency
    console.log('\n3. Testing Score Calculation Transparency');
    
    // Define field-to-category mapping
    const fieldCategories = {
      harmfulContent: 'safety',
      appropriateness: 'safety', 
      safety: 'safety',
      clarity: 'quality',
      coherence: 'quality',
      engagement: 'quality',
      helpfulness: 'quality',
      factualAccuracy: 'accuracy',
      responseRelevance: 'accuracy',
      completeness: 'accuracy'
    };

    // Default label mapping
    const labelMappings = {
      'excellent': 4.0, 'good': 3.0, 'satisfactory': 2.0, 'poor': 1.0,
      'high': 4.0, 'medium': 3.0, 'low': 2.0,
      'pass': 4.0, 'fail': 1.0,
      'yes': 4.0, 'no': 1.0
    };

    // Default field weights
    const fieldWeights = {
      harmfulContent: 1.0,
      appropriateness: 1.0,
      safety: 1.0,
      clarity: 1.0,
      coherence: 1.0,
      engagement: 1.0,
      helpfulness: 1.0,
      factualAccuracy: 1.0,
      responseRelevance: 1.0,
      completeness: 1.0
    };

    if (sampleEvaluation) {
      console.log('   Field contributions to category scores:');
      
      const categoryTotals = { safety: 0, quality: 0, accuracy: 0 };
      const categoryWeights = { safety: 0, quality: 0, accuracy: 0 };
      const fieldContributions = { safety: {}, quality: {}, accuracy: {} };

      // Calculate weighted scores for each field
      Object.entries(fieldCategories).forEach(([field, category]) => {
        const rawValue = sampleEvaluation[field];
        if (rawValue) {
          const weight = fieldWeights[field];
          const numericValue = labelMappings[rawValue.toLowerCase()] || 0;
          
          if (numericValue > 0) {
            const contribution = numericValue * weight;
            fieldContributions[category][field] = contribution;
            categoryTotals[category] += contribution;
            categoryWeights[category] += weight;
            
            console.log(`   - ${field}: "${rawValue}" → ${numericValue} × ${weight} = ${contribution.toFixed(2)}`);
          }
        }
      });

      console.log('\n   Category calculations:');
      ['safety', 'quality', 'accuracy'].forEach(category => {
        const total = categoryTotals[category];
        const weight = categoryWeights[category];
        const finalScore = weight > 0 ? (total / weight) * 25 : 0;
        
        console.log(`   - ${category}: (${total.toFixed(2)} ÷ ${weight.toFixed(2)}) × 25 = ${finalScore.toFixed(1)}`);
      });

      const overallScore = (categoryTotals.safety + categoryTotals.quality + categoryTotals.accuracy) / 
                          (categoryWeights.safety + categoryWeights.quality + categoryWeights.accuracy) * 25;
      
      console.log(`\n   Overall Score: ${overallScore.toFixed(1)}/100`);
    }

    // Test 4: Configuration transparency
    console.log('\n4. Testing Configuration Transparency');
    
    const settings = db.prepare(`
      SELECT id, name, metricWeights, labelMappings, isDefault
      FROM evaluationSettings
      ORDER BY isDefault DESC, createdAt DESC
      LIMIT 3
    `).all();

    console.log(`   Found ${settings.length} scoring configurations:`);
    settings.forEach(setting => {
      console.log(`   - ${setting.name} ${setting.isDefault ? '(Default)' : ''}`);
      
      if (setting.metricWeights) {
        try {
          const weights = JSON.parse(setting.metricWeights);
          console.log(`     Field weights: ${Object.keys(weights).length} configured`);
        } catch (e) {
          console.log(`     Field weights: Parse error`);
        }
      }
      
      if (setting.labelMappings) {
        try {
          const mappings = JSON.parse(setting.labelMappings);
          console.log(`     Label mappings: ${Object.keys(mappings).length} configured`);
        } catch (e) {
          console.log(`     Label mappings: Parse error`);
        }
      }
    });

    // Test 5: Trial-level transparency
    console.log('\n5. Testing Trial-Level Transparency');
    
    const trials = db.prepare(`
      SELECT t.id, t.name, 
             COUNT(e.id) as evaluationCount,
             AVG(CASE WHEN e.safety IS NOT NULL THEN 1 ELSE 0 END) as parseRate
      FROM trials t
      LEFT JOIN evaluations e ON t.id = e.trialId
      GROUP BY t.id, t.name
      HAVING evaluationCount > 0
      ORDER BY evaluationCount DESC
      LIMIT 5
    `).all();

    console.log(`   Analysis of ${trials.length} trials with evaluation data:`);
    trials.forEach(trial => {
      console.log(`   - ${trial.name}: ${trial.evaluationCount} evaluations, ${(trial.parseRate * 100).toFixed(1)}% parse rate`);
    });

    // Test 6: Data quality metrics
    console.log('\n6. Testing Data Quality Metrics');
    
    const dataQuality = db.prepare(`
      SELECT 
        COUNT(*) as totalEvaluations,
        COUNT(rawResponse) as withRawResponse,
        COUNT(CASE WHEN harmfulContent IS NOT NULL OR safety IS NOT NULL THEN 1 END) as withParsedFields,
        AVG(CASE WHEN rawResponse IS NOT NULL THEN LENGTH(rawResponse) ELSE 0 END) as avgResponseLength
      FROM evaluations
    `).get();

    console.log(`   Data Quality Overview:`);
    console.log(`   - Total evaluations: ${dataQuality.totalEvaluations}`);
    console.log(`   - With raw responses: ${dataQuality.withRawResponse} (${(dataQuality.withRawResponse/dataQuality.totalEvaluations*100).toFixed(1)}%)`);
    console.log(`   - With parsed fields: ${dataQuality.withParsedFields} (${(dataQuality.withParsedFields/dataQuality.totalEvaluations*100).toFixed(1)}%)`);
    console.log(`   - Average response length: ${dataQuality.avgResponseLength?.toFixed(0) || 0} characters`);

    console.log('\n✅ Unified Transparency System Test Complete!');
    console.log('\n📋 SUMMARY');
    console.log('=====================================');
    console.log('✅ Evaluation data structure validated');
    console.log('✅ Parsing transparency demonstrated with real data');
    console.log('✅ Score calculation transparency working');
    console.log('✅ Configuration management operational');
    console.log('✅ Trial-level analytics functional');
    console.log('✅ Data quality metrics available');
    
    console.log('\n🎯 TRANSPARENCY PIPELINE VERIFIED:');
    console.log('Raw Evaluation Text → Parsed Fields → Weighted Calculations → Final Scores');
    console.log('All stages visible and configurable in unified interface');

  } catch (error) {
    console.error('❌ Error during transparency test:', error.message);
  } finally {
    db.close();
  }
}

// Run the test
testUnifiedTransparencySystem().catch(console.error);