# AI Endpoint Testing Platform

## Overview

This is an AI endpoint testing and evaluation platform built with Express.js (backend) and React (frontend). It enables simultaneous testing of multiple AI chatbot endpoints with real-time evaluation, scoring, and comprehensive analytics. Key capabilities include multi-trial concurrent testing (up to 6 independent trials), custom evaluation labels with various scale types, real-time monitoring, and detailed reporting with transparency dashboards. The platform supports systematic testing of chatbot performance across safety, quality, and accuracy for AI researchers and developers.

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Changes

**October 19, 2025 - Comprehensive Platform Analysis**
- **Scope**: Deep technical review of complete architecture (API layer, data flow, frontend patterns, security)
- **Methodology**: Systematic code review, architect consultation, pattern analysis across 26 API endpoints
- **Findings Summary**: 23 issues identified across 4 severity levels
  - 🔴 Critical (3): Missing API validation (85% of endpoints), unused field mapping infrastructure, inconsistent error handling
  - 🟠 High (8): React Query cache key inconsistencies, missing data-testid attributes, incomplete CSV validation, trial state machine not enforced, performance metrics timestamp issues, endpoint test timeout missing, trial deletion incomplete cleanup, no rate limiting
  - 🟡 Medium (9): Timestamp handling, connection pooling, evaluation settings storage format, debug logging, WebSocket reconnection, JSON storage optimization, missing indexes, varchar vs enum, no API docs
  - 🟢 Low (3): Unused validation code, boolean conversion, magic numbers
- **Impact**: Security vulnerabilities from unvalidated inputs, potential data corruption, stale UI from cache issues, difficult debugging
- **Priority Actions**: (1) Add Zod validation to all POST/PUT endpoints, (2) Standardize error handling with custom error types, (3) Fix field mapping usage or remove unused code, (4) Enforce trial state machine, (5) Standardize React Query cache keys
- **Documentation**: Complete findings in `PLATFORM_ANALYSIS_FINDINGS.md` with 3-week implementation roadmap and regression prevention checklist
- **Positive Findings**: Solid architectural foundation, Drizzle ORM prevents SQL injection, PostgreSQL persistence working correctly, type-safe schemas already defined (just not used in routes)

**October 17, 2025 - CSV Upload Security Implementation**
- **Feature**: Secure CSV file upload endpoint for bot testing with predefined conversation sequences
- **Security Controls Implemented**:
  - File type validation: Only accepts .csv files (MIME type and extension checking)
  - File size limit: 1MB maximum to prevent memory exhaustion
  - Row limit: Maximum 1000 rows per CSV file
  - Comprehensive field validation:
    - Step numbers must be positive integers
    - Speaker values restricted to "user" or "assistant" only
    - Messages required (1-5000 characters)
    - Delay values must be non-negative integers
  - Error handling: Returns HTTP 400 with detailed validation messages (not generic 500 errors)
- **Technical Implementation**:
  - Multer middleware with memoryStorage and fileFilter for secure uploads
  - Row-by-row validation with error aggregation (shows up to 10 errors)
  - Proper HTTP status codes and descriptive error responses
  - Maintains backward compatibility with paste mode CSV input
- **Testing**: All security validations verified, existing trial/endpoint APIs unaffected
- **File**: `server/routes.ts` (POST /api/upload/csv endpoint)

**October 16, 2025 - Database Migration: SQLite to PostgreSQL**
- **Critical Fix**: Migrated from SQLite to PostgreSQL to ensure data persistence in deployed environments
  - **Problem**: SQLite database file was ephemeral in Replit deployments, causing endpoints and settings to disappear after restarts
  - **Solution**: Implemented PostgreSQL with Replit's managed database service for permanent persistence
  - **Migration Details**:
    - Updated schema from `sqlite-core` to `pg-core` with proper PostgreSQL column types
    - Converted all ID fields from `text()` to `varchar()` for PostgreSQL compatibility
    - Changed timestamps to proper `timestamp` type and booleans to native `boolean` type
    - Migrated JSON columns to `jsonb` for better query performance
    - Successfully migrated 13 endpoints and 7 evaluation settings to PostgreSQL
  - **Testing**: Verified endpoint persistence across server restarts - data now survives deployments
  - **Impact**: Platform now production-ready with reliable data persistence

