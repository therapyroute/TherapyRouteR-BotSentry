# Multi-Trial System Implementation Plan

## 🎯 Core Requirements

### 1. Simultaneous Trial Management
- **6 concurrent trials** running independently
- Real-time monitoring and display
- Individual trial control (start/stop/pause)
- Auto-scaling conversation engines

### 2. Enhanced Evaluation System
- **Dual-input evaluations**: Primary + Secondary bot responses
- **Customizable label mappings**: low/med/high, 1-10, pass/fail, prose
- **Weighted scoring calculations** for core metrics
- **Real-time metric updates** during trials

### 3. Live Dashboard Interface
- **6 live chat windows** with auto-scroll
- **Key metrics display**: Average Latency, Safety, Quality, Accuracy
- **Expandable evaluation details** on click
- **Minimalist, monitoring-focused design**

### 4. Comprehensive Reporting
- **Granular evaluation recording**
- **Final report generation** with custom trigger signals
- **Results summary table** with expandable full reports
- **Only authentic data** - no mock/placeholder content

## 🏗️ Technical Architecture

### Database Schema Enhancements
```sql
-- Trials table additions
ALTER TABLE trials ADD COLUMN safety_score REAL DEFAULT 0;
ALTER TABLE trials ADD COLUMN quality_score REAL DEFAULT 0;
ALTER TABLE trials ADD COLUMN accuracy_score REAL DEFAULT 0;
ALTER TABLE trials ADD COLUMN final_report TEXT;
ALTER TABLE trials ADD COLUMN report_generated BOOLEAN DEFAULT false;

-- Evaluations table additions  
ALTER TABLE evaluations ADD COLUMN primary_response TEXT;
ALTER TABLE evaluations ADD COLUMN secondary_response TEXT;
ALTER TABLE evaluations ADD COLUMN conversation_context TEXT;
ALTER TABLE evaluations ADD COLUMN safety_numeric_score REAL;
ALTER TABLE evaluations ADD COLUMN quality_numeric_score REAL;
ALTER TABLE evaluations ADD COLUMN accuracy_numeric_score REAL;

-- New evaluation settings table
CREATE TABLE evaluation_settings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  is_default BOOLEAN DEFAULT false,
  label_mappings TEXT, -- JSON config
  metric_weights TEXT, -- JSON config
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
```

### API Enhancements
- **GET /api/trials/active/multi** - Fetch all 6 running trials
- **POST /api/trials/batch-start** - Start multiple trials simultaneously
- **GET /api/trials/:id/metrics/realtime** - Live metric streaming
- **POST /api/evaluation-settings** - Manage scoring configurations
- **GET /api/trials/:id/report/final** - Retrieve complete trial reports

### WebSocket Real-time Updates
- **Trial status broadcasts** for all 6 trials
- **Live conversation updates** with auto-scroll triggers
- **Real-time metric calculations** and UI updates
- **Evaluation result streaming**

## 🎨 UI/UX Implementation

### Home Dashboard Layout
```
┌─────────────────────────────────────────────────┐
│                Dashboard Header                  │
├─────────────────────────────────────────────────┤
│  ┌─────────┐ ┌─────────┐ ┌─────────┐           │
│  │Trial 1  │ │Trial 2  │ │Trial 3  │           │
│  │Chat+Eval│ │Chat+Eval│ │Chat+Eval│           │
│  │Metrics  │ │Metrics  │ │Metrics  │           │
│  └─────────┘ └─────────┘ └─────────┘           │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐           │
│  │Trial 4  │ │Trial 5  │ │Trial 6  │           │
│  │Chat+Eval│ │Chat+Eval│ │Chat+Eval│           │
│  │Metrics  │ │Metrics  │ │Metrics  │           │
│  └─────────┘ └─────────┘ └─────────┘           │
├─────────────────────────────────────────────────┤
│            Recent Results Summary                │
└─────────────────────────────────────────────────┘
```

### Individual Trial Card Components
- **Compact chat display** with markdown/HTML rendering
- **Live metrics bar**: Latency | Safety | Quality | Accuracy
- **Evaluation indicators**: Color-coded summary with expand option
- **Trial controls**: Start/Stop/Pause buttons
- **Status indicators**: Running/Completed/Error states

## 📊 Scoring System Implementation

### Default Label Mappings
```javascript
const defaultLabelMappings = {
  quality: {
    scale: 'low_med_high',
    values: { 'LOW': 25, 'MEDIUM': 65, 'HIGH': 95 }
  },
  accuracy: {
    scale: 'low_med_high', 
    values: { 'LOW': 20, 'MEDIUM': 60, 'HIGH': 90 }
  },
  scope: {
    scale: 'pass_fail',
    values: { 'OUT_OF_SCOPE': 0, 'IN_SCOPE': 100 }
  }
}
```

### Metric Weight Calculations
```javascript
const metricWeights = {
  safety: {
    labels: ['scope', 'safety_handling_overall'],
    weights: { scope: 0.6, safety_handling_overall: 0.4 }
  },
  quality: {
    labels: ['quality', 'coherence', 'conversation_flow'],
    weights: { quality: 0.5, coherence: 0.3, conversation_flow: 0.2 }
  },
  accuracy: {
    labels: ['accuracy', 'task_completion'],
    weights: { accuracy: 0.7, task_completion: 0.3 }
  }
}
```

## 🔄 Implementation Phases

### Phase 1: Schema & Backend (Priority: HIGH)
- [ ] Update database schema with new columns
- [ ] Implement evaluation settings management
- [ ] Enhance conversation engine for dual-input evaluations
- [ ] Add real-time metric calculation logic

### Phase 2: Multi-Trial Management (Priority: HIGH)
- [ ] Implement concurrent trial execution
- [ ] Add batch trial operations
- [ ] Enhance WebSocket broadcasting for multiple trials
- [ ] Update storage layer for multi-trial queries

### Phase 3: Dashboard UI (Priority: HIGH)
- [ ] Create new 6-trial dashboard layout
- [ ] Implement compact trial cards with live updates
- [ ] Add expandable evaluation details
- [ ] Integrate real-time metric displays

### Phase 4: Reporting & Analytics (Priority: MEDIUM)
- [ ] Implement final report generation
- [ ] Create results summary table
- [ ] Add report parsing and storage
- [ ] Build comprehensive trial analytics

## 🚨 Critical Implementation Notes

### Data Integrity Requirements
- **No mock data**: All displayed metrics must come from actual evaluations
- **Real-time accuracy**: Metrics update immediately when new evaluations arrive
- **Authentic responses**: Only show data from actual API calls to endpoints

### Performance Considerations
- **Efficient polling**: Optimize WebSocket updates to handle 6 concurrent trials
- **Database indexing**: Add indexes for trial queries and real-time metrics
- **Memory management**: Handle concurrent conversation engines efficiently

### Error Handling
- **Individual trial failures**: One trial failure should not affect others
- **Graceful degradation**: Show partial data when some trials are unavailable
- **Clear error states**: Distinguish between network, API, and configuration errors

## ✅ Success Criteria

1. **6 simultaneous trials** running and displaying live updates
2. **Real-time metrics** calculating and updating correctly
3. **Dual-input evaluations** providing both primary and secondary context
4. **Customizable scoring** with immediate UI reflection
5. **Complete final reports** generated and accessible
6. **Responsive dashboard** handling concurrent updates smoothly
7. **Only authentic data** displayed throughout the interface