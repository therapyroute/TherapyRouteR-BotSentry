# Central State Management Guide

## Current Issues Identified
1. UI state inconsistency between trial status indicators and actual backend state
2. Missing evaluation data display for trials with zero scores
3. Scroll overlap issues in evaluation components
4. Button responsiveness vs status indicator mismatch

## Root Cause Analysis
- Multiple independent queries without shared state synchronization
- WebSocket updates not properly invalidating React Query cache
- Trial status updates not immediately reflected in UI components
- Z-index and positioning conflicts in scrollable components

## Solution: Centralized Trial State Management

### 1. Single Source of Truth Pattern
```typescript
// All trial state changes must flow through centralized hooks
const { trials, updateTrialStatus, invalidateTrials } = useTrialState();
```

### 2. Immediate UI Updates
```typescript
// Optimistic updates for button interactions
const startTrial = useMutation({
  mutationFn: (id) => apiRequest(`/api/trials/${id}/start`, { method: 'POST' }),
  onMutate: (id) => updateTrialStatus(id, 'running'), // Immediate UI update
  onSuccess: () => invalidateTrials() // Sync with backend
});
```

### 3. Evaluation Display Standards
- Always show "No evaluations yet" for trials with zero scores
- Fixed positioning for scrollable components
- Consistent z-index hierarchy

## Implementation Guidelines

### For All Developers:
1. **Never** directly update trial status in components
2. **Always** use centralized trial state hooks
3. **Always** show meaningful messages for empty states
4. **Test** button interactions with real backend responses
5. **Validate** WebSocket integration updates cache properly

### Code Review Checklist:
- [ ] Does this change use centralized state management?
- [ ] Are optimistic updates implemented for user interactions?
- [ ] Are empty states handled with clear user feedback?
- [ ] Do WebSocket updates properly invalidate relevant queries?
- [ ] Are scroll components using proper CSS positioning?

This prevents recurring UI inconsistency issues by establishing clear patterns for state management.