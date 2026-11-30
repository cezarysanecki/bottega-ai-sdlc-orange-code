## API Design

### RESTful Principles
Use resource-based URLs with appropriate HTTP methods (GET, POST, PUT, PATCH, DELETE).

### Consistent Naming
Use lowercase, hyphenated or underscored names consistently across endpoints.

### Versioning
Implement versioning (URL path or headers) to manage breaking changes.

### Plural Nouns
Use plural nouns for resources (`/users`, `/products`).

### Limited Nesting
Keep URL nesting to 2-3 levels maximum for readability.

### Query Parameters
Use query parameters for filtering, sorting, and pagination.

### Proper Status Codes
Return appropriate HTTP status codes (200, 201, 400, 404, 500).

### Rate Limit Headers
Include rate limit information in response headers.

### Constructor Injection
All Spring beans use constructor injection exclusively. No `@Autowired` field injection.
```java
public AppointmentController(AppointmentService appointmentService, ApiMapper apiMapper) {
    this.appointmentService = appointmentService;
    this.apiMapper = apiMapper;
}
```

### Plural REST Resource Names
REST endpoints use plural nouns under `/api/` prefix:
```java
@RequestMapping("/api/appointments")  // plural
@RequestMapping("/api/patients")      // plural
```

### ResponseEntity Wrapper
All REST controller methods return `ResponseEntity<T>` with explicit HTTP status:
```java
return ResponseEntity.ok(apiMapper.toResponse(appointment));
return ResponseEntity.status(HttpStatus.CREATED).body(apiMapper.toResponse(encounter));
```

### GraphQL Public, REST JWT-Protected
- `/graphql` is publicly accessible (no JWT required)
- `/api/**` requires JWT authentication
- Token endpoint: `/api/auth/token`

### MapStruct via Centralized ApiMapper
Entity-to-DTO conversion uses a centralized `ApiMapper` component. Domain-level mapping uses MapStruct `@Mapper` interfaces (PatientMapper, ProviderMapper).

### SLF4J Logger Convention
Logger variable named `log` (not `logger` or `LOG`):
```java
private static final Logger log = LoggerFactory.getLogger(AppointmentService.class);
```

### Declarative Transaction Management
Service methods use `@Transactional`. Read-only methods specify `readOnly = true`:
```java
@Transactional(readOnly = true)
public List<Appointment> listUpcoming() { ... }

@Transactional
public Invoice generateInvoice(String encounterCode) { ... }
```

### IllegalArgumentException for Not Found
When entities are not found, throw `IllegalArgumentException`. For business rule violations, throw `IllegalStateException`:
```java
throw new IllegalArgumentException("Appointment not found: " + code);
throw new IllegalStateException("Conflicting appointment detected");
```

### Micrometer Timer Instrumentation
Instrument service methods with Micrometer Timer.Sample and Counter:
```java
Timer.Sample sample = Timer.start(meterRegistry);
try { ... } finally { sample.stop(meterRegistry.timer("appointments.service.duration")); }
```
