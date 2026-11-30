## State Management

### React Query for Server State
All data fetching uses `@tanstack/react-query`:
- `useQuery` for reads, `useMutation` for writes
- Custom hooks per feature, co-located in `hooks/` directories
- All hooks reference centralized `queryKeys` from `shared/api/queryKeys.ts`

```tsx
export const useAppointments = () => {
  return useQuery({
    queryKey: queryKeys.appointments.list(page, size, status),
    queryFn: async () => { /* fetch */ },
  });
};
```

### Centralized Query Key Factory
All React Query cache keys defined in `shared/api/queryKeys.ts` using hierarchical factory pattern:
```tsx
export const queryKeys = {
  appointments: {
    all: ['appointments'] as const,
    list: (page?, size?, status?) => [...queryKeys.appointments.all, 'list', { page, size, status }] as const,
    detail: (id: string) => [...queryKeys.appointments.all, 'detail', id] as const,
  },
} as const;
```

### Mutation Cache Invalidation
useMutation hooks invalidate related caches in `onSuccess`:
```tsx
onSuccess: () => {
  queryClient.invalidateQueries({ queryKey: queryKeys.encounters.all });
};
```

### Redux Toolkit for Billing State Only
Redux Toolkit is used exclusively for billing domain state. Do not expand Redux usage to other domains.

### Context API for Auth and Notifications
- `AuthContext` for authentication state and token management
- `NotificationContext` for alerts and user notifications
- Do not use Redux or React Query for auth/notification state
