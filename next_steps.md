# Next Steps Implementation Plan

## Phase 1: Complete JSON Validation Security Framework

### **File Changes Required**

#### 1. **server/routes.ts** - High Priority JSON Safety
**Location**: Line 430 - Conversation sequence parsing
**Change**: Replace unsafe JSON.parse with safeJsonParse
```typescript
// Current (UNSAFE):
const sequence: ConversationStep[] = trial.conversationSequence ? 
  (typeof trial.conversationSequence === 'string' ? JSON.parse(trial.conversationSequence) : trial.conversationSequence) : [];

// Target (SAFE):
const sequence: ConversationStep[] = trial.conversationSequence ? 
  (typeof trial.conversationSequence === 'string' ? this.safeJsonParse(trial.conversationSequence, []) : trial.conversationSequence) : [];
```
**Issue**: Need to access safeJsonParse method from storage class
**Solution**: Create utility function in shared/utils.ts

#### 2. **shared/utils.ts** - NEW FILE
**Purpose**: Centralized safe JSON parsing utility
**Content**:
- safeJsonParse<T>(jsonString: string, fallback: T): T
- validateJsonStructure helper
- Error logging with context

#### 3. **server/storage.ts** - Remaining Unsafe JSON.parse Calls
**Locations**: Lines 660, 694 - customTriggers parsing in getAllTrials() and getActiveTrials()
**Change**: Replace with safeJsonParse calls
**Status**: Partially implemented, need to complete

#### 4. **server/routes.ts** - Request Body Validation (Phase 2)
**POST/PUT Endpoints Needing Validation**:
- `/api/trials` (Line 392)
- `/api/endpoints` (Line 518) 
- `/api/endpoints/:id` (Line 535)
- `/api/evaluation-settings` (Line 584)

**Implementation**: Add Zod schema validation middleware

### **Phase 2: Request Body Validation Enhancement**

#### 5. **server/middleware/validation.ts** - NEW FILE
**Purpose**: Zod validation middleware for all POST/PUT routes
**Content**:
- validateEndpoint middleware
- validateTrial middleware  
- validateEvaluationSettings middleware
- Generic validation wrapper

#### 6. **shared/validation-schemas.ts** - NEW FILE
**Purpose**: Centralized Zod schemas for API validation
**Content**:
- endpointCreateSchema (from existing EndpointForm.tsx)
- endpointUpdateSchema
- trialCreateSchema
- evaluationSettingsSchema

### **Phase 3: Error Boundary Implementation**

#### 7. **client/src/components/ErrorBoundary.tsx** - NEW FILE
**Purpose**: React error boundary for API failures
**Features**:
- JSON parsing error recovery
- API failure graceful degradation
- User-friendly error messages

#### 8. **client/src/lib/queryClient.ts** - Enhancement
**Current**: Basic error handling
**Target**: Enhanced with validation and recovery
**Changes**:
- Add response validation
- Implement retry logic for JSON parse failures
- Better error categorization

### **Implementation Order & Dependencies**

#### **Immediate (15 minutes)**
1. Create `shared/utils.ts` with safeJsonParse utility
2. Fix remaining storage.ts JSON.parse calls (lines 660, 694)
3. Update routes.ts conversation sequence parsing (line 430)

#### **Short-term (30 minutes)**
4. Create validation middleware and schemas
5. Apply validation to all POST/PUT endpoints
6. Test endpoint update functionality

#### **Medium-term (45 minutes)**
7. Implement error boundaries
8. Enhance query client with validation
9. Add comprehensive error logging

### **Risk Assessment**

#### **Low Risk Changes**
- Utility function creation
- Storage layer safe parsing completion
- Routes layer conversation parsing fix

#### **Medium Risk Changes**
- Request validation middleware (could break existing API calls)
- Error boundary implementation (requires careful React integration)

#### **Testing Strategy**
1. Verify existing endpoint update functionality still works
2. Test trial creation/start with various payloads
3. Confirm error handling doesn't break user workflows
4. Validate WebSocket connection stability

### **Success Criteria**
- All JSON.parse calls protected with error handling
- Request body validation prevents malformed data
- Graceful error recovery for all API failures
- No regression in existing functionality
- Enhanced system resilience and debugging capability

### **Files Summary**
**New Files**: 4
- shared/utils.ts
- server/middleware/validation.ts  
- shared/validation-schemas.ts
- client/src/components/ErrorBoundary.tsx

**Modified Files**: 3
- server/routes.ts (2 changes)
- server/storage.ts (2 remaining changes)
- client/src/lib/queryClient.ts (enhancements)

**Total Scope**: 7 files, ~2 hours implementation time