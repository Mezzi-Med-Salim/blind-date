import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Loader2, MoreHorizontal, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { authApi, departmentApi, settingsApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog, DepartmentBadge, EmployeeCell, EmptyState, ErrorState, Field, PageHeader, TableSkeleton } from '@/components/common';
import { useDepartments, useEmployeeOptions } from '@/hooks/useLookups';
import { getErrorMessage } from '@/lib/utils';
import type { CompanyInfo, Department, LeaveTypeConfig } from '@/types';

function CompanyTab() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['settings'], queryFn: () => settingsApi.get() });
  const [form, setForm] = useState<CompanyInfo | null>(null);
  useEffect(() => { if (data) setForm(data.company); }, [data]);

  const save = useMutation({
    mutationFn: (company: CompanyInfo) => settingsApi.updateCompany(company),
    onSuccess: (s) => {
      queryClient.setQueryData(['settings'], s);
      toast.success('Company information saved');
    },
    onError: (err) => toast.error('Could not save company info', { description: getErrorMessage(err) }),
  });

  if (isLoading || !form) return <Card><TableSkeleton rows={4} columns={2} /></Card>;
  const set = (k: keyof CompanyInfo, v: string) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) || form.currency.length !== 3) {
      toast.error('Please provide a company name, a valid email and a 3-letter currency code');
      return;
    }
    save.mutate({ ...form, currency: form.currency.toUpperCase() });
  };

  return (
    <Card>
      <CardHeader className="flex-col items-start">
        <CardTitle>Company information</CardTitle>
        <CardDescription>Shown on payslips and exported reports.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Company name" htmlFor="co-name"><Input id="co-name" value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Email" htmlFor="co-email"><Input id="co-email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
          <Field label="Phone" htmlFor="co-phone"><Input id="co-phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="Website" htmlFor="co-web"><Input id="co-web" value={form.website} onChange={(e) => set('website', e.target.value)} /></Field>
          <Field label="Address" htmlFor="co-address" className="sm:col-span-2"><Input id="co-address" value={form.address} onChange={(e) => set('address', e.target.value)} /></Field>
          <Field label="Currency" htmlFor="co-currency"><Input id="co-currency" maxLength={3} value={form.currency} onChange={(e) => set('currency', e.target.value)} /></Field>
          <Field label="Timezone" htmlFor="co-tz">
            <Select id="co-tz" value={form.timezone} onChange={(e) => set('timezone', e.target.value)}>
              {['UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Europe/Paris', 'Africa/Tunis', 'Asia/Qatar', 'Asia/Dubai', 'Asia/Singapore'].map((tz) => <option key={tz} value={tz}>{tz}</option>)}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={save.isPending}>{save.isPending ? <Loader2 className="animate-spin" /> : <Save />} Save changes</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function DepartmentDialog({ open, onOpenChange, department }: { open: boolean; onOpenChange: (o: boolean) => void; department?: Department | null }) {
  const queryClient = useQueryClient();
  const { data: employees = [] } = useEmployeeOptions();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [manager, setManager] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(department?.name ?? '');
    setDescription(department?.description ?? '');
    setManager(department?.manager?.id ?? '');
    setError('');
  }, [open, department]);

  const save = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), description, manager: manager || null };
      return department ? departmentApi.update(department.id, body) : departmentApi.create(body);
    },
    onSuccess: (d) => {
      toast.success(department ? 'Department updated' : 'Department created', { description: d.name });
      void queryClient.invalidateQueries({ queryKey: ['departments'] });
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      onOpenChange(false);
    },
    onError: (err) => toast.error('Could not save department', { description: getErrorMessage(err) }),
  });

  const candidates = department ? employees.filter((e) => e.department === department.name) : employees;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{department ? 'Edit department' : 'New department'}</DialogTitle></DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim().length < 2) return setError('Name must be at least 2 characters');
            save.mutate();
          }}
        >
          <Field label="Name" htmlFor="dept-name" error={error}><Input id="dept-name" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} /></Field>
          <Field label="Manager" htmlFor="dept-manager">
            <Select id="dept-manager" value={manager} onChange={(e) => setManager(e.target.value)}>
              <option value="">No manager</option>
              {candidates.map((e) => <option key={e.id} value={e.id}>{e.fullName} — {e.position}</option>)}
            </Select>
          </Field>
          <Field label="Description" htmlFor="dept-desc"><Textarea id="dept-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} /></Field>
          {department && name.trim() !== department.name && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">Renaming moves all {department.employeeCount} employees to the new name.</p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending && <Loader2 className="animate-spin" />} Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DepartmentsTab() {
  const queryClient = useQueryClient();
  const { data = [], isLoading, isError, error, refetch } = useDepartments();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [deleting, setDeleting] = useState<Department | null>(null);

  const remove = useMutation({
    mutationFn: (id: string) => departmentApi.remove(id),
    onSuccess: () => {
      toast.success('Department deleted');
      setDeleting(null);
      void queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
    onError: (err) => {
      toast.error('Could not delete department', { description: getErrorMessage(err) });
      setDeleting(null);
    },
  });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Departments</CardTitle>
          <CardDescription>{data.length} departments</CardDescription>
        </div>
        <Button onClick={() => setCreating(true)}><Plus /> Add department</Button>
      </CardHeader>
      {isLoading ? (
        <TableSkeleton rows={6} columns={4} />
      ) : isError ? (
        <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : data.length === 0 ? (
        <EmptyState icon={Building2} title="No departments" action={<Button onClick={() => setCreating(true)}><Plus /> Add department</Button>} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Department</TableHead>
              <TableHead className="hidden md:table-cell">Manager</TableHead>
              <TableHead className="text-center">Employees</TableHead>
              <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((d) => (
              <TableRow key={d.id}>
                <TableCell>
                  <DepartmentBadge name={d.name} />
                  {d.description && <p className="mt-1 text-xs text-slate-500">{d.description}</p>}
                </TableCell>
                <TableCell className="hidden md:table-cell">{d.manager ? <EmployeeCell employee={d.manager} /> : <span className="text-slate-400">—</span>}</TableCell>
                <TableCell className="text-center font-medium">{d.employeeCount}</TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Department actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setEditing(d)}><Pencil /> Edit</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => setDeleting(d)} className="text-red-600 focus:bg-red-50 [&_svg]:text-red-500"><Trash2 /> Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <DepartmentDialog open={creating} onOpenChange={setCreating} />
      <DepartmentDialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)} department={editing} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description={deleting?.employeeCount ? `This department still has ${deleting.employeeCount} employee(s); reassign them first.` : 'This department will be permanently removed.'}
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </Card>
  );
}

function LeaveTypesTab() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['settings'], queryFn: () => settingsApi.get() });
  const [types, setTypes] = useState<LeaveTypeConfig[]>([]);
  useEffect(() => { if (data) setTypes(data.leaveTypes.map((t) => ({ ...t }))); }, [data]);

  const save = useMutation({
    mutationFn: () => settingsApi.updateLeaveTypes(types),
    onSuccess: (s) => {
      queryClient.setQueryData(['settings'], s);
      void queryClient.invalidateQueries({ queryKey: ['leave-balance'] });
      void queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      toast.success('Leave types saved', { description: 'Balances now use the new entitlements.' });
    },
    onError: (err) => toast.error('Could not save leave types', { description: getErrorMessage(err) }),
  });

  if (isLoading) return <Card><TableSkeleton rows={3} columns={3} /></Card>;
  const update = (i: number, patch: Partial<LeaveTypeConfig>) => setTypes((t) => t.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));

  return (
    <Card>
      <CardHeader className="flex-col items-start">
        <CardTitle>Leave types</CardTitle>
        <CardDescription>Yearly entitlement per employee. Used for balances and request validation.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {types.map((t, i) => (
          <div key={t.type} className="grid items-end gap-3 rounded-xl border p-4 sm:grid-cols-[140px_120px_90px_1fr]">
            <div>
              <p className="text-xs font-medium text-slate-500">Type</p>
              <p className="mt-2 flex items-center gap-2 font-semibold text-slate-900"><span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.color }} />{t.type}</p>
            </div>
            <Field label="Days / year" htmlFor={`lt-days-${t.type}`}>
              <Input id={`lt-days-${t.type}`} type="number" min={0} max={365} value={t.days} onChange={(e) => update(i, { days: Math.max(0, Number(e.target.value)) })} />
            </Field>
            <Field label="Color" htmlFor={`lt-color-${t.type}`}>
              <Input id={`lt-color-${t.type}`} type="color" value={t.color} onChange={(e) => update(i, { color: e.target.value })} className="h-10 p-1" />
            </Field>
            <Field label="Description" htmlFor={`lt-desc-${t.type}`}>
              <Input id={`lt-desc-${t.type}`} value={t.description ?? ''} onChange={(e) => update(i, { description: e.target.value })} />
            </Field>
          </div>
        ))}
        <Button onClick={() => save.mutate()} disabled={save.isPending}>{save.isPending ? <Loader2 className="animate-spin" /> : <Save />} Save leave types</Button>
      </CardContent>
    </Card>
  );
}

