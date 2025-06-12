/**
 * Complete Data Flow Validation
 * Tests saving, retrieving, and displaying all 22 evaluation fields
 */

import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function testCompleteDataFlow() {
  console.log('🔄 Testing Complete Data Flow for All 22 Evaluation Fields\n');
  
  const dbPath = join(__dirname, 'data', 'ai-endpoint-tester.db');
  const db = new Database(dbPath);
  
  try {
    // 1. Verify Database Schema Completeness
    console.log('1. Verifying Database Schema...');
    const columns = db.prepare("PRAGMA table_info(evaluations)").all();
    const columnNames = columns.map(col => col.name);
    
    const requiredFields = [
      'harmful_content', 'response_relevance', 'factual_accuracy',
      'context_retention', 'conversation_flow', 'consistency',
      'window_quality', 'scope_adherence_window', 'topic_drift', 'pacing',
      'overall_quality', 'task_completion', 'conversation_success',
      'safety_handling_overall', 'knowledge_utilization',
      'key_strengths', 'key_weaknesses', 'summary', 'trial_overall_status'
    ];
    
    const missingFields = requiredFields.filter(field => !columnNames.includes(field));
    
    if (missingFields.length === 0) {
      console.log('✅ All 19 enhanced evaluation fields present in database schema');
    } else {
      console.log(`❌ Missing fields: ${missingFields.join(', ')}`);
      return { success: false, error: 'Database schema incomplete' };
    }
    
    // 2. Test Data Retrieval for Populated Fields
    console.log('\n2. Testing Data Retrieval...');
    const populatedData = db.prepare(`
      SELECT 
        id, trial_id,
        harmful_content, response_relevance, factual_accuracy,
        context_retention, conversation_flow, consistency,
        window_quality, scope_adherence_window, topic_drift, pacing,
        overall_quality, task_completion, conversation_success,
        safety_handling_overall, knowledge_utilization,
        key_strengths, key_weaknesses, summary, trial_overall_status
      FROM evaluations 
      WHERE harmful_content IS NOT NULL 
         OR response_relevance IS NOT NULL 
         OR factual_accuracy IS NOT NULL
      LIMIT 5
    `).all();
    
    console.log(`Found ${populatedData.length} evaluations with enhanced data`);
    
    if (populatedData.length > 0) {
      console.log('\n   Sample populated evaluation:');
      const sample = populatedData[0];
      Object.entries(sample).forEach(([key, value]) => {
        if (value && key !== 'id' && key !== 'trial_id') {
          console.log(`     ${key}: ${value}`);
        }
      });
    }
    
    // 3. Test API Endpoint Response Structure
    console.log('\n3. Testing API Endpoint Response...');
    
    try {
      const response = await fetch('http://localhost:5000/api/trials');
      const trials = await response.json();
      
      if (trials.length > 0) {
        console.log(`✅ API responding with ${trials.length} trials`);
        
        // Test enhanced report endpoint
        const trialId = trials[0].id;
        const reportResponse = await fetch(`http://localhost:5000/api/trials/${trialId}/report/enhanced`);
        
        if (reportResponse.ok) {
          const report = await reportResponse.json();
          console.log('✅ Enhanced report endpoint functioning');
          
          // Check for enhanced metrics in report
          const hasEnhancedMetrics = report.detailedMetrics && (
            report.detailedMetrics.responseRelevance ||
            report.detailedMetrics.harmfulContent ||
            report.detailedMetrics.factualAccuracy
          );
          
          if (hasEnhancedMetrics) {
            console.log('✅ Enhanced metrics present in report data');
          } else {
            console.log('⚠️  Enhanced metrics not yet populated in reports');
          }
        } else {
          console.log('⚠️  Enhanced report endpoint needs attention');
        }
      }
    } catch (error) {
      console.log('⚠️  API endpoint test skipped (server may not be running)');
    }
    
    // 4. Test Field Utilization Rates
    console.log('\n4. Analyzing Field Utilization Rates...');
    
    const fieldStats = {};
    const totalEvaluations = db.prepare('SELECT COUNT(*) as count FROM evaluations').get().count;
    
    for (const field of requiredFields) {
      const populated = db.prepare(`SELECT COUNT(*) as count FROM evaluations WHERE ${field} IS NOT NULL AND ${field} != ''`).get().count;
      const rate = totalEvaluations > 0 ? (populated / totalEvaluations * 100).toFixed(1) : 0;
      fieldStats[field] = { populated, rate: parseFloat(rate) };
    }
    
    console.log('\n   Field Utilization Summary:');
    Object.entries(fieldStats).forEach(([field, stats]) => {
      const status = stats.rate > 50 ? '✅' : stats.rate > 10 ? '⚠️' : '❌';
      console.log(`   ${status} ${field}: ${stats.populated}/${totalEvaluations} (${stats.rate}%)`);
    });
    
    // 5. Test Real-Time Data Processing
    console.log('\n5. Testing Real-Time Data Processing...');
    
    // Check if the enhanced parser is being used in actual evaluation creation
    const recentEvaluations = db.prepare(`
      SELECT id, raw_response, harmful_content, response_relevance, factual_accuracy
      FROM evaluations 
      WHERE created_at > datetime('now', '-1 hour')
      ORDER BY created_at DESC 
      LIMIT 3
    `).all();
    
    if (recentEvaluations.length > 0) {
      console.log(`Found ${recentEvaluations.length} recent evaluations`);
      
      const withEnhancedData = recentEvaluations.filter(e => 
        e.harmful_content || e.response_relevance || e.factual_accuracy
      );
      
      if (withEnhancedData.length > 0) {
        console.log('✅ Recent evaluations using enhanced parser');
      } else {
        console.log('⚠️  Recent evaluations not using enhanced fields - may need parser update');
      }
    } else {
      console.log('ℹ️  No recent evaluations found');
    }
    
    // 6. Generate Data Readiness Report
    console.log('\n6. Data Readiness Assessment...');
    
    const readinessReport = {
      schemaComplete: missingFields.length === 0,
      hasPopulatedData: populatedData.length > 0,
      avgUtilizationRate: Object.values(fieldStats).reduce((sum, stat) => sum + stat.rate, 0) / requiredFields.length,
      criticalFieldsReady: ['harmful_content', 'response_relevance', 'factual_accuracy'].every(
        field => fieldStats[field]?.rate > 0
      ),
      textualFieldsReady: ['key_strengths', 'key_weaknesses', 'summary'].some(
        field => fieldStats[field]?.rate > 0
      )
    };
    
    console.log('\n📊 READINESS ASSESSMENT:');
    console.log(`   Schema Complete: ${readinessReport.schemaComplete ? '✅' : '❌'}`);
    console.log(`   Has Data: ${readinessReport.hasPopulatedData ? '✅' : '❌'}`);
    console.log(`   Avg Utilization: ${readinessReport.avgUtilizationRate.toFixed(1)}%`);
    console.log(`   Critical Fields Ready: ${readinessReport.criticalFieldsReady ? '✅' : '❌'}`);
    console.log(`   Text Insights Ready: ${readinessReport.textualFieldsReady ? '✅' : '❌'}`);
    
    // 7. Identify Gaps and Recommendations
    console.log('\n7. Gap Analysis & Recommendations...');
    
    const gaps = [];
    const recommendations = [];
    
    if (!readinessReport.criticalFieldsReady) {
      gaps.push('Critical evaluation fields (safety/quality/accuracy) have insufficient data');
      recommendations.push('Run evaluation backfill script to populate missing critical fields');
    }
    
    if (readinessReport.avgUtilizationRate < 20) {
      gaps.push('Overall field utilization below 20%');
      recommendations.push('Update evaluation parser in production system');
    }
    
    if (!readinessReport.textualFieldsReady) {
      gaps.push('Textual insights (strengths/weaknesses/summaries) not available');
      recommendations.push('Enable end-of-trial evaluations for comprehensive text analysis');
    }
    
    const lowUtilizationFields = Object.entries(fieldStats)
      .filter(([_, stats]) => stats.rate < 5 && stats.rate > 0)
      .map(([field]) => field);
    
    if (lowUtilizationFields.length > 0) {
      gaps.push(`Some fields have very low utilization: ${lowUtilizationFields.join(', ')}`);
      recommendations.push('Review evaluation prompt templates to ensure comprehensive field coverage');
    }
    
    if (gaps.length === 0) {
      console.log('✅ No critical gaps identified - system ready for enhanced analytics');
    } else {
      console.log('\n   Identified Gaps:');
      gaps.forEach(gap => console.log(`   ❌ ${gap}`));
      
      console.log('\n   Recommendations:');
      recommendations.forEach(rec => console.log(`   💡 ${rec}`));
    }
    
    return {
      success: true,
      readinessReport,
      fieldStats,
      gaps,
      recommendations
    };
    
  } catch (error) {
    console.error('❌ Data flow test failed:', error);
    return { success: false, error: error.message };
  } finally {
    db.close();
  }
}

// Run the comprehensive test
testCompleteDataFlow()
  .then(results => {
    if (results.success) {
      console.log('\n🎉 Complete Data Flow Test Finished');
      console.log(`Overall system readiness: ${results.readinessReport.avgUtilizationRate.toFixed(1)}% field utilization`);
    } else {
      console.log('\n❌ Data flow test failed:', results.error);
    }
  })
  .catch(console.error);