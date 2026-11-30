## Components

### Single Responsibility
Each component should do one thing well.

### Reusability
Design components to work across different contexts with configurable props.

### Composability
Build complex UIs by combining smaller components rather than creating monoliths.

### Clear Interface
Define explicit, documented props with sensible defaults.

### Encapsulation
Keep implementation details private; expose only what's necessary.

### Consistent Naming
Use descriptive names that indicate purpose and follow team conventions.

### Local State
Keep state as close to where it's used as possible; lift only when needed.

### Minimal Props
If a component needs many props, consider composition or splitting it.

### Documentation
Document usage, props, and examples to help team adoption.

### File Naming Convention
- Component files: PascalCase (e.g., `AppointmentListPage.tsx`, `InvoiceStatusBadge.tsx`)
- Hook files: camelCase with `use` prefix (e.g., `useAppointments.ts`, `useInvoiceDetail.ts`)
- Service/utility files: camelCase (e.g., `appointmentService.ts`, `fetchClient.ts`, `queryKeys.ts`)

### Functional Arrow Function Components
Define React components as named arrow function exports:
```tsx
export const AppointmentListPage = () => { ... };
export const InvoiceStatusBadge = ({ status }: InvoiceStatusBadgeProps) => { ... };
```
Exception: `ErrorBoundary` uses class component (required for `getDerivedStateFromError`).

### Props Interface Naming
Name props interfaces with component name + `Props` suffix:
```tsx
interface AppointmentTableProps {
  appointments: Appointment[];
  loading: boolean;
}
```

### Feature-Based Directory Structure
Organize code under `src/features/{name}/` with subdirectories:
```
features/appointments/
  AppointmentListPage.tsx        (page component)
  components/AppointmentTable.tsx (reusable component)
  hooks/useAppointments.ts       (data hook)
```

### Loading and Error State Pattern
Page components follow consistent loading/error/data rendering:
```tsx
if (isLoading) return <Spin size="large" />;
if (error || !data) return <Alert type="error" message="Error loading..." />;
// render data
```

### Ant Design as UI Library
Use Ant Design v5 as the primary component library for all UI (Button, Table, Form, Modal, etc.).
