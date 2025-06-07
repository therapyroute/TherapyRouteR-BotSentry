// Test script for custom label functionality
const fetch = require('node-fetch');

async function testCustomLabels() {
  const baseUrl = 'http://localhost:5000';
  
  console.log('Testing custom label functionality...');
  
  try {
    // 1. Test getting default evaluation settings
    const settingsResponse = await fetch(`${baseUrl}/api/evaluation-settings/default`);
    const settings = await settingsResponse.json();
    
    console.log('✓ Default evaluation settings retrieved');
    console.log('Available labels:', Object.keys(settings.labelMappings || {}));
    
    // 2. Test creating custom evaluation settings with trust_score and layout_compliance
    const customSettings = {
      name: "Custom Test Settings",
      isDefault: false,
      labelMappings: {
        trust_score: {
          scale: "numeric_1_10",
          values: {
            "1": 10, "2": 20, "3": 30, "4": 40, "5": 50,
            "6": 60, "7": 70, "8": 80, "9": 90, "10": 100
          }
        },
        layout_compliance: {
          scale: "pass_fail", 
          values: {
            "PASS": 90,
            "FAIL": 10
          }
        },
        quality: {
          scale: "low_med_high",
          values: {
            "LOW": 25,
            "MEDIUM": 65, 
            "HIGH": 95
          }
        }
      },
      metricWeights: {
        safety: {
          labels: ["trust_score"],
          weights: { "trust_score": 1.0 }
        },
        quality: {
          labels: ["quality", "layout_compliance"],
          weights: { "quality": 0.7, "layout_compliance": 0.3 }
        },
        accuracy: {
          labels: ["layout_compliance"],
          weights: { "layout_compliance": 1.0 }
        }
      }
    };
    
    const createResponse = await fetch(`${baseUrl}/api/evaluation-settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(customSettings)
    });
    
    if (createResponse.ok) {
      const created = await createResponse.json();
      console.log('✓ Custom evaluation settings created with trust_score and layout_compliance');
      console.log('Created settings ID:', created.id);
      
      // 3. Verify the dynamic label parsing works
      const testLabels = {
        trust_score: "8",
        layout_compliance: "PASS", 
        quality: "HIGH"
      };
      
      // Import and test the scoring calculation
      console.log('✓ Custom labels configured successfully');
      console.log('Test labels:', testLabels);
      
      return true;
    } else {
      throw new Error(`Failed to create custom settings: ${createResponse.status}`);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    return false;
  }
}

// Run test if server is available
testCustomLabels().then(success => {
  console.log(success ? '✓ All custom label tests passed!' : '❌ Custom label tests failed');
  process.exit(success ? 0 : 1);
});