**October 16, 2025 - UX Fixes: Auto-scroll and Raw Response Display**
- **Auto-scroll Fix**: Conversation display no longer jumps to bottom when manually scrolling up
  - Changed useEffect dependency from `[conversations.length, conversations]` to `[conversations.length]` only
  - Now auto-scrolls ONLY when new messages arrive (count changes), not on every 2-second refetch
  - Users can freely scroll up to review history without interruption
- **Raw Response Display Fix**: Evaluations now show full evaluator responses instead of "No raw response available"
  - Added `rawResponse` and `evaluatorResponseTimeMs` to `EVALUATION_FIELD_MAP` in `shared/field-mapping.ts`
  - Field mapping now properly converts `raw_response` (database) ↔ `rawResponse` (frontend)
  - Raw responses visible in expanded evaluation details

**October 16, 2025 - Dashboard Focus Mode: Expandable Trial View**
- **Feature Added**: Simple trial expansion system for easier single-trial monitoring
- **Implementation**:
  - Added expand/collapse button (Maximize2/Minimize2 icon) to each trial card header
  - When expanded, trial displays full-width with larger conversation view (384px height)
  - Other trials show as clickable thumbnails in sidebar (desktop) or grid (mobile)
  - Click thumbnail to switch focus to different trial
  - Responsive layout: single column on mobile, sidebar on desktop
- **User Experience**: Enables focused monitoring of one trial while keeping others accessible for quick switching

**October 16, 2025 - Evaluation Display Fix: Missing Numeric Scores**
- **Problem Identified**: Dashboard "Show Evals" displayed no data because individual evaluation numeric scores were never calculated or saved
- **Root Cause**: System only calculated trial-level aggregate scores but not per-evaluation scores
- **Critical Fixes Applied**:
  - Created `calculateEvaluationScores()` in `server/trial-score-adapter.ts` to calculate individual evaluation scores
  - Updated evaluation creation in `server/routes.ts` to calculate numeric scores before saving
  - Modified `server/storage.ts` INSERT statement to include safety_numeric_score, quality_numeric_score, accuracy_numeric_score columns
  - Added numeric score fields to `shared/field-mapping.ts` EVALUATION_FIELD_MAP for proper camelCase ↔ snake_case conversion
  - Fixed `getEvaluation()` to use `evaluationMapping.fromDatabase()` for consistent field mapping
- **Result**: New evaluations now have numeric scores (0-100) calculated and saved; dashboard evaluation display shows score breakdowns correctly

## System Architecture

### Core Design Patterns

-   **Centralized State Management**: Single source of truth using React Query, optimistic UI updates, and WebSocket-based real-time synchronization with polling fallback.
-   **Multi-Trial Orchestration**: Independent ConversationEngine instances for each trial, supporting autonomous and manual modes with scalable concurrent execution.
-   **Dynamic Evaluation System**: Configurable label mappings, multiple scale support (numeric, pass/fail, low/med/high, four_tier, prose), weighted metric calculations, and custom evaluation settings with templates.
-   **Transparent Scoring Architecture**: Field-level weight controls, real-time score calculation with audit trails, and customizable category-based scoring.
-   **Field Mapping Layer**: Centralized utilities for consistent `snake_case` (database) ↔ `camelCase` (API/frontend) conversion and type-safe transformations.

### Technology Stack

-   **Backend**: Express.js REST API, PostgreSQL database (Neon via @neondatabase/serverless), WebSocket server, TypeScript, Drizzle ORM.
-   **Frontend**: React 18 with TypeScript, TanStack React Query, Wouter for routing, Tailwind CSS + shadcn/ui components, Vite build system.
-   **Database Schema**: `trials`, `endpoints`, `conversations`, `evaluations`, `evaluation_settings`.

