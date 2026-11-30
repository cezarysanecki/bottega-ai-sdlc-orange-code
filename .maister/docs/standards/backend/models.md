## Models

### Clear Naming
Use singular names for models and plural for tables (or follow framework conventions).

### Timestamps
Include created and updated timestamps for auditing and debugging.

### Database Constraints
Enforce data rules at the database level (NOT NULL, UNIQUE, foreign keys).

### Appropriate Types
Choose data types that match purpose and size requirements.

### Index Foreign Keys
Index foreign key columns and frequently queried fields.

### Multi-Layer Validation
Validate at both model and database levels for defense in depth.

### Clear Relationships
Define relationships with appropriate cascade behaviors and naming.

### Practical Normalization
Balance normalization with query performance needs.

### JPA Entity Pattern (No Lombok)
Entities use traditional mutable JavaBean pattern with private fields and getters/setters. No Lombok. `@PrePersist`/`@PreUpdate` for timestamps. ID strategy: `GenerationType.IDENTITY`.

### Spring Data JPA Repository
Repositories extend `JpaRepository<Entity, Long>`. Custom queries use `@Query` with JPQL and `@Param`:
```java
public interface AppointmentRepository extends JpaRepository<Appointment, Long> {
    @Query("select a from Appointment a where a.status = :status")
    List<Appointment> findByStatus(@Param("status") String status);
}
```

### Lazy Fetch Default
Use `FetchType.LAZY` for `@ManyToOne` associations. Use `left join fetch` in repository queries to prevent N+1:
```java
@ManyToOne(fetch = FetchType.LAZY)
@JoinColumn(name = "patient_id")
private Patient patient;
```
