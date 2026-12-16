import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { BarChart3, CalendarCheck, Loader2, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FullPageLoader } from '@/components/common';
import { homePathFor } from '@/lib/navigation';
import { getErrorMessage } from '@/lib/utils';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@hrms.com', password: 'Admin123!' },
  { role: 'HR', email: 'hr@hrms.com', password: 'Hr123456!' },
  { role: 'Employee', email: 'employee@hrms.com', password: 'Employee123!' },
];

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('admin@hrms.com');
  const [password, setPassword] = useState('Admin123!');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (loading) return <FullPageLoader />;
  if (user) return <Navigate to={homePathFor(user.role)} replace />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const logged = await login(email, password);
      toast.success(`Welcome back, ${logged.name}`);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/login' ? from : homePathFor(logged.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-navy p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary">
            <Users className="h-5 w-5" />
          </div>
          <span className="text-xl font-bold">HRMS</span>
        </div>
        <div className="max-w-md">
          <h1 className="text-4xl font-semibold leading-tight">Everything about your people, in one place.</h1>
          <p className="mt-4 text-slate-300">Employees, attendance, leave, payroll, performance and hiring — with live analytics.</p>
          <ul className="mt-8 space-y-3 text-sm text-slate-200">
            <li className="flex items-center gap-3"><CalendarCheck className="h-5 w-5 text-blue-400" /> Daily attendance and leave approvals</li>
            <li className="flex items-center gap-3"><BarChart3 className="h-5 w-5 text-blue-400" /> Headcount, turnover and leave reports</li>
            <li className="flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-blue-400" /> Role-based access for Admin, HR and employees</li>
          </ul>
        </div>
        <p className="text-xs text-slate-400">© {new Date().getFullYear()} HRMS</p>
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/30 blur-3xl" />
      </div>

      <div className="flex items-center justify-center bg-background p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
              <Users className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold text-navy">HRMS</span>
          </div>
          <h2 className="text-2xl font-semibold text-slate-900">Sign in</h2>
          <p className="mt-1 text-sm text-muted-foreground">Use one of the demo accounts or your own credentials.</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <Field label="Email" htmlFor="email">
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Field label="Password" htmlFor="password">
              <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <Button type="submit" className="w-full" size="lg" disabled={submitting}>
              {submitting && <Loader2 className="animate-spin" />} Sign in
            </Button>
          </form>

          <div className="mt-8 rounded-2xl border bg-white p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Demo accounts</p>
            <div className="grid gap-2">
              {DEMO_ACCOUNTS.map((a) => (
                <button
                  key={a.email}
                  type="button"
                  onClick={() => {
                    setEmail(a.email);
                    setPassword(a.password);
                  }}
                  className="flex items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition hover:border-primary hover:bg-blue-50/40"
                >
                  <span className="font-medium text-slate-900">{a.role}</span>
                  <span className="text-xs text-slate-500">{a.email}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
