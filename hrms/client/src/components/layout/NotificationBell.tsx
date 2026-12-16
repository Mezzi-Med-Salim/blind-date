import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { notificationApi } from '@/api';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn, format } from '@/lib/utils';

const DOT: Record<string, string> = { info: 'bg-blue-500', success: 'bg-emerald-500', warning: 'bg-amber-500' };

export function NotificationBell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['notifications'], queryFn: () => notificationApi.list(), refetchInterval: 60_000 });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['notifications'] });
  const markAll = useMutation({ mutationFn: () => notificationApi.markAllRead(), onSuccess: invalidate });
  const markOne = useMutation({ mutationFn: (id: string) => notificationApi.markRead(id), onSuccess: invalidate });

  const unread = data?.unread ?? 0;
  const items = data?.items ?? [];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative rounded-xl" aria-label={`Notifications (${unread} unread)`}>
          <Bell className="!size-5 text-slate-600" />
          {unread > 0 && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-semibold text-slate-900">Notifications</p>
          {unread > 0 && (
            <button className="flex items-center gap-1 text-xs font-medium text-primary hover:underline" onClick={() => markAll.mutate()}>
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">You're all caught up.</p>
          ) : (
            items.map((n) => (
              <DropdownMenuItem
                key={n.id}
                className={cn('items-start gap-3 py-2.5', !n.read && 'bg-blue-50/50')}
                onSelect={() => {
                  if (!n.read) markOne.mutate(n.id);
                  if (n.link) navigate(n.link);
                }}
              >
                <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-slate-300' : DOT[n.type])} />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-slate-900">{n.title}</span>
                  <span className="block text-xs text-slate-500">{n.message}</span>
                  {n.createdAt && <span className="mt-0.5 block text-[11px] text-slate-400">{format.relative(n.createdAt)}</span>}
                </span>
              </DropdownMenuItem>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
