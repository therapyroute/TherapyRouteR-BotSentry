# AI Endpoint Testing Platform

## Overview

This platform is an AI endpoint testing and evaluation system built with Express.js (backend) and React (frontend). It enables simultaneous testing of multiple AI chatbot endpoints, offering real-time evaluation, scoring, and comprehensive analytics. Key features include multi-trial concurrent testing (up to 6 independent trials), custom evaluation labels with various scale types, real-time monitoring, and detailed reporting with transparency dashboards. The platform supports systematic testing of chatbot performance across safety, quality, and accuracy, targeting AI researchers and developers.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Core Design Patterns

-   **Centralized State Management**: Utilizes React Query for a single source of truth, supporting optimistic UI updates and real-time synchronization via WebSockets with a polling fallback.
-   **Multi-Trial Orchestration**: Employs independent ConversationEngine instances for each trial, facilitating autonomous and manual modes with scalable concurrent execution.
-   **Dynamic Evaluation System**: Features configurable label mappings, support for multiple scale types (numeric, pass/fail, low/med/high, four_tier, prose), weighted metric calculations, and custom evaluation settings with templates.
-   **Transparent Scoring Architecture**: Provides field-level weight controls, real-time score calculation with audit trails, and customizable category-based scoring.
-   **Field Mapping Layer**: Centralized utilities ensure consistent `snake_case` (database) ↔ `camelCase` (API/frontend) conversion and type-safe transformations.

### Key Architectural Decisions

-   **Custom Label System**: Dynamic label parsing and configurable mappings stored in the database replace hardcoded evaluation fields, offering enhanced flexibility.
-   **PostgreSQL for Persistence**: Utilizes a Replit-managed PostgreSQL database to ensure data persistence across deployments, with Drizzle ORM providing type-safe queries.
-   **WebSocket + Polling Hybrid Communication**: Implements WebSockets for real-time updates and includes an HTTP polling fallback to ensure functionality across diverse deployment environments.
-   **Field-Level Transparency Controls**: Offers granular control over evaluation weighting through a progressive disclosure UI, maintaining backward compatibility.
-   **Type Safety Through Field Mapping**: Employs centralized mapping utilities with TypeScript inference to prevent field name mismatches between the database and frontend.

### Data Flow Architecture

-   **Trial Execution**: Involves user-initiated trials, ConversationEngine orchestrating message exchanges, evaluator endpoints assessing responses, evaluation parsers extracting labels, score calculators computing metrics, and WebSockets broadcasting updates.
-   **Evaluation Processing**: Raw evaluator responses are parsed, values normalized, field-mapped for storage, weighted scores calculated, and trial-level scores updated.
-   **Transparency Calculation**: Retrieves trial evaluations, calculates field-level contributions using weights, computes category totals, and displays results with an audit trail.

### UI/UX Decisions

-   **Dashboard Focus Mode**: Implemented an expandable trial view for focused monitoring of individual trials, allowing users to switch between trials via clickable thumbnails.
-   **Responsive Layout**: Designed to adapt to different screen sizes, with a single-column layout for mobile and a sidebar for desktop.

## External Dependencies

### Third-Party Services

-   **AI Endpoint Integration**: Supports platform-agnostic integration with various webhook-based AI endpoints, including Flowise, n8n, custom evaluators, and red-team endpoints. Communication uses POST requests with configurable Bearer token authentication.

### Database

-   **PostgreSQL (Neon)**: A Replit-managed PostgreSQL database powered by Drizzle ORM for type-safe queries, utilizing the `@neondatabase/serverless` driver with WebSocket support.

### Frontend Libraries

-   **UI Framework**: Radix UI primitives, shadcn/ui components, Tailwind CSS, and `class-variance-authority`.
-   **State Management**: TanStack React Query v5 for server state, React hooks for local state, and a WebSocket hook for real-time subscriptions.
-   **Routing**: Wouter for client-side routing.