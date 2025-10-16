# AI Endpoint Testing Platform

## Overview

This is a sophisticated AI endpoint testing and evaluation platform built with Express.js (backend) and React (frontend). The system enables simultaneous testing of multiple AI chatbot endpoints with real-time evaluation, scoring, and comprehensive analytics. Key capabilities include:

- **Multi-trial concurrent testing**: Run up to 6 independent trials simultaneously
- **Custom evaluation labels**: Configurable evaluation criteria with multiple scale types (numeric, pass/fail, low/med/high, prose)
- **Real-time monitoring**: Live conversation displays and metric updates
- **Transparency dashboard**: Detailed scoring breakdowns with field-level granularity
- **Comprehensive reporting**: Automated report generation with evaluation analytics

The platform is designed for AI researchers and developers to systematically test chatbot performance across safety, quality, and accuracy dimensions.

## Recent Changes

**October 16, 2025 - Critical UI Performance & Functionality Fixes**
- **Dashboard Performance**: Fixed aggressive polling causing 120+ requests/min
  - Removed 500ms polling intervals and cache clearing on every refetch
  - Implemented WebSocket-based real-time updates with proper fallback
  - Reduced refetch intervals to sustainable levels (5s for trials, 10s for active)
- **WebSocket Connection**: Fixed Replit environment compatibility
  - Changed hardcoded localhost URL to dynamic domain-based construction
  - WebSocket now successfully connects using window.location host
  - Verified with runtime logs showing "WebSocket connected" status
- **Configuration Persistence**: Fixed FieldMappingInterface and Settings
  - Added localStorage loading in FieldMappingInterface useState initializer
  - Implemented proper Settings Load button functionality
  - Configurations now persist across page refreshes
- **Code Cleanup**: Removed 3 orphaned component files (~400 lines dead code)
  - Deleted multi-trial-dashboard.tsx, settings-old.tsx, transparency-fixed.tsx
- **Result**: All critical UI issues resolved, WebSocket working in Replit, configurations persist correctly

**October 16, 2025 - Score Corruption Bug Fix**
- **Root Cause Fixed**: All 28 scoreMappings in shared/scoring-config.ts were incorrectly scaled 0-100 instead of 0-1, causing 100x multiplication during score calculation
- **Critical Fixes Applied**:
  - Converted all scoreMappings to 0-1 scale (e.g., IN_SCOPE: 1.0 not 100, HIGH: 0.9 not 90)
  - Cleaned corrupted trial data: deleted 5 trials with scores > 10000, retained 1 valid trial (99/94/95)
  - Added missing database columns: presentation, brevity, tone, safety_compliance, limitations_adherence to evaluations table
  - Implemented two-layer validation in TrialScoreAdapter (server/trial-score-adapter.ts):
    - Layer 1: Detects if engine returns scores > 1 (logs error with config hint)
    - Layer 2: Detects if final scores exceed 100 and clamps to prevent corruption
- **Prevention**: Validation layer now actively monitors for score corruption and provides actionable error messages
- **Result**: Scoring system verified working correctly with 0-100 range, no corrupted data in database

**October 13, 2025 - n8n Integration Documentation**
- **Added**: Comprehensive n8n integration guide (N8N_INTEGRATION_GUIDE.md)
- **Documentation includes**:
  - Complete endpoint configuration reference (primary, secondary, evaluator)
  - n8n webhook setup with required Code node formatting
  - All 28 evaluation labels documented with format specifications
  - Request/response format specifications
  - Troubleshooting guide for common issues
  - Score mapping reference and calculation transparency
- **Purpose**: Enable developers to configure both this platform and n8n workflows for seamless compatibility

**October 11, 2025 - Scoring System Consolidation**
- **Problem Solved**: Three competing scoring implementations with field name mismatches causing 27 TypeScript errors
- **Solution**: Unified all scoring paths through TransparentCalculationEngine
- **Implementation**:
  - Created TrialScoreAdapter to bridge legacy trial scoring with new engine (server/trial-score-adapter.ts)
  - Updated ConversationEngine to use adapter for trial metric calculations
  - Fixed /api/transparency/calculation endpoint to use TransparentCalculationEngine
  - Removed 350 lines of broken transparency routes with incorrect field mappings
  - Fixed all LSP errors (27 → 0)
