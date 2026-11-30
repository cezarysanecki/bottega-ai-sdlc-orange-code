# System Architecture

## Overview
MedClinic Platform follows a domain-driven layered architecture with a Spring Boot monolith backend serving dual APIs (REST + GraphQL) and a React single-page application frontend. The system is organized around healthcare domain modules with clear separation between domain logic and application concerns.

## Architecture Pattern
**Pattern**: Domain-Driven Layered Monolith + SPA Frontend

The backend separates domain modules (appointment, billing, patient) from the application layer (controllers, resolvers, security). Each domain module encapsulates its own entities, repositories, services, and DTOs. The frontend mirrors this with feature-based organization where each feature owns its pages, components, and hooks.

## System Structure

### Backend — Domain Modules (`com.clinictraining`)

#### Appointment Module
- **Location**: `backend/src/main/java/com/clinictraining/appointment/`
- **Purpose**: Scheduling, time slots, rooms, appointment notes, reminders, telehealth sessions
- **Key Entities**: Appointment, Room, AppointmentNote, TelehealthSession

#### Billing Module
- **Location**: `backend/src/main/java/com/clinictraining/billing/`
- **Purpose**: Encounters, invoices, payments, procedures, billing calculations
- **Key Entities**: Encounter, Invoice, Payment, Procedure

#### Patient Module
- **Location**: `backend/src/main/java/com/clinictraining/patient/`
- **Purpose**: Patient and provider directories, query services
- **Key Entities**: Patient, Provider, InsurancePlan

#### Integration Module
- **Location**: `backend/src/main/java/com/clinictraining/integration/`
- **Purpose**: External service clients (Insurance REST, Telehealth SOAP, PDF export)
- **Pattern**: Client interfaces with fallback implementations for demo mode

#### Legacy Module
- **Location**: `backend/src/main/java/com/clinictraining/legacy/`
- **Purpose**: Groovy-based billing rules engine
- **Key Files**: `BillingRulesEngine.java` loads `scripts/BillingAdjustment.groovy`

#### Shared Module
- **Location**: `backend/src/main/java/com/clinictraining/shared/`
- **Purpose**: Cross-cutting utilities (ClinicClock, etc.)

### Backend — Application Layer (`com.clinictraining.medbackend`)

| Component | Location | Purpose |
|-----------|----------|---------|
| REST Controllers | `web/` | `/api/*` endpoints with JWT protection |
| GraphQL Resolvers | `graphql/` | Public GraphQL endpoint at `/graphql` |
| Security | `security/` | JWT filter, Spring Security config (stateless) |
| Audit | `audit/` | AOP-based API call logging, repository audit |
| Config | `config/` | CORS, Caffeine cache, embedded PG, SOAP config |
| Bootstrap | `bootstrap/` | `DataBootstrapRunner` seeds data on startup |
| Services | `payments/`, `insurance/`, `telehealth/`, `reminder/` | Application-level orchestration |

### Frontend — React SPA (`frontend/med-frontend/src/`)

| Feature | Location | Purpose |
|---------|----------|---------|
| Appointments | `features/appointments/` | Scheduling UI, calendar views |
| Auth | `features/auth/` | Login, token management |
| Billing | `features/billing/` | Invoice management, payments |
| Dashboard | `features/dashboard/` | Overview metrics and navigation |
| Encounters | `features/encounters/` | Clinical encounter management |
| Patients | `features/patients/` | Patient directory and profiles |
| Providers | `features/providers/` | Provider directory |
| Telehealth | `features/telehealth/` | Video session management |
| Notifications | `features/notifications/` | Alert and notification system |

**Shared Layer** (`src/shared/`): API services, query keys, HTTP clients, generated GraphQL types, reusable UI components.

**App Layer** (`src/app/`): Routes (lazy-loaded with code splitting), layout, context providers (Auth, Notifications).

## Data Flow

```
Browser (React SPA)
  │
  ├── REST (/api/*) ──→ JWT Filter ──→ Controllers ──→ Services ──→ Repositories ──→ PostgreSQL
  │                                                       │
  │                                                       ├──→ Integration Clients (Insurance, Telehealth, PDF)
  │                                                       └──→ Billing Rules Engine (Groovy)
  │
  └── GraphQL (/graphql) ──→ Resolvers ──→ Services ──→ Repositories ──→ PostgreSQL
```

- **REST** (`/api/**`): JWT-protected CRUD operations, mapped through MapStruct DTOs
- **GraphQL** (`/graphql`): Publicly accessible, typed resolvers for complex queries
- **Frontend**: React Query manages server state caching; Redux handles billing domain state
- **Auth**: Token obtained via `/api/auth/token`, included in subsequent REST requests

## External Integrations

| Service | Protocol | Purpose | Demo Mode |
|---------|----------|---------|-----------|
| Insurance API | REST | Eligibility verification | Fallback mock |
| Telehealth Service | SOAP | Video session management | Disabled |
| PDF Export | REST | Document generation | Disabled |

Mock implementations in `ops/` directory via Docker Compose. All disabled in demo profile with graceful fallbacks.

## Database Schema

- **Migrations**: Flyway versioned migrations in `backend/src/main/resources/db/migration/` (V1 through V10)
- **Seed Data**: SQL and JSON fixtures in `backend/src/main/resources/seed/`
- **Key Patterns**: UUID + unique codes for natural identifiers, JSONB for flexible fields (equipment, emergency contacts)
- **Core Tables**: patients, providers, appointments, rooms, encounters, invoices, payments, insurance_plans, telehealth_sessions

## Configuration

| Mechanism | Location | Purpose |
|-----------|----------|---------|
| `application.yaml` | `backend/src/main/resources/` | Base configuration |
| `application-demo.yaml` | `backend/src/main/resources/` | Embedded PostgreSQL, disabled integrations |
| `application-test.yaml` | `backend/src/main/resources/` | Testcontainers, Flyway clean, AOP disabled |
| `vite.config.ts` | `frontend/med-frontend/` | Dev server proxy (`/api`, `/graphql` → backend) |
| `.editorconfig` | Project root | Cross-editor code style |
| `.eslintrc.cjs` | `frontend/med-frontend/` | Frontend linting rules |

## Deployment Architecture

### Local Development
- **Backend**: `./run-backend.sh` starts Spring Boot with embedded PostgreSQL (demo profile)
- **Frontend**: `./run-frontend.sh` starts Vite dev server with proxy to backend
- **Ports**: Frontend on 5173, Backend on 8080

### Testing
- **Backend**: Testcontainers spins up disposable PostgreSQL instances; `@Transactional` ensures test isolation
- **Frontend**: Vitest with jsdom, MSW for API mocking

---
*Based on codebase analysis performed 2026-03-24*
