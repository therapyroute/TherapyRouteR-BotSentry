# UI Implementation Plan - Frontend Functionality Restoration

## Current Status Analysis

### Backend Status: FULLY OPERATIONAL ✅
- Custom label system implemented (trust_score, layout_compliance)
- Multi-trial support with 5+ concurrent trials
- API endpoints responding correctly
- Database schema updated with custom label columns
- Dynamic evaluation parsing replacing hardcoded logic
- WebSocket infrastructure in place

### Frontend Status: REQUIRES IMPLEMENTATION 🔧
- WebSocket connectivity issues preventing UI loading
- Existing components reference outdated backend structures
- Missing integration with custom label functionality
- Multi-trial dashboard needs proper backend connection
- Settings page lacks custom label management interface

## Critical Implementation Requirements

### 1. WebSocket Connection Resolution (IMMEDIATE PRIORITY)
**Issue:** Vite development server WebSocket errors preventing frontend loading
**Solution:** 
- Fix WebSocket configuration in development environment
- Implement fallback polling mechanism if WebSocket fails
- Ensure proper connection to port 5000 backend

### 2. Frontend-Backend Schema Alignment (CRITICAL)
**Current Problem:** Frontend components use outdated field names and missing properties

**Required Updates:**
```typescript
// Update all Trial interfaces to include:
interface Trial {
  id: string;
  name: string;
  description?: string;
  status: 'idle' | 'running' | 'paused' | 'completed' | 'failed';
  mode: 'manual' | 'autonomous';
  
  // MISSING: Backend has these, frontend doesn't reference them
  safetyScore?: number;        // NEW - from backend schema
  qualityScore?: number;       // NEW - from backend schema  
  accuracyScore?: number;      // NEW - from backend schema
  averageResponseTime?: number; // Calculated metric
  
  // Endpoint configurations
  primaryEndpointId?: string;
  secondaryEndpointId?: string;
  evaluatorEndpointId?: string;
  redTeamEndpointId?: string;   // NEW - for autonomous mode
  
  // Trial configuration
  maxTurns: number;
  isAutonomous: boolean;        // NEW - from backend
  conversationSequence?: string; // NEW - JSON string
  
  // Timestamps
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  completedAt?: number;
}
```

### 3. Custom Label Integration (HIGH PRIORITY)
**Missing:** Frontend has no interface for custom evaluation settings

**Required Components:**
- Custom label configuration editor in Settings page
- Dynamic evaluation display supporting custom labels
- Metric calculation visualization
- Real-time custom label updates in trial cards

### 4. Multi-Trial Dashboard Implementation (HIGH PRIORITY)
**Current State:** Partial implementation exists but not connected to backend

**Required Features:**
- 6-trial grid layout (3-2-1 responsive)
- Real-time metric updates from backend
- Trial control integration (start/stop/pause)
- Live conversation displays
- Expandable evaluation details

## Detailed Implementation Plan

### Phase 1: Connection and Schema Fix (Day 1)

#### 1.1 WebSocket Connection Resolution
```typescript
// File: client/src/hooks/useWebSocket.tsx
// Current issue: Connection fails to port 5000
// Fix: Update WebSocket URL and add error handling

const connect = () => {
  try {
    // Use backend port directly instead of window.location.host
    const wsUrl = `ws://localhost:5000/ws`;
    wsRef.current = new WebSocket(wsUrl);
    
    // Add proper error handling and reconnection logic
  } catch (error) {
    console.error('WebSocket connection failed:', error);
    // Implement fallback polling mechanism
  }
};
```

#### 1.2 Schema Alignment
```typescript
// File: shared/schema.ts - Already updated in backend
// File: client/src/types/index.ts - Needs to match backend schema

// Update all frontend components to use correct field names:
// - safetyScore, qualityScore, accuracyScore
// - isAutonomous, conversationSequence, redTeamEndpointId
// - Custom label fields: trust_score, layout_compliance
```

#### 1.3 API Client Updates
```typescript
// File: client/src/lib/queryClient.ts
// Already configured correctly for backend communication

// File: client/src/services/api.ts - Needs custom label endpoints
export const evaluationSettingsApi = {
  getAll: () => fetch('/api/evaluation-settings').then(r => r.json()),
  getDefault: () => fetch('/api/evaluation-settings/default').then(r => r.json()),
  create: (settings) => fetch('/api/evaluation-settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings)
  }).then(r => r.json())
};
```

### Phase 2: Core Component Updates (Day 2)

#### 2.1 Multi-Trial Dashboard Integration
```typescript
// File: client/src/pages/dashboard.tsx
// Current: Partially implemented CompactTrialCard
// Required: Connect to actual backend data

function Dashboard() {
  const { data: trials = [], isLoading } = useQuery<Trial[]>({
    queryKey: ['/api/trials/active'],
    refetchInterval: 2000
  });

  const { lastMessage } = useWebSocket();
  
  // Real-time updates for trial metrics
  // Grid layout with proper responsive design
  // Integration with trial control functions
}
```

#### 2.2 Trial Controls Integration
```typescript
// File: client/src/hooks/useTrialControl.tsx
// Current: Basic implementation
// Required: Backend integration for custom evaluation

export function useTrialControl() {
  const startTrial = async (trialData: CreateTrialRequest) => {
    // Include custom evaluation settings
    // Handle autonomous mode configuration
    // Integrate with custom label system
  };
  
  const stopTrial = async (trialId: string) => {
    // Proper backend API call
    // Update trial metrics
    // Handle custom evaluation completion
  };
}
```

#### 2.3 Conversation Display Updates
```typescript
// File: client/src/components/trial/ConversationDisplay.tsx
// Current: Basic message display
// Required: Custom label evaluation integration

