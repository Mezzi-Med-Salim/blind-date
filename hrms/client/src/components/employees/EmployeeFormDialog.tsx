import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { employeeApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/common';
import { useDepartments } from '@/hooks/useLookups';
import { EMPLOYEE_STATUSES } from '@/lib/constants';
import { getErrorMessage, toDateInput } from '@/lib/utils';
import type { Employee, EmployeeInput } from '@/types';

type FormState = Omit<EmployeeInput, 'salary'> & { salary: string };
type Errors = Partial<Record<keyof FormState, string>>;

const EMPTY: FormState = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  department: '',
  position: '',
  joinDate: toDateInput(),
  salary: '',
  status: 'Active',
};

function validate(form: FormState): Errors {
  const errors: Errors = {};
  if (!form.firstName.trim()) errors.firstName = 'First name is required';
  if (!form.lastName.trim()) errors.lastName = 'Last name is required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errors.email = 'Enter a valid email';
  if (form.phone && !/^[+()\d\s-]{6,30}$/.test(form.phone)) errors.phone = 'Enter a valid phone number';
  if (!form.department) errors.department = 'Select a department';
  if (!form.position.trim()) errors.position = 'Position is required';
  if (!form.joinDate) errors.joinDate = 'Join date is required';
  const salary = Number(form.salary);
  if (!form.salary || Number.isNaN(salary) || salary <= 0) errors.salary = 'Enter a positive annual salary';
  return errors;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee?: Employee | null;
  onSaved?: (employee: Employee) => void;
}

export function EmployeeFormDialog({ open, onOpenChange, employee, onSaved }: Props) {
  const queryClient = useQueryClient();
  const { data: departments = [] } = useDepartments();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const isEdit = Boolean(employee);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      employee
        ? {
            firstName: employee.firstName,
            lastName: employee.lastName,
            email: employee.email,
            phone: employee.phone ?? '',
            department: employee.department,
            position: employee.position,
            joinDate: toDateInput(employee.joinDate),
            salary: String(employee.salary),
            status: employee.status,
          }
        : EMPTY,
    );
  }, [open, employee]);

  const mutation = useMutation({
    mutationFn: (input: EmployeeInput) => (employee ? employeeApi.update(employee.id, input) : employeeApi.create(input)),
    onSuccess: (saved) => {
      toast.success(isEdit ? 'Employee updated' : 'Employee created', { description: `${saved.firstName} ${saved.lastName}` });
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      void queryClient.invalidateQueries({ queryKey: ['employee', saved.id] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['departments'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (err) => toast.error(isEdit ? 'Could not update employee' : 'Could not create employee', { description: getErrorMessage(err) }),
  });

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    mutation.mutate({ ...form, email: form.email.trim(), salary: Number(form.salary) });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit employee' : 'Add employee'}</DialogTitle>
          <DialogDescription>{isEdit ? 'Update the employee record.' : 'Create a new employee record.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="First name" htmlFor="firstName" error={errors.firstName}>
            <Input id="firstName" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} />
          </Field>
          <Field label="Last name" htmlFor="lastName" error={errors.lastName}>
            <Input id="lastName" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} />
          </Field>
          <Field label="Email" htmlFor="email" error={errors.email}>
            <Input id="email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </Field>
          <Field label="Phone" htmlFor="phone" error={errors.phone}>
            <Input id="phone" value={form.phone} placeholder="+1 (555) 123-4567" onChange={(e) => set('phone', e.target.value)} />
          </Field>
          <Field label="Department" htmlFor="department" error={errors.department}>
            <Select id="department" value={form.department} onChange={(e) => set('department', e.target.value)}>
              <option value="">Select department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Position" htmlFor="position" error={errors.position}>
            <Input id="position" value={form.position} onChange={(e) => set('position', e.target.value)} />
          </Field>
          <Field label="Join date" htmlFor="joinDate" error={errors.joinDate}>
            <Input id="joinDate" type="date" value={form.joinDate} onChange={(e) => set('joinDate', e.target.value)} />
          </Field>
          <Field label="Annual salary (USD)" htmlFor="salary" error={errors.salary}>
            <Input id="salary" type="number" min={0} step={500} value={form.salary} onChange={(e) => set('salary', e.target.value)} />
          </Field>
          <Field label="Status" htmlFor="status">
            <Select id="status" value={form.status} onChange={(e) => set('status', e.target.value as FormState['status'])}>
              {EMPLOYEE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </Field>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="animate-spin" />}
              {isEdit ? 'Save changes' : 'Create employee'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
