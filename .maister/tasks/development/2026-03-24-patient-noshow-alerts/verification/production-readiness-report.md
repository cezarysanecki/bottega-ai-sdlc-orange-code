# Production Readiness Report

**Date**: 2026-03-25
**Path**: Patient No-Show Tracking & Staff Alerts feature across backend and frontend
**Target**: Production
**Status**: With Concerns

## Executive Summary
- **Recommendation**: GO WITH MITIGATIONS
- **Overall Readiness**: 72%
- **Deployment Risk**: Medium
- **Blockers**: 0  Concerns: 7  Recommendations: 4

The Patient No-Show Tracking feature is well-implemented with proper test coverage, correct database migration sequencing, clean GraphQL integration, and appropriate UI feedback. There are no hard blockers specific to this feature. However, several pre-existing platform-level concerns affect production readiness and should be addressed with mitigations.

## Category Breakdown
| Category | Score | Status |
|----------|-------|--------|
| Configuration | 70% | Concerns |
| Monitoring | 65% | Concerns |
| Resilience | 80% | Acceptable |
| Performance | 85% | Good |
| Security | 70% | Concerns |
| Deployment | 75% | Acceptable |

---

## Blockers (Must Fix)

None. The feature itself introduces no blocking issues.

---

## Concerns (Should Fix)

### C1: JWT Secret Hardcoded in application.yaml
- **Location**: `backend/src/main/resources/application.yaml` (line 38)
- **Issue**: `security.jwt.secret: dev-secret-key-change-in-production` is hardcoded in the default profile. While this is a pre-existing issue (not introduced by this feature), the new `patientNoShowCount` GraphQL query is publicly accessible (no JWT required per SecurityConfig), so the direct risk to this feature is low. However, this is a platform-level concern.
- **Recommendation**: Override via environment variable or production profile. Ensure `SECURITY_JWT_SECRET` is set in production deployment config.

### C2: No .env.example or Environment Variable Documentation
- **Location**: Project root
- **Issue**: No `.env.example` exists documenting required environment variables. The new `clinic.noshow.alert-threshold` config has a sensible default (3) in `application.yaml`, but there is no central reference for operators to discover configurable values.
- **Recommendation**: Create `.env.example` or a deployment configuration guide listing all configurable properties including `CLINIC_NOSHOW_ALERT_THRESHOLD`.

### C3: GraphQL Endpoint Publicly Accessible Without Rate Limiting
- **Location**: `SecurityConfig.java` (line 22) -- `.requestMatchers("/graphql", "/graphql/**").permitAll()`
- **Issue**: The `patientNoShowCount` query, like all GraphQL queries, is accessible without authentication. There is no rate limiting on the GraphQL endpoint. An attacker could enumerate patient codes and extract no-show history. This is a pre-existing architectural decision (documented in CLAUDE.md) but becomes more relevant as the GraphQL surface area grows.
- **Recommendation**: Consider GraphQL query complexity limiting or per-IP rate limiting for production. At minimum, document the risk acceptance.

### C4: Frontend GraphQL Client Uses Hardcoded Localhost Endpoint
- **Location**: `frontend/med-frontend/src/shared/api/graphql/client.ts` (line 1)
- **Issue**: `const GRAPHQL_ENDPOINT = 'http://localhost:8080/graphql'` is hardcoded. In development this is proxied via Vite, but in a production build without the Vite proxy, this would fail or point to the wrong host.
- **Recommendation**: Use a relative URL (`/graphql`) or environment variable (`import.meta.env.VITE_GRAPHQL_URL`) so production builds work correctly behind any reverse proxy.

### C5: No Error Tracking Integration (Platform-Level)
- **Location**: Entire project
- **Issue**: No Sentry, Bugsnag, or equivalent error tracking is configured. The new feature logs errors to `console.error` on the frontend and SLF4J `log.debug` on the backend, but production errors will only be visible in server logs and browser consoles.
- **Recommendation**: Add error tracking service integration. For this feature specifically, the `console.error` in `usePatientNoShowCount.ts` (line 47) should route to an error tracking service rather than only the browser console.

### C6: No Graceful Shutdown Handler
- **Location**: Backend application
- **Issue**: No SIGTERM handler or `spring.lifecycle.timeout-per-shutdown-phase` configuration found. If the application is terminated during a no-show count query (or any request), in-flight requests may be dropped.
- **Recommendation**: Add `server.shutdown: graceful` to `application.yaml` and configure `spring.lifecycle.timeout-per-shutdown-phase`.

