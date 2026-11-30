# Technology Stack

## Overview
This document describes the technology choices for MedClinic Platform, a full-stack healthcare appointment and billing system built with Spring Boot and React.

## Languages

### Java (22)
- **Usage**: Backend — domain modules, REST/GraphQL APIs, services, integrations
- **Rationale**: Enterprise-grade language with strong typing, mature ecosystem, and excellent Spring Boot support
- **Key Features Used**: Records, pattern matching, sealed classes (Java 22 features, no preview APIs)

### TypeScript (5.4.3)
- **Usage**: Frontend — React components, hooks, API layer, state management
- **Rationale**: Type safety for large frontend codebase, excellent React/IDE integration
- **Key Features Used**: Strict mode, interface-based props, GraphQL codegen integration

### SQL
- **Usage**: Database migrations (Flyway), seed data, stored procedures
- **Rationale**: PostgreSQL-native queries for complex healthcare data models

### Groovy (3.0.19)
- **Usage**: Legacy billing rules engine (`BillingAdjustment.groovy`)
- **Rationale**: Dynamic scripting for configurable billing rules without recompilation

## Frameworks

### Backend

| Framework | Version | Purpose |
|-----------|---------|---------|
| Spring Boot | 3.2.5 | Application framework, auto-configuration, embedded server |
| Spring Data JPA | managed | ORM, repository pattern, query methods |
| Spring Security | managed | JWT authentication, authorization, filter chain |
| Spring GraphQL | managed | GraphQL API layer with typed resolvers |
| Spring Web | managed | REST controllers, request mapping |
| Spring WebFlux | managed | Reactive HTTP client for integrations |
| Spring WS | managed | SOAP client for telehealth integration |
| Spring AOP | managed | Cross-cutting audit logging |
| Spring Cache | managed | Caffeine-based in-memory caching |
| Spring Actuator | managed | Health checks, metrics, monitoring endpoints |
| Flyway | managed | Database schema versioning and migrations |
| MapStruct | 1.5.5 | Compile-time DTO mapping |

### Frontend

| Framework | Version | Purpose |
|-----------|---------|---------|
| React | 18.2.0 | UI component library, virtual DOM |
| React Router | 7.9.3 | Client-side routing with lazy loading |
| React Query | 5.28.4 | Server state management, caching, synchronization |
| Redux Toolkit | 1.9.7 | Client state management (billing domain) |
| Ant Design | 5.16.1 | UI component library (forms, tables, layouts) |
| Vite | 5.1.6 | Build tool, dev server, HMR |
| Axios | 1.6.8 | HTTP client for REST API calls |
| GraphQL | 16.11.0 | GraphQL client for query operations |
| GraphQL Codegen | 6.0.0 | Type generation from GraphQL schema |

### Testing

| Framework | Version | Purpose |
|-----------|---------|---------|
| JUnit 5 | managed | Backend unit and integration testing |
| Mockito | managed | Backend mocking framework |
| Testcontainers | latest | PostgreSQL containers for integration tests |
| Vitest | 1.4.0 | Frontend unit testing |
| React Testing Library | 14.2.1 | Component testing utilities |
| MSW | 2.2.2 | API mocking for frontend tests |
| jsdom | 24.0.0 | DOM environment for frontend tests |

## Database

### PostgreSQL (14)
- **Type**: Relational (RDBMS)
- **ORM**: JPA/Hibernate via Spring Data JPA
- **Migrations**: Flyway (10 versioned migrations, V1 through V10)
- **Rationale**: ACID compliance for healthcare data, JSONB support for flexible fields, mature ecosystem
- **Embedded Mode**: Zonky embedded PostgreSQL (2.0.7) for demo profile — no Docker required
- **Test Mode**: Testcontainers PostgreSQL for isolated integration testing

## Build Tools & Package Management

| Tool | Scope | Notes |
|------|-------|-------|
| Maven (mvnw) | Backend | Wrapper included, no global install needed |
| npm | Frontend | Node 18+ required |
| Vite | Frontend build | Dev server + production bundler |

## Infrastructure

### Containerization
- Docker Compose for external service mocks (`ops/` directory)
- Mock services: Insurance REST API, Telehealth SOAP service, PDF Export
- All disabled in demo mode with fallback implementations

### Spring Profiles
- `demo` — Embedded PostgreSQL, external services disabled
- `test` — Testcontainers PostgreSQL, Flyway clean enabled, AOP disabled

### Monitoring
- Micrometer for metrics collection
- Spring Actuator for health checks (`/actuator/health`)

## Development Tools

### Linting & Formatting
- **ESLint** (8.57.0) with TypeScript plugin for frontend
- **EditorConfig** at project root for cross-editor consistency
- **@typescript-eslint** (6.21.0) for TypeScript-specific rules
- **eslint-plugin-jsx-a11y** (6.8.0) for accessibility checks

### Type Checking
- **TypeScript** (5.4.3) with strict configuration
- **GraphQL Codegen** for type-safe API layer (`src/shared/types/generated.ts`)
- **MapStruct** for compile-time DTO type safety (backend)

## Key Dependencies

### Backend
| Dependency | Version | Purpose |
|-----------|---------|---------|
| jjwt | 0.11.5 | JWT token creation and validation |
| Caffeine | managed | High-performance caching |
| Byte Buddy | 1.17.5 | Runtime instrumentation |
| JAXB/Jakarta | managed | XML processing for SOAP |

### Frontend
| Dependency | Version | Purpose |
|-----------|---------|---------|
| dayjs | 1.11.18 | Date/time manipulation |
| moment | 2.30.1 | Date handling (legacy FullCalendar) |
| jQuery | 3.7.1 | Legacy FullCalendar integration |
| FullCalendar | 3.10.5 | Legacy scheduler component |

## Version Management
- Spring Boot parent POM manages backend dependency versions
- npm `package.json` with pinned versions for frontend
- Maven wrapper (`mvnw`) ensures consistent build tool version
- Java 22 target configured in `pom.xml` compiler settings

---
*Last Updated*: 2026-03-24
*Auto-detected*: All technology versions, frameworks, and dependencies from pom.xml, package.json, configuration files, and source code analysis
