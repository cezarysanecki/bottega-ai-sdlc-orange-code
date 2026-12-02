import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppointmentDetailPage } from './AppointmentDetailPage';
import { useAppointmentDetail } from './hooks/useAppointmentDetail';

vi.mock('./hooks/useAppointmentDetail', () => ({
  useAppointmentDetail: vi.fn(),
}));

const originalTimezone = process.env.TZ;

beforeEach(() => {
  process.env.TZ = 'America/Los_Angeles';
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  vi.mocked(useAppointmentDetail).mockReturnValue({
    data: {
      id: 1,
      appointmentUid: 'appointment-uid',
      appointmentCode: 'APT-1',
      status: 'CONFIRMED',
      startTime: '2025-01-01T10:00:00Z',
      endTime: '2025-01-01T11:00:00Z',
      patient: {
        patientCode: 'PAT-1',
        firstName: 'Alex',
        lastName: 'Patient',
        dateOfBirth: '1985-02-14',
      },
      provider: {
        providerCode: 'PROV-1',
        fullName: 'Dr. Provider',
        specialty: 'General Practice',
      },
    },
    isLoading: false,
    error: null,
  } as ReturnType<typeof useAppointmentDetail>);
});

afterEach(() => {
  if (originalTimezone === undefined) {
    delete process.env.TZ;
  } else {
    process.env.TZ = originalTimezone;
  }
  vi.clearAllMocks();
});

describe('AppointmentDetailPage', () => {
  it('displays the patient birth date without shifting the calendar day', () => {
    render(
      <MemoryRouter initialEntries={['/appointments/APT-1']}>
        <Routes>
          <Route path="/appointments/:code" element={<AppointmentDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText(new Date(1985, 1, 14).toLocaleDateString())).toBeInTheDocument();
  });
});