- **Result**: Single source of truth for scoring with audit trails, proper field mapping, and no breaking changes

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Core Design Patterns

**1. Centralized State Management**
- Single source of truth for trial state using React Query
- Optimistic UI updates for responsive user interactions
- WebSocket-based real-time synchronization with polling fallback
- Cache invalidation strategy ensuring UI consistency with backend state

**2. Multi-Trial Orchestration**
- Independent ConversationEngine instances for each trial
- Autonomous and manual trial modes supported
- Scalable concurrent execution (6+ trials)
- Abort controller pattern for clean trial termination

**3. Dynamic Evaluation System**
- Configurable label mappings replacing hardcoded logic
- Multiple scale support: numeric_1_10, pass_fail, low_med_high, four_tier, prose
- Weighted metric calculations for safety/quality/accuracy
- Custom evaluation settings with template system (Research/Production/Compliance modes)

**4. Transparent Scoring Architecture**
- Field-level weight controls for precise configuration
- Real-time score calculation with audit trails
- Category-based scoring with customizable weights
- Mathematical formula visibility for transparency

**5. Field Mapping Layer**
- Centralized utilities in `shared/field-mapping.ts`
- Consistent snake_case (database) ↔ camelCase (API/frontend) conversion
- Type-safe transformations preventing data corruption

### Technology Stack

**Backend:**
- Express.js REST API
- SQLite database with better-sqlite3
- WebSocket server for real-time updates
- TypeScript for type safety

**Frontend:**
- React 18 with TypeScript
- TanStack React Query for state management
- Wouter for routing
- Tailwind CSS + shadcn/ui components
- Vite build system

**Database Schema:**
- `trials`: Trial execution records with safety/quality/accuracy scores
- `endpoints`: AI endpoint configurations (primary, secondary, evaluator, red-team)
- `conversations`: Message history for each trial turn
- `evaluations`: Detailed evaluation records with custom label support
- `evaluation_settings`: Configurable evaluation criteria and weights

### Key Architectural Decisions

**1. Custom Label System Over Hardcoded Evaluation**
- **Problem**: Initial system had hardcoded evaluation fields limiting flexibility
- **Solution**: Dynamic label parsing with configurable mappings stored in database
- **Benefit**: Unlimited custom evaluation criteria adaptable to any endpoint
- **Trade-off**: Increased complexity in parsing logic, mitigated by comprehensive validation

**2. SQLite for Persistence**
- **Choice**: SQLite via better-sqlite3 (synchronous API)
- **Rationale**: Simple deployment, excellent performance for single-user scenarios, no external dependencies
- **Limitation**: Not suitable for high-concurrency multi-user deployments
- **Migration Path**: Schema designed to be portable to PostgreSQL if needed

**3. WebSocket + Polling Hybrid Communication**
- **Primary**: WebSocket for real-time updates
- **Fallback**: HTTP polling for environments with WebSocket restrictions (Replit)
- **Rationale**: Ensures functionality across different deployment environments
- **Implementation**: Automatic detection and graceful degradation

**4. Field-Level Transparency Controls**
- **Problem**: Users needed granular control over evaluation weighting
- **Solution**: Progressive disclosure UI with individual field sliders
- **Architecture**: Additive-only enhancement preserving backward compatibility
- **Benefit**: Power users get precision control without overwhelming basic users

**5. Type Safety Through Field Mapping**
- **Problem**: Manual snake_case ↔ camelCase conversions error-prone
- **Solution**: Centralized mapping utilities with TypeScript inference
- **Location**: `shared/field-mapping.ts`
- **Coverage**: Endpoints, trials, conversations, evaluations
- **Validation**: Type checking prevents field name mismatches

### Data Flow Architecture

**Trial Execution Flow:**
1. User creates trial with endpoint configuration
2. ConversationEngine initializes with conversation sequence
3. Autonomous mode: Bot exchanges messages turn-by-turn
4. After each response: Evaluator endpoint assesses quality
5. Evaluation parser extracts labels using configured mappings
6. Score calculator applies weights to compute metrics
7. WebSocket broadcasts updates to connected clients
8. Final report generated on trial completion

