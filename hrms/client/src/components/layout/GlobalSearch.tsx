import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FileText, Loader2, Search } from 'lucide-react';
import { employeeApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { navFor } from '@/lib/navigation';
import { EmployeeAvatar } from '@/components/common';
import { cn } from '@/lib/utils';

interface Result {
  key: string;
  label: string;
  sublabel: string;
  to: string;
  kind: 'employee' | 'page';
  employee?: Parameters<typeof EmployeeAvatar>[0]['employee'];
}

export function GlobalSearch() {
  const navigate = useNavigate();
  const { user, isStaff } = useAuth();
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounced = useDebounce(term.trim(), 250);

  const { data: employees = [], isFetching } = useQuery({
    queryKey: ['employees', 'search', debounced],
    queryFn: () => employeeApi.search(debounced, 6),
    enabled: isStaff && debounced.length >= 2,
  });

  const results = useMemo<Result[]>(() => {
    const lower = debounced.toLowerCase();
    const pages: Result[] = lower
      ? navFor(user?.role)
          .filter((item) => [item.label, ...(item.keywords ?? [])].some((k) => k.toLowerCase().includes(lower)))
          .map((item) => ({ key: `page-${item.path}`, label: item.label, sublabel: 'Page', to: item.path, kind: 'page' as const }))
      : [];
    const people: Result[] = employees.map((e) => ({
      key: e.id,
      label: e.fullName,
      sublabel: `${e.position} · ${e.department}`,
      to: `/employees/${e.id}`,
      kind: 'employee' as const,
      employee: e,
    }));
    return [...people, ...pages];
  }, [employees, debounced, user?.role]);

  useEffect(() => setActive(0), [debounced]);

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const go = (result: Result) => {
    navigate(result.to);
    setOpen(false);
    setTerm('');
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (event.key === 'Enter' && results[active]) {
      go(results[active]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  const showDropdown = open && debounced.length >= 1;

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        value={term}
        onChange={(e) => {
          setTerm(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search employees, reports…"
        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-9 text-sm outline-none transition placeholder:text-slate-400 focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/20"
        aria-label="Search employees and pages"
        role="combobox"
        aria-expanded={showDropdown}
        aria-controls="global-search-results"
      />
      {isFetching && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-slate-400" />}

      {showDropdown && (
        <div id="global-search-results" role="listbox" className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-xl border bg-white shadow-xl">
          {results.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              {isFetching || (isStaff && debounced.length < 2) ? 'Keep typing…' : `No results for "${debounced}"`}
            </p>
          ) : (
            <ul className="max-h-80 overflow-y-auto py-1.5">
              {results.map((result, index) => (
                <li key={result.key}>
                  <button
                    role="option"
                    aria-selected={index === active}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => go(result)}
                    className={cn('flex w-full items-center gap-3 px-3.5 py-2 text-left', index === active && 'bg-slate-50')}
                  >
                    {result.kind === 'employee' && result.employee ? (
                      <EmployeeAvatar employee={result.employee} className="h-8 w-8" />
                    ) : (
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                        <FileText className="h-4 w-4" />
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-slate-900">{result.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{result.sublabel}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
