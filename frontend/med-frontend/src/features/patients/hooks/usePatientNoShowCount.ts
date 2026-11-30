import { useQuery } from '@tanstack/react-query';
import { graphqlClient } from '../../../shared/api/graphql/client';
import { queryKeys } from '../../../shared/api/queryKeys';

const PATIENT_NO_SHOW_COUNT_QUERY = `
  query PatientNoShowCount($code: String!) {
    patientNoShowCount(code: $code) {
      patientCode
      noShowCount
      aboveThreshold
    }
  }
`;

interface NoShowInfo {
  patientCode: string;
  noShowCount: number;
  aboveThreshold: boolean;
}

interface NoShowCountData {
  patientNoShowCount: NoShowInfo;
}

interface UsePatientNoShowCountResult {
  noShowCount: number;
  aboveThreshold: boolean;
  isLoading: boolean;
}

export const usePatientNoShowCount = (patientCode: string): UsePatientNoShowCountResult => {
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.patients.noShowCount(patientCode),
    queryFn: async () => {
      const result = await graphqlClient.request<NoShowCountData>(
        PATIENT_NO_SHOW_COUNT_QUERY,
        { code: patientCode }
      );
      return result.patientNoShowCount;
    },
    enabled: !!patientCode,
    retry: false,
    staleTime: 60_000,
  });

  return {
    noShowCount: data?.noShowCount ?? 0,
    aboveThreshold: data?.aboveThreshold ?? false,
    isLoading,
  };
};
