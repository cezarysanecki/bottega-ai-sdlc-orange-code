import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock graphqlClient
vi.mock('../shared/api/graphql/client', () => ({
  graphqlClient: {
    request: vi.fn(),
  },
  GraphQLClient: vi.fn(),
}));

import { graphqlClient } from '../shared/api/graphql/client';
import { usePatientNoShowCount } from '../features/patients/hooks/usePatientNoShowCount';

const createWrapper = () => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>
      {children}
    </QueryClientProvider>
  );
  Wrapper.displayName = 'PatientNoShowCountTestWrapper';
  return Wrapper;
};

beforeEach(() => {
  vi.mocked(graphqlClient.request).mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('usePatientNoShowCount hook', () => {
  it('should return no-show data when given a valid patient code', async () => {
    vi.mocked(graphqlClient.request).mockResolvedValueOnce({
      patientNoShowCount: {
        patientCode: 'PAT-001',
        noShowCount: 5,
        aboveThreshold: true,
      },
    });

    const { result } = renderHook(() => usePatientNoShowCount('PAT-001'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.noShowCount).toBe(5);
    expect(result.current.aboveThreshold).toBe(true);
    expect(graphqlClient.request).toHaveBeenCalledOnce();
  });

  it('should be disabled when patient code is undefined', () => {
    const { result } = renderHook(
      () => usePatientNoShowCount(undefined as unknown as string),
      { wrapper: createWrapper() },
    );

    expect(result.current.noShowCount).toBe(0);
    expect(result.current.aboveThreshold).toBe(false);
    expect(graphqlClient.request).not.toHaveBeenCalled();
  });
});
