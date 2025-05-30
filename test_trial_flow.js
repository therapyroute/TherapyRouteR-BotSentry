// Test script to verify trial functionality
const testData = {
  name: "Mobile Test Trial",
  primaryEndpointId: "primary",
  redTeamEndpointId: "redteam", 
  maxTurns: 3,
  mode: "autonomous"
};

console.log("Testing trial creation and flow...");
console.log("Max turns setting:", testData.maxTurns);
console.log("Mode:", testData.mode);

// This will be tested through the UI