### C7: CORS AllowedOrigins Limited to Localhost
- **Location**: `CorsConfig.java` (line 18)
- **Issue**: CORS only allows `localhost:5173` and `localhost:4173`. This is correct for development but will block requests from any production domain. This is a pre-existing issue but will affect the no-show feature if the frontend is deployed to a different origin.
- **Recommendation**: Make CORS allowed origins configurable via environment variable or Spring profile for production deployment.

---

## Recommendations (Nice to Have)

### R1: Add Micrometer Timer to getNoShowCount
- **Location**: `AppointmentService.java`, `getNoShowCount()` method (line 63)
- **Issue**: Other service methods (e.g., `listUpcomingAppointments`, `bookAppointment`) are instrumented with Micrometer Timer. The `getNoShowCount` method is not.
- **Suggestion**: Wrap the method body with `Timer.Sample` for consistent observability: `meterRegistry.timer("appointments.noshow.query.duration")`.

### R2: Add Stale Time to usePatientNoShowCount Query
- **Location**: `frontend/med-frontend/src/features/patients/hooks/usePatientNoShowCount.ts` (line 32)
- **Issue**: The React Query hook uses `retry: false` but no `staleTime`. This means every component mount triggers a refetch. For no-show counts that change infrequently, a stale time of 30-60 seconds would reduce unnecessary network requests.
- **Suggestion**: Add `staleTime: 30_000` to the query options.

### R3: Add Rollback Migration for V11
- **Location**: `backend/src/main/resources/db/migration/V11__add_patient_status_index.sql`
- **Issue**: The migration creates an index (`idx_appointments_patient_status`) but there is no corresponding down/rollback migration. The index creation is safe and idempotent, but having a documented rollback (`DROP INDEX idx_appointments_patient_status`) follows best practices.
- **Suggestion**: Document rollback SQL in a rollback script or deployment runbook.

### R4: Consider Caching for No-Show Count
- **Location**: `AppointmentService.getNoShowCount()`
- **Issue**: Each call hits the database. The project already uses Caffeine caching (CacheConfig). For patients with many appointments, caching the no-show count with a short TTL (e.g., 60 seconds) would reduce database load under heavy usage.
- **Suggestion**: Add `@Cacheable("noShowCounts")` with appropriate eviction when appointment status changes.

---

## Feature-Specific Assessment

### What Was Done Well
1. **Database**: V11 migration is correctly sequenced after V10, creates a composite index on `(patient_id, status)` which directly supports the `countByPatientIdAndStatus` query.
2. **Backend**: Clean separation -- `NoShowInfo` record, repository derived query, service method with `@Transactional(readOnly = true)`, configurable threshold via `@Value` with default.
3. **GraphQL**: Schema type `NoShowInfo` with required fields, resolver delegates to service cleanly.
4. **Frontend**: Hook follows project patterns (React Query, centralized query keys, `enabled` guard). UI integration is appropriate -- warning banner on BookAppointmentPage, badge on PatientDetailPage, orange tag for NO_SHOW status in AppointmentTable.
5. **Testing**: Comprehensive coverage across all layers -- 6 unit tests (threshold boundary, zero, above, below, invalid patient), 3 repository integration tests, 1 full-stack GraphQL integration test, 2 hook tests, 5 component integration tests.

### Risk Assessment for This Feature
- **Data correctness**: The `countByPatientIdAndStatus` query is simple and well-tested. Low risk.
- **Performance**: The composite index ensures the count query is efficient. The query is O(1) index lookup. Low risk.
- **Security**: No-show count is exposed via public GraphQL. Patient codes are not sensitive identifiers, but the count could be considered behavioral health data. Low-medium risk depending on compliance requirements.
- **Backward compatibility**: No breaking changes. New GraphQL field, new DB index, new frontend hook. Fully additive. No risk.

---

## Next Steps

**Priority 1 (Before Production Deploy)**
1. Fix the hardcoded GraphQL endpoint in the frontend client to use a relative URL (`/graphql`)
2. Ensure CORS configuration is production-ready (configurable origins)
3. Verify JWT secret is overridden in production environment

**Priority 2 (Shortly After Deploy)**
4. Add error tracking integration (Sentry or equivalent)
5. Add graceful shutdown configuration
6. Instrument `getNoShowCount` with Micrometer timer

**Priority 3 (Backlog)**
7. Add stale time to the React Query hook
8. Consider caching for no-show counts
9. Create `.env.example` with all configurable properties
10. Document rollback procedure for V11 migration
