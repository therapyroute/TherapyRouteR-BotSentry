# Risk Assessment and Minimal Impact Action Plan

## Critical Issues Identified

### 1. Routing System Failure (CRITICAL)
- **Problem**: Trial details page routing broken - API calls show `/api/trials/undefined/*`
- **Impact**: Core functionality inaccessible, prevents evaluation data access
- **Root Cause**: `useParams()` from wouter not extracting route parameters correctly
- **Risk Level**: CRITICAL - Tool unusable for primary purpose

### 2. Data Integrity Violations (HIGH)
- **Problem**: Timestamp calculations causing errors, inaccurate metric displays
- **Impact**: Misleading assessment data could lead to wrong conclusions
- **Root Cause**: Type mismatches in date/number calculations
- **Risk Level**: HIGH - Could cause misinterpretation of bot performance

### 3. WebSocket Connection Instability (MEDIUM)
- **Problem**: Frequent disconnections and reconnection attempts
- **Impact**: Real-time monitoring unreliable
- **Risk Level**: MEDIUM - Affects monitoring capability

## Minimal Risk Action Plan

### Phase 1: Critical Stability (DO FIRST)
**Goal**: Make tool functional and reliable for basic assessment

#### Step 1.1: Fix Routing System ✅ COMPLETED
- **Action**: Replace `useParams()` with correct parameter extraction
- **Test**: Navigate to trial details page and verify API calls use correct trial ID
- **Success Criteria**: No more "undefined" in API logs
- **Risk**: MINIMAL - Simple parameter extraction fix
- **File**: `client/src/pages/trial-details.tsx`
- **Result**: Console shows correct params: `{"id":"4uGz4lq4W-DULyUE6FHdK"}`

#### Step 1.2: Fix Data Type Safety
- **Action**: Add proper type casting for timestamp calculations
- **Test**: Check trial duration displays correctly without errors
- **Success Criteria**: No calculation errors in console
- **Risk**: MINIMAL - Type safety improvement
- **File**: `client/src/pages/trial-details.tsx`

#### Step 1.3: Add Error Boundaries
- **Action**: Wrap critical components in error boundaries
- **Test**: Induce error and verify graceful degradation
- **Success Criteria**: App doesn't crash on component errors
- **Risk**: MINIMAL - Additional safety layer

### Phase 2: Data Integrity (SECOND PRIORITY)
**Goal**: Ensure all displayed data is accurate and traceable

#### Step 2.1: Centralize Calculation Logic
- **Action**: Create single source calculation utilities
- **Test**: Verify consistent metrics across all displays
- **Success Criteria**: Same calculation produces same result everywhere
- **Risk**: LOW - Refactoring with maintained functionality

#### Step 2.2: Add Data Validation
- **Action**: Validate all API responses before display
- **Test**: Test with malformed data responses
- **Success Criteria**: Invalid data handled gracefully
- **Risk**: LOW - Additional validation layer

### Phase 3: Enhanced Reliability (THIRD PRIORITY)
**Goal**: Improve monitoring and comparison capabilities

#### Step 3.1: WebSocket Stability
- **Action**: Improve connection handling and error recovery
- **Test**: Monitor connection stability over extended period
- **Success Criteria**: Reduced reconnection frequency
- **Risk**: LOW - Connection improvement

#### Step 3.2: Comparison Framework
- **Action**: Build trial-to-trial comparison tools
- **Test**: Compare two completed trials side-by-side
- **Success Criteria**: Clear before/after assessment capability
- **Risk**: LOW - New feature addition

## Testing Protocol

### Pre-Action Test
1. Navigate to `/trials` page
2. Click "View Details" on any trial
3. Observe: Does page load with real data or show errors?
4. Check browser console for "undefined" API calls

### Post-Action Test
1. Repeat navigation test
2. Verify: Trial details page loads correctly
3. Verify: All metrics display accurate values
4. Check: No "undefined" in API logs
5. Check: No calculation errors in console

## Success Metrics

### Phase 1 Complete When:
- Trial details page accessible without errors
- API calls use correct trial IDs
- Data calculations display without errors
- No component crashes

### Phase 2 Complete When:
- All metrics consistent across components
- Data validation prevents display errors
- Calculation logic centralized and tested

### Phase 3 Complete When:
- WebSocket connections stable
- Trial comparison functionality available
- Tool suitable for production assessment use

## Risk Mitigation

### If Routing Fix Fails:
- Fallback: Use location.pathname parsing
- Alternative: Implement custom route parameter extraction

### If Data Calculation Fix Fails:
- Fallback: Display raw values with clear labels
- Alternative: Implement server-side calculations

### If Component Errors Persist:
- Fallback: Graceful degradation with error messages
- Alternative: Simplified display modes

## Commitment to Standards

- **Modularity**: Each fix targets single component/function
- **Single Truth**: Centralize calculations in utilities
- **No Duplication**: Reuse fixed components across features
- **Clear Standards**: Document expected data formats and validation rules

## Next Action
Execute Step 1.1: Fix routing parameter extraction in trial details page.