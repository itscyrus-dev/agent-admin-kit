import { IconArrowRight, IconInbox } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import {
  RevenueTrendChart,
  type TrendChartMode,
} from '@/components/charts/RevenueTrendChart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useI18n } from '@/i18n';
import type { DashboardView, TimeSeriesPoint } from '@/types/dashboard';

interface OverviewTrendCardProps {
  points: TimeSeriesPoint[];
  workspaceName: string;
  days: number;
  onNavigate: (view: DashboardView) => void;
}

export function OverviewTrendCard({
  points,
  workspaceName,
  days,
  onNavigate,
}: OverviewTrendCardProps) {
  const { formatCurrency, formatInt, formatPercent, t } = useI18n();
  const [chartMode, setChartMode] = useState<TrendChartMode>('revenue');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activePoint = useMemo(() => {
    if (points.length === 0) return null;
    if (selectedId) {
      const matched = points.find((pt) => pt.id === selectedId);
      if (matched) return matched;
    }
    return points[points.length - 1] ?? null;
  }, [points, selectedId]);

  const peakPoint = useMemo(() => {
    if (points.length === 0) return null;
    return points.reduce((best, cur) => (cur.revenue > best.revenue ? cur : best));
  }, [points]);

  return (
    <section aria-labelledby="overview-trend-title">
      <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
        <CardHeader className="flex flex-col gap-2.5 pb-0 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="overview-trend-title"
              className="m-0 text-[15px] font-semibold tracking-tight text-foreground sm:text-base"
            >
              {t('overview.trend.title', { workspace: workspaceName, days })}
            </h2>
            {peakPoint ? (
              <Badge
                variant="secondary"
                className="bg-muted text-[11px] text-muted-foreground"
              >
                {t('overview.trend.peak', {
                  label: peakPoint.label,
                  value: formatCurrency(peakPoint.revenue),
                })}
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Tabs
              value={chartMode}
              onValueChange={(value) => {
                if (value === 'revenue' || value === 'acquisition') {
                  setChartMode(value);
                }
              }}
            >
              <TabsList
                aria-label={t('overview.trend.modeLabel')}
                className="min-h-8 rounded-full bg-[var(--control-bg)] p-0.5"
              >
                <TabsTrigger value="revenue" className="rounded-full px-3 text-xs">
                  {t('overview.trend.modeRevenue')}
                </TabsTrigger>
                <TabsTrigger value="acquisition" className="rounded-full px-3 text-xs">
                  {t('overview.trend.modeAcquisition')}
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Button
              type="button"
              size="sm"
              variant="default"
              onClick={() => onNavigate('analytics')}
              className="touch-target h-8 rounded-full border-0 bg-primary px-3.5 text-xs font-medium text-primary-foreground shadow-none hover:bg-primary/90"
            >
              <span>{t('overview.trend.deepDive')}</span>
              <IconArrowRight aria-hidden="true" data-icon="inline-end" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex min-w-0 flex-col gap-3 pt-0">
          {points.length === 0 ? (
            <Empty className="border border-dashed border-border bg-muted/40 py-7">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconInbox aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t('overview.trend.emptyTitle')}</EmptyTitle>
                <EmptyDescription>{t('overview.trend.emptyDesc')}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <RevenueTrendChart
                points={points}
                mode={chartMode}
                onSelectPoint={setSelectedId}
              />

              {activePoint ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/70 px-3 py-2 text-xs tabular-nums">
                  <span className="font-semibold text-foreground">
                    {activePoint.dateRange}
                  </span>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
                    <span>
                      {t('overview.trend.inspectorRevenue')}{' '}
                      <strong className="font-semibold text-primary">
                        {formatCurrency(activePoint.revenue)}
                      </strong>
                    </span>
                    <span>
                      {t('overview.trend.inspectorExpansion', {
                        value: formatCurrency(activePoint.expansion),
                      })}
                    </span>
                    <span>
                      {t('overview.trend.inspectorSignups', {
                        signups: formatInt(activePoint.signups),
                        paid: formatInt(activePoint.activations),
                        rate: formatPercent(activePoint.conversionRate),
                      })}
                    </span>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
