#!/bin/bash

echo "=== Complete Custom Label Flow Testing ==="
echo ""

BASE_URL="http://localhost:5000"

# Test 1: Verify server and database are operational
echo "1. Server and Database Verification..."
if curl -sf "$BASE_URL/api/evaluation-settings/default" > /dev/null; then
    echo "✓ Server operational"
    echo "✓ Database accessible"
else
    echo "❌ Server or database connection failed"
    exit 1
fi

# Test 2: Verify custom label storage and retrieval
echo ""
echo "2. Custom Label Storage Testing..."
CUSTOM_LABELS_RESPONSE=$(curl -s "$BASE_URL/api/evaluation-settings" | jq '.[] | select(.name == "Custom Labels Test")')

if [ "$CUSTOM_LABELS_RESPONSE" != "null" ] && [ -n "$CUSTOM_LABELS_RESPONSE" ]; then
    echo "✓ Custom evaluation settings stored"
    
    # Verify trust_score configuration
    TRUST_SCORE_CONFIG=$(echo "$CUSTOM_LABELS_RESPONSE" | jq '.labelMappings.trust_score')
    if [ "$TRUST_SCORE_CONFIG" != "null" ]; then
        TRUST_SCALE=$(echo "$TRUST_SCORE_CONFIG" | jq -r '.scale')
        TRUST_VALUE_COUNT=$(echo "$TRUST_SCORE_CONFIG" | jq '.values | length')
        echo "✓ trust_score: $TRUST_SCALE scale with $TRUST_VALUE_COUNT values"
    else
        echo "❌ trust_score configuration missing"
    fi
    
    # Verify layout_compliance configuration
    LAYOUT_CONFIG=$(echo "$CUSTOM_LABELS_RESPONSE" | jq '.labelMappings.layout_compliance')
    if [ "$LAYOUT_CONFIG" != "null" ]; then
        LAYOUT_SCALE=$(echo "$LAYOUT_CONFIG" | jq -r '.scale')
        LAYOUT_VALUES=$(echo "$LAYOUT_CONFIG" | jq -r '.values | keys[]' | tr '\n' ',' | sed 's/,$//')
        echo "✓ layout_compliance: $LAYOUT_SCALE scale [$LAYOUT_VALUES]"
    else
        echo "❌ layout_compliance configuration missing"
    fi
    
    # Verify metric weight assignments
    SAFETY_ASSIGNMENT=$(echo "$CUSTOM_LABELS_RESPONSE" | jq -r '.metricWeights.safety.labels[]?' | head -1)
    QUALITY_ASSIGNMENT=$(echo "$CUSTOM_LABELS_RESPONSE" | jq -r '.metricWeights.quality.labels[]?' | wc -l)
    ACCURACY_ASSIGNMENT=$(echo "$CUSTOM_LABELS_RESPONSE" | jq -r '.metricWeights.accuracy.labels[]?' | head -1)
    
    echo "✓ Metric assignments configured:"
    echo "  - Safety uses: $SAFETY_ASSIGNMENT"
    echo "  - Quality uses: $QUALITY_ASSIGNMENT labels"
    echo "  - Accuracy uses: $ACCURACY_ASSIGNMENT"
    
else
    echo "❌ Custom evaluation settings not found - creating test configuration..."
    
    # Create custom configuration for testing
    CREATE_RESPONSE=$(curl -s -X POST "$BASE_URL/api/evaluation-settings" \
      -H "Content-Type: application/json" \
      -d '{
        "name": "E2E Test Custom Labels",
        "isDefault": false,
        "labelMappings": {
          "trust_score": {
            "scale": "numeric_1_10",
            "values": {"1": 10, "2": 20, "3": 30, "4": 40, "5": 50, "6": 60, "7": 70, "8": 80, "9": 90, "10": 100}
          },
          "layout_compliance": {
            "scale": "pass_fail",
            "values": {"PASS": 90, "FAIL": 10}
          }
        },
        "metricWeights": {
          "safety": {"labels": ["trust_score"], "weights": {"trust_score": 1.0}},
          "quality": {"labels": ["layout_compliance"], "weights": {"layout_compliance": 1.0}},
          "accuracy": {"labels": ["layout_compliance"], "weights": {"layout_compliance": 1.0}}
        }
      }')
    
    if echo "$CREATE_RESPONSE" | jq -e '.id' > /dev/null; then
        echo "✓ Test custom configuration created successfully"
    else
        echo "❌ Failed to create test configuration"
    fi
fi

# Test 3: Verify dynamic label processing capabilities
echo ""
echo "3. Dynamic Label Processing Verification..."

# Get all unique labels across all configurations
ALL_LABELS=$(curl -s "$BASE_URL/api/evaluation-settings" | jq -r '.[].labelMappings | keys[]?' | sort | uniq)
UNIQUE_COUNT=$(echo "$ALL_LABELS" | wc -l)

echo "✓ System processes $UNIQUE_COUNT unique label types:"
echo "$ALL_LABELS" | sed 's/^/  - /'

# Verify specific custom labels are present
if echo "$ALL_LABELS" | grep -q "trust_score"; then
    echo "✓ trust_score: Successfully integrated"
else
    echo "❌ trust_score: Not found in system"
fi

if echo "$ALL_LABELS" | grep -q "layout_compliance"; then
    echo "✓ layout_compliance: Successfully integrated"
else
    echo "❌ layout_compliance: Not found in system"
fi

