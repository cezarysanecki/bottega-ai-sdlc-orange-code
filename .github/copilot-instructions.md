# Healthcare App

## Commands
- Run backend: `./run-backend.sh` (embedded PostgreSQL).
- Run frontend: `./run-frontend.sh`.
- Run one backend test class: `cd backend && ./mvnw test -Dtest=<TestClass>`.
- Run integration tests (`*IT`): `cd backend && ./mvnw verify` (requires Docker).

## Gotchas
- Java 22 or newer is required.
- Monetary values use integer cents (`amountCents`), never floating point.

## More
- Setup and troubleshooting: `docs/runbook.md`.
- Architecture: `docs/architecture.md`.
- Maister project context and standards: `.maister/docs/INDEX.md`.

## Explaining Code
When explaining code, use this structure:
- `## What it does`
- `## Why it's built this way`
- `## Known issues`
- `## Related files`
