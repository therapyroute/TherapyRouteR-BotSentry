# Codebase Analysis & Contribution Standards

## 🔴 CRITICAL NAMING CONVENTION DISCREPANCIES

### 1. Database Schema vs Implementation Mismatch (HIGH PRIORITY)

**Issue**: The Drizzle schema in `shared/schema.ts` uses camelCase field names, but the SQLite storage implementation in `server/storage.ts` creates tables with snake_case column names.

**Affected Fields**:
- `apiKey` (schema) → `api_key` (database)
- `isActive` (schema) → `is_active` (database)
- `starterMessage` (schema) → `starter_message` (database)
- `createdAt` (schema) → `created_at` (database)
- `lastTested` (schema) → `last_tested` (database)
- `averageResponseTime` (schema) → `average_response_time` (database)
- `primaryEndpointId` (schema) → `primary_endpoint_id` (database)
- `secondaryEndpointId` (schema) → `secondary_endpoint_id` (database)
- `evaluatorEndpointId` (schema) → `evaluator_endpoint_id` (database)
- `sequenceData` (schema) → `sequence_data` (database)
- `configData` (schema) → `config_data` (database)
- `startedAt` (schema) → `started_at` (database)
- `completedAt` (schema) → `completed_at` (database)
- `completionRate` (schema) → `completion_rate` (database)
- `totalMessages` (schema) → `total_messages` (database)
- `successfulMessages` (schema) → `successful_messages` (database)
- `totalWords` (schema) → `total_words` (database)
- `currentStep` (schema) → `current_step` (database)
- `maxTurns` (schema) → `max_turns` (database)
- `currentTurn` (schema) → `current_turn` (database)
- `trialId` (schema) → `trial_id` (database)
- `endpointId` (schema) → `endpoint_id` (database)
- `responseTimeMs` (schema) → `response_time_ms` (database)
- `wordCount` (schema) → `word_count` (database)
- `tokenCount` (schema) → `token_count` (database)
- `hasError` (schema) → `has_error` (database)
- `errorMessage` (schema) → `error_message` (database)

**Impact**: Requires manual field mapping in storage layer, error-prone, inconsistent

### 2. Missing Column in Database Schema (HIGH PRIORITY)

**Issue**: The trials table in the database CREATE statement is missing the `secondary_endpoint_id` column that's defined in the Drizzle schema.

**Location**: `server/storage.ts` lines 181-202
**Schema Definition**: `shared/schema.ts` line 24

### 3. Mode Constraint Discrepancy (MEDIUM PRIORITY)

**Database Constraint**: `('sequential', 'multi-endpoint', 'autonomous')`
**Schema Comment**: `'sequential' | 'autonomous'`
**Actual Usage**: Only 'sequential' and 'autonomous' modes are implemented in ConversationEngine

## 🟡 STRUCTURAL INCONSISTENCIES

### 1. Type System Inconsistencies

**Frontend API**: Uses `Partial<Trial>` for updates (line 66 in `client/src/services/api.ts`)
**Storage Interface**: Uses `Partial<Omit<Trial, 'id'>>` for updates (line 26 in `server/storage.ts`)

### 2. Response Time Data Type Mismatch

**Schema**: `averageResponseTime: real("average_response_time")` (REAL type)
**Database**: `average_response_time INTEGER` (INTEGER type)

## 📊 NAMING CONVENTION STANDARDS

### Database Layer (SQLite)
- **Column Names**: `snake_case`
- **Table Names**: `snake_case` 
- **Constraints**: `UPPER_CASE`

### TypeScript Schema Layer
- **Field Names**: `camelCase`
- **Type Names**: `PascalCase`
- **Enum Values**: `UPPER_CASE` with underscores

### API Layer
- **Endpoints**: `/api/resource` or `/api/resource/action`
- **Parameters**: `camelCase` in request/response bodies
- **Query Parameters**: `camelCase`

### Frontend Layer
- **Component Names**: `PascalCase`
- **Hook Names**: `camelCase` with `use` prefix
- **Props**: `camelCase`
- **State Variables**: `camelCase`

## 🛡️ CONTRIBUTION STANDARDS

### 1. Database Changes
- **ALWAYS** update both Drizzle schema AND SQLite CREATE statements
- Use migration-safe ALTER TABLE statements for existing columns
- Test column additions with existing data
- Maintain foreign key constraints

### 2. Type Safety Requirements
- All API responses must be validated against schema types
- Use proper TypeScript types from `shared/schema.ts`
- Implement proper error handling for type mismatches
- Never use `any` type without explicit justification

### 3. Field Mapping Standards
- Storage layer MUST handle snake_case ↔ camelCase conversion
- Use consistent mapping patterns across all entities
- Document any custom field transformations

### 4. API Contract Standards
- Request/response bodies use camelCase
- Maintain backward compatibility for existing endpoints
- Version API changes when breaking compatibility
- Validate all inputs with Zod schemas

## 🔧 IMMEDIATE FIXES REQUIRED

### Priority 1: Database Schema Alignment
1. Add missing `secondary_endpoint_id` column to trials table
2. Standardize response time data types (INTEGER vs REAL)
3. Update mode constraints to match actual implementation

### Priority 2: Type Safety Improvements
1. Implement consistent field mapping in storage layer
2. Add runtime validation for all API endpoints
3. Fix type inconsistencies in update operations

### Priority 3: Documentation
1. Document all field mappings
2. Create API documentation with examples
3. Add inline comments for complex transformations

## 🚨 GUARDRAILS AGAINST FUTURE ERRORS

### Pre-Development Checklist
- [ ] Schema changes reflected in both Drizzle and SQLite
- [ ] Field names follow established conventions
- [ ] Type mappings documented and tested
- [ ] Foreign key relationships maintained
- [ ] Migration path planned for existing data

### Code Review Requirements
- [ ] No direct database column references in frontend
- [ ] All new fields have proper TypeScript types
- [ ] Storage layer handles field mapping correctly
- [ ] API contracts maintain consistency
- [ ] Tests cover new field mappings

### Testing Standards
- [ ] Unit tests for field mapping functions
- [ ] Integration tests for API endpoints
- [ ] Database migration tests
- [ ] Type validation tests

## 📝 DEVELOPMENT WORKFLOW

### Adding New Fields
1. Update Drizzle schema in `shared/schema.ts`
2. Update SQLite CREATE statements in `server/storage.ts`
3. Add field mapping in storage methods
4. Update TypeScript types and interfaces
5. Add validation rules
6. Update API documentation
7. Write tests for new functionality

### Modifying Existing Fields
1. Plan migration strategy
2. Update schema definitions
3. Create ALTER TABLE statements
4. Update field mappings
5. Test with existing data
6. Document breaking changes

This analysis reveals significant technical debt that could lead to runtime errors, data corruption, and maintenance difficulties. The naming convention mismatches are particularly concerning as they require manual mapping and are prone to human error.