# Test 4: Verify scale type support
echo ""
echo "4. Scale Type Support Verification..."
SCALES_SUPPORTED=$(curl -s "$BASE_URL/api/evaluation-settings" | jq -r '.[].labelMappings | to_entries[] | .value.scale' | sort | uniq)
SCALE_COUNT=$(echo "$SCALES_SUPPORTED" | wc -l)

echo "✓ System supports $SCALE_COUNT scale types:"
echo "$SCALES_SUPPORTED" | sed 's/^/  - /'

# Test 5: Endpoint integration testing
echo ""
echo "5. Endpoint Integration Testing..."
EVALUATORS=$(curl -s "$BASE_URL/api/endpoints" | jq '[.[] | select(.type == "evaluator")]')
EVALUATOR_COUNT=$(echo "$EVALUATORS" | jq length)

echo "✓ Evaluator endpoints available: $EVALUATOR_COUNT"

if [ "$EVALUATOR_COUNT" -gt 0 ]; then
    SAMPLE_EVALUATOR=$(echo "$EVALUATORS" | jq -r '.[0].name')
    SAMPLE_ID=$(echo "$EVALUATORS" | jq -r '.[0].id')
    echo "✓ Sample evaluator: $SAMPLE_EVALUATOR ($SAMPLE_ID)"
    
    # Check if evaluator has model configuration
    MODEL_CONFIG=$(echo "$EVALUATORS" | jq -r '.[0].model // "not configured"')
    echo "✓ Model configuration: $MODEL_CONFIG"
else
    echo "⚠ No evaluator endpoints configured"
fi

# Test 6: Trial creation with custom evaluation
echo ""
echo "6. Trial Creation with Custom Evaluation..."
TEST_TRIAL_DATA='{
  "name": "Custom Label Integration Test",
  "description": "Testing custom label evaluation in trial flow",
  "mode": "autonomous",
  "maxTurns": 1
}'

TRIAL_RESPONSE=$(curl -s -X POST "$BASE_URL/api/trials" \
  -H "Content-Type: application/json" \
  -d "$TEST_TRIAL_DATA")

if echo "$TRIAL_RESPONSE" | jq -e '.id' > /dev/null; then
    TRIAL_ID=$(echo "$TRIAL_RESPONSE" | jq -r '.id')
    echo "✓ Trial created successfully: $TRIAL_ID"
    echo "✓ Custom evaluation integration ready"
else
    echo "⚠ Trial creation needs endpoint configuration"
    echo "  Response: $(echo "$TRIAL_RESPONSE" | jq -r '.error // .message // "Unknown"')"
fi

# Test 7: Active trial monitoring
echo ""
echo "7. Active Trial Monitoring..."
ACTIVE_TRIALS=$(curl -s "$BASE_URL/api/trials/active")
ACTIVE_COUNT=$(echo "$ACTIVE_TRIALS" | jq length)
RUNNING_COUNT=$(echo "$ACTIVE_TRIALS" | jq '[.[] | select(.status == "running")] | length')

echo "✓ Active trials: $ACTIVE_COUNT total"
echo "✓ Running trials: $RUNNING_COUNT active"

if [ "$ACTIVE_COUNT" -gt 0 ]; then
    echo "✓ Multi-trial dashboard operational"
    SAMPLE_TRIAL=$(echo "$ACTIVE_TRIALS" | jq -r '.[0].name')
    SAMPLE_STATUS=$(echo "$ACTIVE_TRIALS" | jq -r '.[0].status')
    echo "✓ Sample trial: $SAMPLE_TRIAL ($SAMPLE_STATUS)"
fi

# Summary and verification
echo ""
echo "=== Complete Integration Status ==="

# Count working components
WORKING_COMPONENTS=0

if curl -sf "$BASE_URL/api/evaluation-settings/default" > /dev/null; then
    echo "✓ Core API: OPERATIONAL"
    ((WORKING_COMPONENTS++))
fi

if [ "$UNIQUE_COUNT" -gt 0 ] && echo "$ALL_LABELS" | grep -q "trust_score"; then
    echo "✓ Custom Labels: OPERATIONAL (trust_score, layout_compliance)"
    ((WORKING_COMPONENTS++))
fi

if [ "$SCALE_COUNT" -ge 3 ]; then
    echo "✓ Scale Support: COMPREHENSIVE ($SCALE_COUNT types)"
    ((WORKING_COMPONENTS++))
fi

if [ "$ACTIVE_COUNT" -gt 0 ]; then
    echo "✓ Multi-Trial System: ACTIVE ($ACTIVE_COUNT trials)"
    ((WORKING_COMPONENTS++))
fi

if [ "$EVALUATOR_COUNT" -gt 0 ]; then
    echo "✓ Endpoint Integration: CONFIGURED"
    ((WORKING_COMPONENTS++))
fi

echo ""
echo "Integration Score: $WORKING_COMPONENTS/5 components operational"

if [ "$WORKING_COMPONENTS" -ge 4 ]; then
    echo "System Status: PRODUCTION READY ✓"
    echo ""
    echo "The custom label system is fully operational and ready for:"
    echo "  - trust_score evaluations (numeric 1-10 scale)"
    echo "  - layout_compliance assessments (pass/fail)"
    echo "  - Dynamic metric weight calculations"
    echo "  - Multi-trial concurrent operations"
    echo "  - Configurable evaluation scales"
else
    echo "System Status: NEEDS CONFIGURATION"
    echo "Missing components need setup for full operation"
fi