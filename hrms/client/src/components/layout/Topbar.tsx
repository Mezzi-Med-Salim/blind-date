import { useNavigate } from 'react-router-dom';
import { Briefcase, CalendarCheck, CalendarPlus, ChevronDown, LogOut, Menu, Plus, Settings, User, UserPlus, UserRoundPlus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { GlobalSearch } from './GlobalSearch';
import { NotificationBell } from './NotificationBell';

export function Topbar({ title, onMenu }: { title: string; onMenu: () => void }) {
  const navigate = useNavigate();
  const { user, logout, isStaff } = useAuth();
  const userInitials = (user?.name ?? '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/95 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <Button variant="ghost" size="icon" className="-ml-1 lg:hidden" onClick={onMenu} aria-label="Open menu">
          <Menu className="!size-5" />
        </Button>
        <h1 className="mr-2 truncate text-lg font-semibold text-slate-900 sm:text-xl">{title}</h1>

        <div className="ml-auto hidden flex-1 justify-end md:flex">
          <GlobalSearch />
        </div>

        <div className="ml-auto flex items-center gap-1.5 md:ml-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" className="rounded-xl" aria-label="Quick add">
                <Plus className="!size-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Quick add</DropdownMenuLabel>
              {isStaff && (
                <DropdownMenuItem onSelect={() => navigate('/employees?new=1')}>
                  <UserPlus /> Add employee
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => navigate('/leaves?new=1')}>
                <CalendarPlus /> New leave request
              </DropdownMenuItem>
              {isStaff && (
                <>
                  <DropdownMenuItem onSelect={() => navigate('/attendance')}>
                    <CalendarCheck /> Mark attendance
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigate('/recruitment?newPosition=1')}>
                    <Briefcase /> New job position
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigate('/recruitment?newCandidate=1')}>
                    <UserRoundPlus /> Add candidate
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <NotificationBell />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 rounded-xl p-1 pr-2 transition hover:bg-slate-100" aria-label="Account menu">
                <Avatar className="h-9 w-9">
                  <AvatarFallback className="bg-primary text-white">{userInitials}</AvatarFallback>
                </Avatar>
                <span className="hidden text-left lg:block">
                  <span className="block text-sm font-medium leading-tight text-slate-900">{user?.name}</span>
                  <span className="block text-xs leading-tight text-slate-500">{user?.role}</span>
                </span>
                <ChevronDown className="hidden h-4 w-4 text-slate-400 lg:block" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>
                <span className="block">{user?.name}</span>
                <span className="block text-xs font-normal text-muted-foreground">{user?.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => navigate('/settings?tab=profile')}>
                <User /> Profile
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => navigate('/settings')}>
                <Settings /> Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={logout} className="text-red-600 focus:bg-red-50 [&_svg]:text-red-500">
                <LogOut /> Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="px-4 pb-3 md:hidden">
        <GlobalSearch />
      </div>
    </header>
  );
}
