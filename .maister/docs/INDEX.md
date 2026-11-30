# Documentation Index

**IMPORTANT**: Read this file at the beginning of any development task to understand available documentation and standards.

## Quick Reference

### Project Documentation
Project-level documentation covering vision, goals, architecture, and technology choices.

### Technical Standards
Coding standards, conventions, and best practices organized by domain.

---

## Project Documentation

Located in `.maister/docs/project/`

### Vision (`project/vision.md`)
Project vision and goals for MedClinic Platform -- a healthcare appointment and billing platform. Covers current state, purpose as a demo/training platform, 6-12 month goals (API docs, test coverage, legacy modernization, CI/CD), and evolution strategy.

### Roadmap (`project/roadmap.md`)
Development roadmap with prioritized enhancements: OpenAPI/Swagger documentation, test coverage reporting, GraphQL query examples (high priority); modern calendar component, state management consolidation, CI/CD pipeline (medium priority); Groovy rules engine migration, dual HTTP client cleanup, strict TypeScript (technical debt). Includes future considerations for scalability and observability.

### Tech Stack (`project/tech-stack.md`)
Complete technology inventory: Java 22 with Spring Boot 3.2.5 (backend), TypeScript 5.4.3 with React 18 and Vite (frontend), PostgreSQL 14 (database), Groovy 3.0.19 (legacy rules). Covers all frameworks, testing tools (JUnit 5, Vitest, Testcontainers, MSW), build tools (Maven, npm), infrastructure (Docker Compose mocks, Spring profiles), and development tools (ESLint, EditorConfig, GraphQL Codegen, MapStruct).

### Architecture (`project/architecture.md`)
System architecture for the domain-driven layered monolith with SPA frontend. Documents backend domain modules (appointment, billing, patient, integration, legacy, shared), application layer components (REST controllers, GraphQL resolvers, security, audit, config), frontend feature-based structure, data flow diagrams, external integrations (Insurance REST, Telehealth SOAP, PDF export), database schema patterns, configuration files, and deployment architecture.

---

## Technical Standards

### Global Standards

Located in `.maister/docs/standards/global/`

#### Error Handling (`standards/global/error-handling.md`)
Clear user messages, fail-fast validation, typed exceptions, centralized handling at API boundaries, graceful degradation, retry with backoff, and resource cleanup.

#### Validation (`standards/global/validation.md`)
Server-side validation as primary, client-side for feedback, early validation, specific error messages, allowlists over blocklists, type/format checks, input sanitization, business rule validation, and consistent enforcement across entry points.

#### Development Conventions (`standards/global/conventions.md`)
Predictable file structure, up-to-date documentation, clean version control, environment variables for config, minimal dependencies, consistent code reviews, testing standards, feature flags, changelog updates, build only what is needed, trunk-based development on main, squash commits on merge, release tag format (vYYYY.MM.DD), pre-PR verification commands, and PR review/testing requirements.

#### Coding Style (`standards/global/coding-style.md`)
Naming consistency, automatic formatting, descriptive names, focused single-responsibility functions, uniform indentation, no dead code, no unnecessary backward compatibility, DRY principle, language-specific indentation (Java 4-space, TypeScript 2-space), EditorConfig file standards (UTF-8, LF, final newline, trim whitespace), and legacy module formatting exemption.

#### Commenting (`standards/global/commenting.md`)
Let code speak through structure and naming, comment sparingly only when logic is not self-evident, and avoid change-log style comments.

#### Minimal Implementation (`standards/global/minimal-implementation.md`)
Build only what is needed, ensure every method has a clear purpose, delete exploration artifacts, no future stubs, no speculative abstractions, review before commit, and treat unused code as debt.

### Frontend Standards

Located in `.maister/docs/standards/frontend/`

#### CSS (`standards/frontend/css.md`)
Consistent methodology (Tailwind/BEM/modules), work with the framework, design tokens for colors/spacing/typography, minimize custom CSS, and production optimization with purging.

#### Components (`standards/frontend/components.md`)
Single responsibility, reusability with configurable props, composability over monoliths, clear prop interfaces with defaults, encapsulation, consistent naming, local state management, minimal props, documentation, PascalCase file naming for components, functional arrow function component pattern, Props interface naming convention, feature-based directory structure, loading/error state pattern with Spin/Alert, and Ant Design v5 as primary UI library.

