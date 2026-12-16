import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, MoreHorizontal, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { employeeApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import {
  ConfirmDialog,
  DepartmentBadge,
  EmployeeCell,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  StatusBadge,
  TableSkeleton,
} from '@/components/common';
import { EmployeeFormDialog } from '@/components/employees/EmployeeFormDialog';
import { useDebounce } from '@/hooks/useDebounce';
import { useDialogParam } from '@/hooks/useDialogParam';
import { useDepartments } from '@/hooks/useLookups';
import { EMPLOYEE_STATUSES } from '@/lib/constants';
import { Exporter } from '@/lib/export';
import { format, getErrorMessage } from '@/lib/utils';
import type { Employee } from '@/types';

const SORTS = [
  { value: 'joinDate:desc', label: 'Newest first' },
  { value: 'joinDate:asc', label: 'Oldest first' },
  { value: 'firstName:asc', label: 'Name A–Z' },
  { value: 'firstName:desc', label: 'Name Z–A' },
  { value: 'salary:desc', label: 'Salary high–low' },
  { value: 'salary:asc', label: 'Salary low–high' },
];

export default function EmployeesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: departments = [] } = useDepartments();
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState(SORTS[0].value);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useDialogParam('new');
  const [editing, setEditing] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState<Employee | null>(null);
  const debouncedSearch = useDebounce(search, 300);
  const [sortBy, sortOrder] = sort.split(':');

  const params = { search: debouncedSearch, department, status, sortBy, sortOrder };
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['employees', 'list', params, page],
    queryFn: () => employeeApi.list({ ...params, page, limit: 10 }),
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: (id: string) => employeeApi.remove(id),
    onSuccess: () => {
      toast.success('Employee deleted', { description: deleting ? `${deleting.fullName} was removed.` : undefined });
      setDeleting(null);
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
    onError: (err) => toast.error('Could not delete employee', { description: getErrorMessage(err) }),
  });

  const exportCsv = async () => {
    try {
      const all = await employeeApi.list({ ...params, page: 1, limit: 500 });
      Exporter.downloadCsv(
        `employees-${new Date().toISOString().slice(0, 10)}`,
        all.data.map((e) => ({
          'First Name': e.firstName,
          'Last Name': e.lastName,
          Email: e.email,
          Phone: e.phone,
          Department: e.department,
          Position: e.position,
          'Join Date': e.joinDate.slice(0, 10),
          Salary: e.salary,
          Status: e.status,
        })),
      );
      toast.success(`Exported ${all.data.length} employees`);
    } catch (err) {
      toast.error('Export failed', { description: getErrorMessage(err) });
    }
  };

  const resetPage = <T,>(setter: (v: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };
  const hasFilters = Boolean(search || department || (status && status !== 'all'));

  return (
    <div>
      <PageHeader
        title="Employees"
        description={data ? `${data.meta.total} employee${data.meta.total === 1 ? '' : 's'} match your filters` : 'Manage your workforce'}
        actions={
          <>
            <Button variant="outline" onClick={exportCsv}>
              <Download /> Export CSV
            </Button>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus /> Add Employee
            </Button>
          </>
        }
      />

      <div className="card-surface">
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_200px_170px_180px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => resetPage(setSearch)(e.target.value)}
              placeholder="Search by name, email or position…"
              className="pl-9"
              aria-label="Search employees"
            />
          </div>
          <Select value={department} onChange={(e) => resetPage(setDepartment)(e.target.value)} aria-label="Department filter">
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} aria-label="Status filter">
            <option value="">Current employees</option>
            <option value="all">All (incl. terminated)</option>
            {EMPLOYEE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Select value={sort} onChange={(e) => resetPage(setSort)(e.target.value)} aria-label="Sort">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>

        {isLoading ? (
          <TableSkeleton rows={8} columns={6} />
        ) : isError ? (
          <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        ) : !data || data.data.length === 0 ? (
          <EmptyState
            icon={Users}
            title={hasFilters ? 'No employees match your filters' : 'No employees yet'}
            description={hasFilters ? 'Try a different search or clear the filters.' : 'Add your first employee to get started.'}
            action={
              hasFilters ? (
                <Button variant="outline" onClick={() => { setSearch(''); setDepartment(''); setStatus(''); setPage(1); }}>
                  Clear filters
                </Button>
              ) : (
                <Button onClick={() => setCreateOpen(true)}><Plus /> Add Employee</Button>
              )
            }
          />
        ) : (
          <div className={isFetching ? 'opacity-70 transition-opacity' : ''}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead className="hidden md:table-cell">Contact</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead className="hidden lg:table-cell">Join Date</TableHead>
                  <TableHead className="hidden xl:table-cell text-right">Salary</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((e) => (
                  <TableRow key={e.id} className="cursor-pointer" onClick={() => navigate(`/employees/${e.id}`)}>
                    <TableCell className="max-w-[260px]">
                      <EmployeeCell employee={e} />
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <p className="text-slate-700">{e.email}</p>
                      <p className="text-xs text-slate-500">{e.phone}</p>
                    </TableCell>
                    <TableCell><DepartmentBadge name={e.department} /></TableCell>
                    <TableCell className="hidden whitespace-nowrap lg:table-cell">{format.date(e.joinDate)}</TableCell>
                    <TableCell className="hidden text-right font-medium xl:table-cell">{format.currency(e.salary)}</TableCell>
                    <TableCell><StatusBadge status={e.status} /></TableCell>
                    <TableCell onClick={(ev) => ev.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${e.fullName}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link to={`/employees/${e.id}`}><Eye /> View details</Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setEditing(e)}><Pencil /> Edit</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => setDeleting(e)} className="text-red-600 focus:bg-red-50 [&_svg]:text-red-500">
                            <Trash2 /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination meta={data.meta} onPageChange={setPage} />
          </div>
        )}
      </div>

      <EmployeeFormDialog open={createOpen} onOpenChange={setCreateOpen} />
      <EmployeeFormDialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)} employee={editing} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete employee?"
        description={`${deleting?.fullName} and all of their attendance, leave, payroll and review records will be permanently removed.`}
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}