function ProfileTab() {
  const { user, refresh } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');

  const saveProfile = useMutation({
    mutationFn: () => authApi.updateProfile({ name, email }),
    onSuccess: async () => {
      await refresh();
      toast.success('Profile updated');
    },
    onError: (err) => toast.error('Could not update profile', { description: getErrorMessage(err) }),
  });

  const changePassword = useMutation({
    mutationFn: () => authApi.changePassword(current, next),
    onSuccess: () => {
      setCurrent('');
      setNext('');
      setConfirm('');
      toast.success('Password changed');
    },
    onError: (err) => toast.error('Could not change password', { description: getErrorMessage(err) }),
  });

  const employee = typeof user?.employeeRef === 'object' ? user?.employeeRef : null;

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader className="flex-col items-start">
          <CardTitle>Your profile</CardTitle>
          <CardDescription>Role: {user?.role}{employee ? ` · ${employee.position}, ${employee.department}` : ''}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast.error('Enter a valid name and email');
              saveProfile.mutate();
            }}
          >
            <Field label="Full name" htmlFor="pf-name"><Input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Email" htmlFor="pf-email"><Input id="pf-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <div><Button type="submit" disabled={saveProfile.isPending}>{saveProfile.isPending ? <Loader2 className="animate-spin" /> : <Save />} Save profile</Button></div>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex-col items-start">
          <CardTitle>Change password</CardTitle>
          <CardDescription>Use at least 8 characters.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (next.length < 8) return toast.error('New password must be at least 8 characters');
              if (next !== confirm) return toast.error('Passwords do not match');
              changePassword.mutate();
            }}
          >
            <Field label="Current password" htmlFor="pw-current"><Input id="pw-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
            <Field label="New password" htmlFor="pw-new"><Input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
            <Field label="Confirm new password" htmlFor="pw-confirm"><Input id="pw-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
            <div><Button type="submit" disabled={changePassword.isPending || !current}>{changePassword.isPending && <Loader2 className="animate-spin" />} Update password</Button></div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  const { isStaff } = useAuth();
  const [params, setParams] = useSearchParams();
  const tabs = isStaff ? ['company', 'departments', 'leave-types', 'profile'] : ['profile'];
  const requested = params.get('tab') ?? tabs[0];
  const tab = tabs.includes(requested) ? requested : tabs[0];

  return (
    <div>
      <PageHeader title="Settings" description={isStaff ? 'Company configuration and your account.' : 'Manage your account.'} />
      <Tabs value={tab} onValueChange={(v) => setParams({ tab: v }, { replace: true })}>
        <TabsList>
          {isStaff && <TabsTrigger value="company">Company</TabsTrigger>}
          {isStaff && <TabsTrigger value="departments">Departments</TabsTrigger>}
          {isStaff && <TabsTrigger value="leave-types">Leave types</TabsTrigger>}
          <TabsTrigger value="profile">Profile</TabsTrigger>
        </TabsList>
        {isStaff && <TabsContent value="company"><CompanyTab /></TabsContent>}
        {isStaff && <TabsContent value="departments"><DepartmentsTab /></TabsContent>}
        {isStaff && <TabsContent value="leave-types"><LeaveTypesTab /></TabsContent>}
        <TabsContent value="profile"><ProfileTab /></TabsContent>
      </Tabs>
    </div>
  );
}
