'use client';

import * as React from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { DbUsageEvent } from '@/lib/analytics';
import {
  buildDailySeries,
  buildProviderSeries,
  buildCategorySeries,
} from '@/lib/analytics';
import { PROVIDERS } from '@/lib/eureka/providers';

interface ChartsProps {
  events: DbUsageEvent[];
  days?: number;
}

const CHART_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
  'hsl(var(--chart-6))',
];

function formatDateLabel(d: string) {
  const date = new Date(d);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

// Recharts' <ResponsiveContainer> measures its box via an internal
// ResizeObserver + useEffect, but that internal effect has proven unreliable
// in this app — it can get stuck at its initial containerWidth of -1
// forever, even though the DOM box itself has a correct, stable size. This
// hook does the same measurement directly against the DOM node we control,
// so the chart always gets an explicit pixel width instead of depending on
// ResponsiveContainer's internal state ever resolving.
//
// Uses a callback ref rather than useRef + a one-time useEffect: some of
// these containers only mount once their data becomes available (they show
// an empty-state message until then), and a one-time effect that runs at
// Charts' own mount would find the ref still null and never re-measure once
// the real node shows up later.
function useMeasuredWidth<T extends HTMLElement>(): [(el: T | null) => void, number] {
  const [width, setWidth] = React.useState(0);
  const observerRef = React.useRef<ResizeObserver | null>(null);

  const updateWidth = React.useCallback((value: number) => {
    const next = Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
    setWidth((current) => (current === next ? current : next));
  }, []);

  const setRef = React.useCallback((el: T | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!el) return;
    updateWidth(el.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) updateWidth(entry.contentRect.width);
    });
    observer.observe(el);
    observerRef.current = observer;
  }, [updateWidth]);

  return [setRef, width];
}

const tooltipStyle = {
  background: 'hsl(var(--popover))',
  border: '1px solid hsl(var(--border))',
  borderRadius: 8,
  fontSize: 12,
};

export function Charts({ events, days = 14 }: ChartsProps) {
  const chartDays = Math.min(days, 30);
  const daily = React.useMemo(() => buildDailySeries(events, chartDays), [chartDays, events]);
  const providers = React.useMemo(() => buildProviderSeries(events), [events]);
  const categories = React.useMemo(() => buildCategorySeries(events), [events]);

  const latencyData = React.useMemo(
    () =>
      daily.map((d, i) => {
        const dayEvents = events.filter(
          (e) => e.created_at.slice(0, 10) === d.date
        );
        const avgLat = dayEvents.length
          ? Math.round(
              dayEvents.reduce((s, e) => s + (Number.isFinite(Number(e.latency_ms)) ? Number(e.latency_ms) : 0), 0) / dayEvents.length
            )
          : 0;
        return { date: formatDateLabel(d.date), latency: avgLat };
      }),
    [events, daily]
  );

  const [requestsRef, requestsWidth] = useMeasuredWidth<HTMLDivElement>();
  const [providerRef, providerWidth] = useMeasuredWidth<HTMLDivElement>();
  const [categoryRef, categoryWidth] = useMeasuredWidth<HTMLDivElement>();
  const [latencyRef, latencyWidth] = useMeasuredWidth<HTMLDivElement>();

  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-2">
      {/* Requests over time */}
      <Card className="md:col-span-2">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Requests &amp; Savings ({chartDays} days)</CardTitle>
        </CardHeader>
        <CardContent>
          <div ref={requestsRef} style={{ width: '100%', height: 260 }}>
            {requestsWidth >= 160 && (
              <AreaChart width={requestsWidth} height={260} data={daily.map((d) => ({ ...d, date: formatDateLabel(d.date) }))}>
                <defs>
                  <linearGradient id="reqGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="savGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-6))" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="hsl(var(--chart-6))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="requests"
                  stroke="hsl(var(--chart-1))"
                  fill="url(#reqGrad)"
                  name="Requests"
                />
                <Area
                  type="monotone"
                  dataKey="savings"
                  stroke="hsl(var(--chart-6))"
                  fill="url(#savGrad)"
                  name="Savings ($)"
                />
              </AreaChart>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Provider usage */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Provider Usage</CardTitle>
        </CardHeader>
        <CardContent>
          {providers.length === 0 ? (
            <EmptyChart />
          ) : (
            <div ref={providerRef} style={{ width: '100%', height: 240 }}>
              {providerWidth >= 160 && (
                <PieChart width={providerWidth} height={240}>
                  <Pie
                    data={providers}
                    dataKey="count"
                    nameKey="provider"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    innerRadius={40}
                    paddingAngle={2}
                    isAnimationActive={false}
                  >
                    {providers.map((p, i) => (
                      <Cell
                        key={p.provider}
                        fill={PROVIDERS[p.provider as keyof typeof PROVIDERS]?.color || CHART_COLORS[i % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Category breakdown */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Request Categories</CardTitle>
        </CardHeader>
        <CardContent>
          {categories.length === 0 ? (
            <EmptyChart />
          ) : (
            <div ref={categoryRef} style={{ width: '100%', height: 240 }}>
              {categoryWidth >= 180 && (
                <BarChart width={categoryWidth} height={240} data={categories} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                    width={70}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} minPointSize={0}>
                    {categories.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Latency */}
      <Card className="md:col-span-2">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Average Latency ({chartDays} days)</CardTitle>
        </CardHeader>
        <CardContent>
          <div ref={latencyRef} style={{ width: '100%', height: 220 }}>
            {latencyWidth >= 160 && (
              <LineChart width={latencyWidth} height={220} data={latencyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} unit="ms" />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="latency"
                  stroke="hsl(var(--chart-3))"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  name="Latency (ms)"
                />
              </LineChart>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
      No data yet — start chatting to see analytics.
    </div>
  );
}
