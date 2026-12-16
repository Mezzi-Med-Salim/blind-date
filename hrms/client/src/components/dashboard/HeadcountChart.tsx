import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export function HeadcountChart({ data }: { data: Array<{ label: string; headcount: number }> }) {
  const values = data.map((d) => d.headcount);
  const min = Math.max(0, Math.floor((Math.min(...values) - 10) / 10) * 10);
  const max = Math.ceil((Math.max(...values) + 10) / 10) * 10;
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="headcountFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity={0.25} />
              <stop offset="100%" stopColor="#2563EB" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#E2E8F0" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
          <YAxis domain={[min, max]} tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 12 }} allowDecimals={false} />
          <Tooltip
            formatter={(value: number) => [value, 'Headcount']}
            contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
          />
          <Area
            type="monotone"
            dataKey="headcount"
            stroke="#2563EB"
            strokeWidth={2.5}
            fill="url(#headcountFill)"
            dot={{ r: 4, fill: '#fff', stroke: '#2563EB', strokeWidth: 2 }}
            activeDot={{ r: 6 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
