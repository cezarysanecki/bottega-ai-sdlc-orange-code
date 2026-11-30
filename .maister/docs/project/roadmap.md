# Development Roadmap

## Current State
- **Version**: Initial release (March 2026)
- **Key Features**: Appointment scheduling, patient management, billing & invoicing, telehealth sessions, provider directories, JWT authentication, GraphQL + REST APIs
- **Recent Updates**: Project initialization with full-stack codebase and AI-assisted development guidance

## Planned Enhancements (Next 3-6 Months)

### High Priority
- [ ] **OpenAPI/Swagger Documentation** — Generate interactive REST API documentation for better discoverability `[Effort: M]`
- [ ] **Test Coverage Reporting** — Add Jacoco (backend) and Istanbul/c8 (frontend) with CI quality gates `[Effort: M]`
- [ ] **GraphQL Query Examples** — Document common query/mutation patterns with sample responses `[Effort: S]`

### Medium Priority
- [ ] **Modern Calendar Component** — Replace legacy jQuery FullCalendar with a React-native calendar library `[Effort: L]`
- [ ] **State Management Consolidation** — Document clear guidelines for React Query vs Redux vs Context usage `[Effort: S]`
- [ ] **CI/CD Pipeline** — Set up automated build, test, and deployment pipeline `[Effort: M]`

### Technical Debt
- [ ] **Groovy Rules Engine** — Evaluate migration of billing rules from Groovy scripts to Java-native implementation `[Effort: L]`
- [ ] **Dual HTTP Client Cleanup** — Standardize on either Axios or Fetch client for frontend API calls `[Effort: S]`
- [ ] **Strict TypeScript** — Promote `@typescript-eslint/no-explicit-any` from warn to error `[Effort: M]`

## Future Considerations
- **Feature Ideas**: Patient portal, appointment reminders via SMS/email, insurance claims workflow, reporting dashboard, multi-tenant support
- **Scalability**: Database query optimization, caching strategy review, horizontal scaling patterns
- **Observability**: Distributed tracing, APM integration, centralized logging

---
**Effort Scale**: `S`: 2-3 days | `M`: 1 week | `L`: 2+ weeks