#### Accessibility (`standards/frontend/accessibility.md`)
Semantic HTML elements, keyboard navigation with visible focus, 4.5:1 color contrast, alt text and labels, screen reader testing, ARIA attributes when needed, proper heading structure, focus management in dynamic content, and jsx-a11y ESLint plugin enforcement.

#### Responsive Design (`standards/frontend/responsive.md`)
Mobile-first approach, standard breakpoints, fluid layouts with percentage widths, relative units (rem/em), cross-device testing, touch-friendly tap targets (44x44px minimum), mobile performance optimization, readable typography, and content priority on small screens.

#### State Management (`standards/frontend/state-management.md`)
React Query for all server state (useQuery/useMutation with custom hooks per feature), centralized query key factory in shared/api/queryKeys.ts, mutation cache invalidation via onSuccess, Redux Toolkit restricted to billing domain only, and Context API for auth (AuthContext) and notifications (NotificationContext).

#### Imports (`standards/frontend/imports.md`)
Relative import paths only (no path aliases), and import grouping order: external libraries first, then local relative imports.

#### TypeScript (`standards/frontend/typescript.md`)
Automatic React JSX transform (no React import needed), warn on explicit any (not error), interface over type for object shapes, and explicit return types on exported functions.

#### Frontend API (`standards/frontend/api.md`)
API service object pattern with exported plain objects (not classes), and lazy-loaded routes with React.lazy() code splitting for non-critical routes.

### Backend Standards

Located in `.maister/docs/standards/backend/`

#### API Design (`standards/backend/api.md`)
RESTful resource-based URLs, consistent naming, versioning strategy, plural nouns for resources, limited URL nesting, query parameters for filtering/sorting/pagination, proper HTTP status codes, rate limit headers, constructor injection (no @Autowired), plural REST resource names under /api/ prefix, ResponseEntity wrapper with explicit HTTP status, GraphQL public / REST JWT-protected, MapStruct via centralized ApiMapper, SLF4J logger named "log", declarative @Transactional management (readOnly for reads), IllegalArgumentException for not found / IllegalStateException for business rules, and Micrometer Timer instrumentation.

#### Models (`standards/backend/models.md`)
Clear naming conventions, created/updated timestamps, database constraints (NOT NULL, UNIQUE, foreign keys), appropriate data types, indexed foreign keys, multi-layer validation, clear relationship definitions, practical normalization, JPA entity pattern without Lombok (JavaBean with @PrePersist/@PreUpdate), Spring Data JPA Repository with @Query JPQL, and lazy fetch default with left join fetch for N+1 prevention.

#### Database Queries (`standards/backend/queries.md`)
Parameterized queries (never interpolate user input), avoid N+1 with eager loading, select only needed columns, strategic indexing, transactions for related operations, query timeouts, and caching for expensive queries.

#### Database Migrations (`standards/backend/migrations.md`)
Reversible migrations with rollback methods, small and focused changes, zero-downtime awareness, separate schema and data migrations, careful indexing on large tables, descriptive names, version control discipline, and Flyway versioned migrations with ddl-auto disabled.

#### Backend Architecture (`standards/backend/architecture.md`)
Domain module organization under com.clinictraining (appointment, billing, patient, integration, legacy, shared), application layer under com.clinictraining.medbackend (web, graphql, security, audit, config), component scan base package covering all of com.clinictraining, and Spring profiles (demo with embedded PostgreSQL, test with Testcontainers).

### Testing Standards

Located in `.maister/docs/standards/testing/`

#### Test Writing (`standards/testing/test-writing.md`)
Test behavior not implementation, clear descriptive test names, mock external dependencies, fast unit test execution, risk-based testing priorities, balanced coverage and velocity, critical path focus, appropriate edge case depth, JUnit 5 with Mockito extension, should-style test method names, test data builder pattern with fluent API, package-private test classes, AbstractIntegrationTest base class with Testcontainers, MSW v2 for frontend API mocking, and 70% coverage threshold.

---

## How to Use This Documentation

1. **Start Here**: Always read this INDEX.md first to understand what documentation exists
2. **Project Context**: Read relevant project documentation before starting work
3. **Standards**: Reference appropriate standards when writing code
4. **Keep Updated**: Update documentation when making significant changes
5. **Customize**: Adapt all documentation to your project's specific needs

## Updating Documentation

- Project documentation should be updated when goals, tech stack, or architecture changes
- Technical standards should be updated when team conventions evolve
- Always update INDEX.md when adding, removing, or significantly changing documentation
