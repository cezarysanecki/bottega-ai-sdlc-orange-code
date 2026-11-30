## Frontend API

### API Service Object Pattern
REST API services are defined as exported plain objects with async methods (not classes):
```tsx
export const appointmentService = {
  getAppointments: async (page = 0, size = 10) => {
    const response = await axiosClient.get(`/appointments?page=${page}&size=${size}`);
    return response.data;
  },
};
```

### Lazy-Loaded Routes with Code Splitting
Non-critical routes use `React.lazy()` for code splitting. Critical routes (Login, Dashboard) are eagerly imported.
```tsx
const AppointmentListPage = lazy(() =>
  import('../features/appointments/AppointmentListPage').then(m => ({ default: m.AppointmentListPage }))
);
```
