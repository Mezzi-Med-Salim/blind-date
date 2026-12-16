import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { departmentColor } from '@/lib/constants';
import type { DepartmentSlice } from '@/types';

export function DepartmentChart({ data, total }: { data: DepartmentSlice[]; total: number }) {
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      <div className="relative h-52 w-52 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="count" nameKey="name" innerRadius="68%" outerRadius="100%" paddingAngle={2} stroke="none" startAngle={90} endAngle={-270}>
              {data.map((slice) => (
                <Cell key={slice.name} fill={departmentColor(slice.name).chart} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: number, name: string) => [`${value} employees`, name]}
              contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold text-slate-900">{total}</span>
          <span className="text-xs font-medium text-slate-500">Employees</span>
        </div>
      </div>
      <ul className="grid w-full grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-1">
        {data.map((slice) => (
          <li key={slice.name} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: departmentColor(slice.name).chart }} />
              <span className="truncate text-slate-600">{slice.name}</span>
            </span>
            <span className="font-semibold text-slate-900">{slice.percentage}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
