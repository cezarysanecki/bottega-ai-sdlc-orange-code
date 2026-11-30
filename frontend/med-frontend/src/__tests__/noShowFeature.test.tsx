import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { legacyStore } from '../shared/api/legacyStore';
import { NotificationProvider } from '../app/contexts/NotificationContext';

// Ant Design requires window.matchMedia in jsdom
const matchMediaMock = (query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: vi.fn(),
  removeListener: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  dispatchEvent: vi.fn(),
});
window.matchMedia = window.matchMedia || matchMediaMock;
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(matchMediaMock),
});

// Mock usePatientNoShowCount for component tests
const mockUsePatientNoShowCount = vi.fn();
vi.mock('../features/patients/hooks/usePatientNoShowCount', () => ({
  usePatientNoShowCount: (...args: any[]) => mockUsePatientNoShowCount(...args),
}));

// Mock usePatients and useProviders for BookAppointmentPage
vi.mock('../features/patients/hooks/usePatients', () => ({
  usePatients: () => ({
    data: [
      { patientCode: 'PAT-001', firstName: 'John', lastName: 'Doe' },
      { patientCode: 'PAT-002', firstName: 'Jane', lastName: 'Smith' },
    ],
    isLoading: false,
  }),
}));

vi.mock('../features/providers/hooks/useProviders', () => ({
  useProviders: () => ({
    data: [
      { providerCode: 'PROV-001', fullName: 'Dr. Test', specialty: 'General' },
    ],
    isLoading: false,
  }),
}));

vi.mock('../features/appointments/hooks/useBookAppointment', () => ({
  useBookAppointment: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

// Mock usePatientDetail for PatientDetailPage
vi.mock('../features/patients/hooks/usePatientDetail', () => ({
  usePatientDetail: () => ({
    data: {
      patientCode: 'PAT-001',
      firstName: 'John',
      lastName: 'Doe',
      dateOfBirth: '1990-01-01',
    },
    isLoading: false,
    error: null,
  }),
}));

// Mock react-router-dom useParams for PatientDetailPage
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({ code: 'PAT-001' }),
  };
});

const createWrapper = () => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <BrowserRouter>
      <NotificationProvider>
        <Provider store={legacyStore}>
          <QueryClientProvider client={client}>
            {children}
          </QueryClientProvider>
        </Provider>
      </NotificationProvider>
    </BrowserRouter>
  );
  Wrapper.displayName = 'NoShowFeatureTestWrapper';
  return Wrapper;
};

beforeEach(() => {
  localStorage.setItem('auth_token', 'test-token');
  localStorage.setItem('auth_user', 'test-user');
  mockUsePatientNoShowCount.mockReturnValue({
    noShowCount: 0,
    aboveThreshold: false,
    isLoading: false,
  });
});

afterEach(() => {
  cleanup();
  mockUsePatientNoShowCount.mockReset();
  localStorage.clear();
});

describe('BookAppointmentPage no-show warning', () => {
  it('should render warning Alert when hook returns aboveThreshold: true', async () => {
    mockUsePatientNoShowCount.mockReturnValue({
      noShowCount: 5,
      aboveThreshold: true,
      isLoading: false,
    });

    const { BookAppointmentPage } = await import('../features/appointments/BookAppointmentPage');
    const Wrapper = createWrapper();
    render(<BookAppointmentPage />, { wrapper: Wrapper });

    expect(screen.getByText(/This patient has 5 no-shows on record/)).toBeInTheDocument();
  });

  it('should not render warning Alert when hook returns aboveThreshold: false', async () => {
    mockUsePatientNoShowCount.mockReturnValue({
      noShowCount: 1,
      aboveThreshold: false,
      isLoading: false,
    });

    const { BookAppointmentPage } = await import('../features/appointments/BookAppointmentPage');
    const Wrapper = createWrapper();
    render(<BookAppointmentPage />, { wrapper: Wrapper });

    expect(screen.queryByText(/no-shows on record/)).not.toBeInTheDocument();
  });
});

describe('PatientDetailPage no-show badge', () => {
  it('should render orange Tag with count when noShowCount > 0', async () => {
    mockUsePatientNoShowCount.mockReturnValue({
      noShowCount: 3,
      aboveThreshold: true,
      isLoading: false,
    });

    const { PatientDetailPage } = await import('../features/patients/PatientDetailPage');
    const Wrapper = createWrapper();
    render(<PatientDetailPage />, { wrapper: Wrapper });

    expect(screen.getByText('3 No-Shows')).toBeInTheDocument();
  });
});

describe('PatientDetailPage no-show badge hidden at zero', () => {
  it('should not render Tag when noShowCount is exactly 0', async () => {
    mockUsePatientNoShowCount.mockReturnValue({
      noShowCount: 0,
      aboveThreshold: false,
      isLoading: false,
    });

    const { PatientDetailPage } = await import('../features/patients/PatientDetailPage');
    const Wrapper = createWrapper();
    render(<PatientDetailPage />, { wrapper: Wrapper });

    expect(screen.queryByText(/No-Shows/)).not.toBeInTheDocument();
  });
});

describe('BookAppointmentPage warning clears on deselection', () => {
  it('should not show warning when no patient is selected (deselection)', async () => {
    // Simulates state after patient is deselected via allowClear:
    // selectedPatientCode becomes undefined, hook gets '' and returns defaults
    mockUsePatientNoShowCount.mockReturnValue({
      noShowCount: 0,
      aboveThreshold: false,
      isLoading: false,
    });

    const { BookAppointmentPage } = await import('../features/appointments/BookAppointmentPage');
    const Wrapper = createWrapper();
    render(<BookAppointmentPage />, { wrapper: Wrapper });

    expect(screen.queryByText(/no-shows on record/)).not.toBeInTheDocument();
  });
});

describe('AppointmentTable NO_SHOW tag color', () => {
  it('should render NO_SHOW status tag in orange color', async () => {
    const { AppointmentTable } = await import('../features/appointments/components/AppointmentTable');
    const Wrapper = createWrapper();
    render(
      <AppointmentTable
        appointments={[
          {
            id: 1,
            appointmentCode: 'APT-001',
            status: 'NO_SHOW',
            startTime: '2024-01-01T10:00:00',
            endTime: '2024-01-01T11:00:00',
            patient: { firstName: 'John', lastName: 'Doe', patientCode: 'PAT-001' },
            provider: { fullName: 'Dr. Test', providerCode: 'PROV-001' },
          } as any,
        ]}
        loading={false}
      />,
      { wrapper: Wrapper }
    );

    const tag = screen.getByText('NO_SHOW');
    expect(tag).toBeInTheDocument();
    // Ant Design Tag with color="orange" adds class ant-tag-orange
    expect(tag.closest('.ant-tag')).toHaveClass('ant-tag-orange');
  });
});
