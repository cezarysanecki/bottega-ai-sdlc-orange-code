## Backend Architecture

### Domain Module Organization
Backend organized as domain modules under `com.clinictraining`:
- `appointment` -- scheduling, slots, rooms, reminders, telehealth
- `billing` -- encounters, invoices, payments, procedures
- `patient` -- patient/provider directories, queries
- `integration` -- external service clients
- `legacy` -- Groovy billing rules engine
- `shared` -- cross-cutting utilities

Application layer under `com.clinictraining.medbackend`:
- `web` -- REST controllers
- `graphql` -- resolvers
- `security` -- JWT auth
- `audit` -- AOP logging
- `config` -- infrastructure configuration

### Component Scan Base Package
`@SpringBootApplication` scans all of `com.clinictraining`, not just `com.clinictraining.medbackend`. New packages must be under `com.clinictraining` to be auto-discovered.

### Spring Profiles
- `demo` -- Embedded PostgreSQL, external services disabled with fallbacks
- `test` -- Testcontainers PostgreSQL, Flyway clean enabled, AOP disabled