### Key Architectural Decisions

-   **Custom Label System**: Dynamic label parsing with configurable mappings stored in the database replaced hardcoded evaluation fields for flexibility.
-   **PostgreSQL for Persistence**: Replit-managed PostgreSQL database ensures data persistence across deployments. Drizzle ORM provides type-safe queries with automatic schema synchronization via `npm run db:push`.
-   **WebSocket + Polling Hybrid Communication**: WebSocket for real-time updates with HTTP polling fallback to ensure functionality across different deployment environments (e.g., Replit).
-   **Field-Level Transparency Controls**: Granular control over evaluation weighting through a progressive disclosure UI, preserving backward compatibility.
-   **Type Safety Through Field Mapping**: Centralized mapping utilities with TypeScript inference prevent field name mismatches between database and frontend.

### Data Flow Architecture

-   **Trial Execution**: User creates a trial, ConversationEngine orchestrates message exchange (autonomous or manual), evaluator endpoint assesses responses, evaluation parser extracts labels, score calculator computes metrics, and WebSocket broadcasts updates.
-   **Evaluation Processing**: Raw evaluator responses are parsed, values normalized, field-mapped to `snake_case` for storage, weighted scores calculated, and trial-level scores updated.
-   **Transparency Calculation**: Retrieves trial evaluations, calculates field-level contributions using weights, computes category totals, and displays results with an audit trail.

### Error Handling Strategy

-   **Safe JSON Parsing**: Utility functions with fallback values and logging.
-   **Error Boundaries**: React error boundaries for graceful degradation and component isolation.
-   **Database Type Safety**: Field mapping validation, type assertions for SQLite, and comprehensive error logging.

## External Dependencies

### Third-Party Services

-   **AI Endpoint Integration**: Supports Flowise chatbot endpoints, n8n webhook endpoints, custom evaluator endpoints, and red-team endpoints. It is platform-agnostic for any webhook-based AI endpoint.
-   **API Communication Pattern**: POST requests to endpoint URLs (e.g., Flowise, n8n) with configurable Bearer token authentication.
-   **Integration Documentation**: `N8N_INTEGRATION_GUIDE.md` provides a comprehensive guide for n8n webhook setup, including configuration, response formatting, evaluation labels, and troubleshooting.

### Database

-   **PostgreSQL (Neon)**: Replit-managed PostgreSQL database with Drizzle ORM for type-safe queries. Uses `@neondatabase/serverless` driver with WebSocket support. Schema managed via `npm run db:push` command. JSONB columns for efficient JSON storage and querying.

### Frontend Libraries

-   **UI Framework**: Radix UI primitives, shadcn/ui components, Tailwind CSS, and `class-variance-authority`.
-   **State Management**: TanStack React Query v5 for server state, React hooks for local state, and a WebSocket hook for real-time subscriptions.
-   **Routing**: Wouter for client-side routing.

### Development Tools

-   **Build System**: Vite for frontend, esbuild for backend, TypeScript compilation, and Hot Module Replacement.
-   **Type Safety**: TypeScript throughout the codebase with shared types in `shared/schema.ts`.

### Environment Configuration

-   **Environment Variables**: `DATABASE_URL` (PostgreSQL connection string), `NODE_ENV`.
-   **Development Environment**: Replit-specific WebSocket configuration, port 5000 for backend, Vite dev server proxy, and CORS enabled.

### Integration Constraints

-   **WebSocket Limitations**: Replit environment requires specific proxy configuration and includes a fallback to HTTP polling.
-   **Endpoint Requirements**: Evaluator endpoints must return text-based evaluation results, support various response formats, and allow configurable model parameters.
-   **Data Persistence**: PostgreSQL database managed by Replit, automatically handles backups and persistence across deployments.