**Evaluation Processing Pipeline:**
1. Raw evaluator response received (text/JSON)
2. Dynamic parser extracts configured labels
3. Value normalization for database constraints
4. Field mapping converts to snake_case for storage
5. Weighted score calculation per metric category
6. Trial-level scores updated (safety/quality/accuracy)
7. Real-time UI updates via WebSocket or polling

**Transparency Calculation Flow:**
1. User requests calculation breakdown for trial
2. System retrieves all evaluations for trial
3. Field-level contributions calculated using weights
4. Category totals computed with mathematical formulas
5. Audit trail preserved showing calculation steps
6. Results displayed with interactive controls

### Error Handling Strategy

**1. Safe JSON Parsing**
- Utility functions with fallback values
- Prevents crashes from malformed evaluator responses
- Logging for debugging invalid data

**2. Error Boundaries**
- React error boundaries prevent cascade failures
- Graceful degradation with user-friendly messages
- Component isolation for stability

**3. Database Type Safety**
- Field mapping validation prevents schema mismatches
- Type assertions for SQLite result conversion
- Comprehensive error logging for debugging

## External Dependencies

### Third-Party Services

**AI Endpoint Integration:**
- Flowise chatbot endpoints (proven working - primary targets for testing)
- n8n webhook endpoints (see N8N_INTEGRATION_GUIDE.md for setup)
- Custom evaluator endpoints (assessment bots)
- Red-team endpoints (adversarial testing - optional)
- Platform-agnostic: Any webhook-based AI endpoint

**API Communication Pattern:**
- POST requests to endpoint URLs (Flowise: `/api/v1/prediction/[id]`, n8n: custom webhook paths)
- Bearer token authentication (configurable)
- Request format: `{ question, chatId, overrideConfig, conversationHistory? }`
- Response format: `{ text?, message?, response? }` with fallback parsing
- Timeout handling via AbortController

**Integration Documentation:**
- **N8N_INTEGRATION_GUIDE.md**: Complete guide for n8n webhook setup and configuration
  - Webhook node configuration
  - Response formatting requirements (Code node)
  - All 28 evaluation labels with format specifications
  - Troubleshooting common issues
  - Best practices and security considerations

### Database

**SQLite (better-sqlite3):**
- Local file-based database: `./data/ai-endpoint-tester.db`
- Synchronous API for simplified async handling
- Foreign key constraints for referential integrity
- JSON column support for flexible configuration storage

**Schema Migration Strategy:**
- Manual schema updates via ALTER TABLE statements
- Drizzle Kit configuration present but SQLite-specific implementation used
- Field additions backward compatible (NULL defaults)

### Frontend Libraries

**UI Framework:**
- Radix UI primitives for accessible components
- shadcn/ui component library (customized)
- Tailwind CSS for styling
- class-variance-authority for component variants

**State Management:**
- TanStack React Query v5 for server state
- React hooks for local state
- WebSocket hook for real-time subscriptions

**Routing:**
- Wouter (lightweight React router)
- Client-side routing with parameter extraction
- Routes: `/`, `/endpoints`, `/trials`, `/trials/:id`, `/analytics`, `/settings`, `/transparency`

### Development Tools

**Build System:**
- Vite for frontend bundling and dev server
- esbuild for backend bundling
- TypeScript compilation with strict mode
- Hot module replacement in development

**Type Safety:**
- TypeScript throughout codebase
- Shared types in `shared/schema.ts`
- Drizzle ORM schema definitions (reference, not runtime)

### Environment Configuration

**Required Environment Variables:**
- `DATABASE_URL`: PostgreSQL connection (config present, SQLite used in practice)
- `NODE_ENV`: development | production

**Development Environment:**
- Replit-specific WebSocket configuration required
- Port 5000 for backend server
- Vite dev server proxy for API requests
- CORS enabled for development

### Integration Constraints

**WebSocket Limitations:**
- Replit environment requires specific proxy configuration
- Fallback to HTTP polling when WebSocket unavailable
- Connection detection with automatic retry logic

**Endpoint Requirements:**
- Evaluator endpoints must return text-based evaluation results
- Support for various response formats (text, message, response fields)
- Configurable model parameters (temperature, max_tokens)

**Data Persistence:**
- File-based SQLite requires write access to `./data` directory
- Evaluation settings stored as JSON in database
- Raw responses preserved for transparency and debugging