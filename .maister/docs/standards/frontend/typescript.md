## TypeScript

### React JSX Transform
Automatic React JSX transform is configured. Do not add `import React from 'react'` in JSX files.

### Warn on Explicit Any
`@typescript-eslint/no-explicit-any` is set to `warn` (not error). Avoid `any` when possible; prefer `unknown` for truly unknown types.

### Interface Over Type for Object Shapes
Use `interface` for object shapes (props, API responses, data models). Use `type` only for union types or complex mapped types.
```tsx
// Preferred
interface Appointment { id: number; appointmentUid: string; }

// Use type only for unions
type AppointmentStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
```

### Explicit Return Types
Prefer explicit return types on exported functions unless type inference is clear.
