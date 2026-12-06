import { useMemo } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { useI18n } from '@/i18n';
import type { TimeSeriesPoint } from '@/types/dashboard';

export type TrendChartMode = 'revenue' | 'acquisition';

interface RevenueTrendChartProps {
  points: TimeSeriesPoint[];
  mode: TrendChartMode;
  onSelectPoint?: (id: string) => void;
}

export function RevenueTrendChart({
  points,
  mode,
  onSelectPoint,
}: RevenueTrendChartProps) {
  const { formatCompactCurrency, formatInt, formatPercent, t } = useI18n();

  const revenueConfig = useMemo<ChartConfig>(
    () => ({
      revenue: {
        label: t('chart.series.recurringRevenue'),
        color: 'var(--chart-1)',
      },
      expansion: {
        label: t('chart.series.expansionRevenue'),
        color: 'var(--chart-2)',
      },
    }),
    [t],
  );

  const acquisitionConfig = useMemo<ChartConfig>(
    () => ({
      signups: {
        label: t('chart.series.trialSignups'),
        color: 'var(--chart-2)',
      },
      activations: {
        label: t('chart.series.paidActivations'),
        color: 'var(--chart-1)',
      },
    }),
    [t],
  );

  const handleChartClick = (state: {
    activeTooltipIndex?: number | string | null;
    activeLabel?: string | number;
  }) => {
    if (!onSelectPoint) return;
    const rawIdx = state.activeTooltipIndex;
    const idx = typeof rawIdx === 'number' ? rawIdx : Number(rawIdx);
    if (Number.isInteger(idx) && idx >= 0 && idx < points.length) {
      const point = points[idx];
      if (point) {
        onSelectPoint(point.id);
        return;
      }
    }
    if (state.activeLabel !== undefined) {
      const match = points.find((pt) => pt.label === String(state.activeLabel));
      if (match) onSelectPoint(match.id);
    }
  };

  if (mode === 'acquisition') {
    return (
      <div className="w-full min-w-0 pt-1">
        <ChartContainer
          config={acquisitionConfig}
          className="aspect-auto h-[240px] w-full min-w-0"
        >
          <AreaChart
            accessibilityLayer
            data={points}
            margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
            onClick={handleChartClick}
          >
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tick={{ fontSize: 11 }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={44}
              tick={{ fontSize: 11 }}
              tickFormatter={(value: number) => formatInt(value)}
            />
            <ChartTooltip
              cursor={{ stroke: 'var(--border)', strokeWidth: 1 }}
              content={
                <ChartTooltipContent
                  indicator="dot"
                  labelFormatter={(_label, payload) => {
                    const row = payload?.[0]?.payload as TimeSeriesPoint | undefined;
                    if (!row) return '';
                    return t('chart.tooltip.conversion', {
                      range: row.dateRange,
                      rate: formatPercent(row.conversionRate),
                    });
                  }}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Area
              type="monotone"
              dataKey="signups"
              stroke="var(--color-signups)"
              fill="var(--color-signups)"
              fillOpacity={0.35}
              strokeWidth={2}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="activations"
              stroke="var(--color-activations)"
              fill="var(--color-activations)"
              fillOpacity={0.18}
              strokeWidth={2}
              isAnimationActive={false}
            />
          </AreaChart>
        </ChartContainer>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 pt-1">
      <ChartContainer
        config={revenueConfig}
        className="aspect-auto h-[240px] w-full min-w-0"
      >
        <BarChart
          accessibilityLayer
          data={points}
          barGap={4}
          margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
          onClick={handleChartClick}
        >
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            tick={{ fontSize: 11 }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={64}
            tick={{ fontSize: 11 }}
            tickFormatter={(value: number) => formatCompactCurrency(value)}
          />
          <ChartTooltip
            cursor={{ fill: 'var(--viz-cursor)', radius: 6 }}
            content={
              <ChartTooltipContent
                indicator="dot"
                labelFormatter={(_label, payload) => {
                  const row = payload?.[0]?.payload as TimeSeriesPoint | undefined;
                  return row ? row.dateRange : '';
                }}
              />
            }
          />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar
            dataKey="revenue"
            fill="var(--color-revenue)"
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
          <Bar
            dataKey="expansion"
            fill="var(--color-expansion)"
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
        </BarChart>
      </ChartContainer>
    </div>
  );
}
