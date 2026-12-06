import { IconInbox } from '@tabler/icons-react';
import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { useI18n } from '@/i18n';
import type { RetentionCohort } from '@/types/dashboard';

interface CohortRetentionChartProps {
  cohorts: RetentionCohort[];
}

export function CohortRetentionChart({ cohorts }: CohortRetentionChartProps) {
  const { formatInt, formatPercent, t } = useI18n();

  const chartConfig = useMemo<ChartConfig>(
    () => ({
      cohortSize: {
        label: t('chart.series.cohortSize'),
        color: 'var(--muted)',
      },
      eligible: {
        label: t('chart.series.eligible'),
        color: 'var(--chart-2)',
      },
      retained: {
        label: t('chart.series.retained'),
        color: 'var(--chart-1)',
      },
    }),
    [t],
  );

  const chartData = useMemo(
    () =>
      cohorts.map((item) => ({
        window: `D${item.day}`,
        label: t('cohort.dayLabel', { day: item.day }),
        cohortSize: item.cohortSize,
        eligible: item.eligible,
        retained: item.retained,
        ratio: item.ratio,
      })),
    [cohorts, t],
  );

  const totalCohort = cohorts[0]?.cohortSize ?? 0;

  return (
    <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
      <CardHeader className="items-center pb-0">
        <CardTitle className="text-[15px] font-semibold tracking-tight sm:text-base">
          {t('analytics.cohortTitle')}
        </CardTitle>
        <CardAction>
          <span className="text-xs text-muted-foreground/80 tabular-nums">
            {totalCohort > 0
              ? t('analytics.cohortSize', { count: formatInt(totalCohort) })
              : t('analytics.cohortEmptyMeta')}
          </span>
        </CardAction>
      </CardHeader>

      <CardContent className="min-w-0 pt-0">
        {totalCohort === 0 ? (
          <Empty className="border border-dashed border-border bg-muted/40 py-7">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconInbox aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>{t('analytics.cohortEmptyTitle')}</EmptyTitle>
              <EmptyDescription>{t('analytics.cohortEmptyDesc')}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="w-full min-w-0 pt-1">
            <ChartContainer
              config={chartConfig}
              className="aspect-auto h-[230px] w-full min-w-0"
            >
              <BarChart
                accessibilityLayer
                data={chartData}
                barGap={4}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="window"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tick={{ fontSize: 12 }}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  width={42}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(value: number) => formatInt(value)}
                />
                <ChartTooltip
                  cursor={{ fill: 'var(--viz-cursor)', radius: 6 }}
                  content={
                    <ChartTooltipContent
                      indicator="dot"
                      labelFormatter={(_label, payload) => {
                        const row = payload?.[0]?.payload as
                          { label: string; ratio: number | null } | undefined;
                        if (!row) return '';
                        return t('chart.tooltip.retention', {
                          label: row.label,
                          rate: formatPercent(row.ratio),
                        });
                      }}
                    />
                  }
                />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar
                  dataKey="cohortSize"
                  fill="var(--color-cohortSize)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="eligible"
                  fill="var(--color-eligible)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="retained"
                  fill="var(--color-retained)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
              </BarChart>
            </ChartContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
