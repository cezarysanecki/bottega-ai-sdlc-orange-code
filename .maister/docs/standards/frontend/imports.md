## Imports

### Relative Import Paths
All imports use relative paths (`../`, `./`). No path aliases (`@/`, `~`) are configured.
```tsx
import { useAppointments } from './hooks/useAppointments';
import { fetchJson } from '../../../shared/api/fetchClient';
```

### Import Grouping Order
Group imports: (1) external libraries (react, antd, react-router-dom, @tanstack/react-query), then (2) local relative imports.
```tsx
import { useState } from 'react';
import { Typography, Button } from 'antd';
import { useNavigate } from 'react-router-dom';

import { AppointmentTable } from './components/AppointmentTable';
import { useAppointments } from './hooks/useAppointments';
```
