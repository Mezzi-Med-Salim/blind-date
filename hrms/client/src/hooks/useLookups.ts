import { useQuery } from '@tanstack/react-query';
import { departmentApi, employeeApi, positionApi } from '@/api';
import { useAuth } from '@/context/AuthContext';

export function useDepartments() {
  return useQuery({ queryKey: ['departments'], queryFn: () => departmentApi.getAll(), staleTime: 60_000 });
}

/** All non-terminated employees, for pickers in forms (staff only). */
export function useEmployeeOptions() {
  const { isStaff } = useAuth();
  return useQuery({
    queryKey: ['employees', 'options'],
    queryFn: async () => {
      const result = await employeeApi.list({ limit: 500, sortBy: 'firstName', sortOrder: 'asc' });
      return result.data.filter((e) => e.status !== 'Terminated');
    },
    enabled: isStaff,
    staleTime: 60_000,
  });
}

export function usePositions() {
  return useQuery({ queryKey: ['positions'], queryFn: () => positionApi.getAll() });
}