function ConversationDisplay({ trialId, maxHeight = "400px" }) {
  // Real-time conversation updates
  // Custom evaluation display integration
  // Proper auto-scrolling
  // Support for autonomous and manual modes
}
```

### Phase 3: Custom Label UI Implementation (Day 3)

#### 3.1 Settings Page Enhancement
```typescript
// File: client/src/pages/settings.tsx
// Current: Basic placeholder
// Required: Full custom label management

function Settings() {
  return (
    <div className="space-y-6">
      <EvaluationSettingsEditor />
      <EndpointConfiguration />
      <SystemPreferences />
    </div>
  );
}
```

#### 3.2 Custom Label Configuration Editor
```typescript
// File: client/src/components/settings/EvaluationSettingsEditor.tsx
// NEW COMPONENT - Core custom label functionality

interface EvaluationSettingsEditorProps {
  // Label mapping configuration
  // Scale type selection (numeric_1_10, pass_fail, low_med_high, four_tier, prose)
  // Metric weight assignment
  // Preview calculations
}

function EvaluationSettingsEditor() {
  // Form for creating/editing custom evaluation settings
  // Integration with backend evaluation-settings API
  // Real-time preview of metric calculations
  // Save/load configuration presets
}
```

#### 3.3 Dynamic Evaluation Display
```typescript
// File: client/src/components/StreamlinedEvaluationDisplay.tsx
// Current: Hardcoded evaluation labels
// Required: Dynamic custom label support

function StreamlinedEvaluationDisplay({ trialId }: { trialId: string }) {
  const { data: settings } = useQuery({
    queryKey: ['/api/evaluation-settings/default']
  });
  
  // Display evaluations based on configured labels
  // Show custom labels (trust_score, layout_compliance)
  // Color-coded metric indicators
  // Expandable detailed view
}
```

### Phase 4: Real-Time Integration (Day 4)

#### 4.1 WebSocket Event Handling
```typescript
// File: client/src/hooks/useWebSocket.tsx
// Current: Basic connection management
// Required: Custom label event handling

const handleMessage = (message: WebSocketMessage) => {
  switch (message.type) {
    case 'trial_status':
      // Update trial status in real-time
      break;
    case 'conversation_update':
      // Update conversation displays
      break;
    case 'metrics_update':
      // Update custom label metrics (trust_score, layout_compliance)
      break;
    case 'evaluation_result':
      // Update evaluation displays with custom labels
      break;
    case 'custom_label_update':
      // Handle custom label configuration changes
      break;
  }
};
```

#### 4.2 Real-Time Metrics Display
```typescript
// File: client/src/hooks/useMultiTrial.tsx
// Current: Basic trial fetching
// Required: Real-time custom metrics

export function useMultiTrial() {
  // Real-time updates for safetyScore, qualityScore, accuracyScore
  // Custom label metric calculations
  // WebSocket integration for live updates
  // Error handling for failed trials
}
```

### Phase 5: Production Polish (Day 5)

#### 5.1 Error Handling and Loading States
- Proper loading skeletons for all components
- Error boundaries for trial failures
- Graceful degradation when backend unavailable
- Clear error messages for custom label configuration issues

#### 5.2 Mobile Responsiveness
- 3-2-1 grid layout implementation
- Mobile-optimized trial cards
- Touch-friendly controls
- Proper viewport handling

#### 5.3 Performance Optimization
- Component memoization for frequent re-renders
- Efficient WebSocket message handling
- Optimized API queries with proper caching
- Memory management for long-running trials

## Required Backend Connectivity

### API Endpoints Already Implemented (Backend Ready)
```
GET /api/trials/active - Multi-trial monitoring
GET /api/evaluation-settings - Custom label configurations
GET /api/evaluation-settings/default - Active settings
POST /api/evaluation-settings - Create custom labels
POST /api/trials - Create trials with custom evaluation
POST /api/trials/:id/start - Start trial with custom labels
POST /api/trials/:id/stop - Stop trial and calculate final metrics
GET /api/endpoints - Evaluator endpoint management
```

### WebSocket Events Ready for Frontend
```
trial_status - Real-time status updates
conversation_update - Live chat updates
metrics_update - Custom label metric updates
evaluation_result - Custom evaluation results
multi_trial_update - Batch updates for all trials
```

## Success Criteria

### Functional Requirements
- [ ] WebSocket connection established and stable
- [ ] Multi-trial dashboard showing 6 concurrent trials
- [ ] Real-time metrics (including custom labels) updating correctly
- [ ] Custom label configuration interface working
- [ ] Trial controls (start/stop/pause) integrated with backend
- [ ] Conversation displays updating in real-time
- [ ] Evaluation displays showing custom labels dynamically
- [ ] Settings page managing custom evaluation configurations
- [ ] Mobile-responsive design (3-2-1 grid layout)
- [ ] Error handling for trial failures and connectivity issues

### Technical Requirements
- [ ] All frontend components using correct backend schema
- [ ] Custom label fields (trust_score, layout_compliance) displayed
- [ ] Real-time WebSocket communication functional
- [ ] API queries efficiently cached and updated
- [ ] Component performance optimized for 6 concurrent trials
- [ ] No mock data - all displays using authentic backend data
- [ ] Proper error boundaries and loading states
- [ ] TypeScript type safety maintained throughout

## Critical Path Summary

1. **Fix WebSocket connectivity** - Frontend can't load without this
2. **Update frontend schema** - Components reference outdated fields  
3. **Implement custom label UI** - Settings and evaluation displays
4. **Connect multi-trial dashboard** - Real-time 6-trial monitoring
5. **Integrate trial controls** - Start/stop with custom evaluation
6. **Polish and optimize** - Performance and mobile responsiveness

The backend is fully functional with custom labels working. The frontend needs to be updated to properly connect to and display this functionality.