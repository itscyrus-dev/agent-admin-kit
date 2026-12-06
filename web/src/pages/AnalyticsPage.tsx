import { ChannelBreakdownCard } from '@/components/charts/ChannelBreakdownCard';
import { CohortRetentionChart } from '@/components/charts/CohortRetentionChart';
import { RevenueTrendChart } from '@/components/charts/RevenueTrendChart';
import { MetricCard } from '@/components/common/MetricCard';
import { CountTo } from '@/components/kit';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useI18n } from '@/i18n';
import type { DashboardSnapshot } from '@/types/dashboard';

interface AnalyticsPageProps {
  data: DashboardSnapshot;
}

export function AnalyticsPage({ data }: AnalyticsPageProps) {
  const { formatInt, formatPercent, t } = useI18n();
  const d1 = data.retention.find((item) => item.day === 1);
  const d7 = data.retention.find((item) => item.day === 7);
  const d30 = data.retention.find((item) => item.day === 30);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <section
        aria-label={t('analytics.kpiSection')}
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <MetricCard
          className="col-span-2 lg:col-span-1"
          tone="primary"
          title={t('analytics.kpi.d7Retention')}
          value={
            typeof d7?.ratio === 'number' ? (
              <CountTo value={d7.ratio} formatter={formatPercent} />
            ) : (
              formatPercent(d7?.ratio)
            )
          }
          badge={{
            text:
              d7 && d7.eligible > 0
                ? `n = ${formatInt(d7.eligible)}`
                : t('common.pending'),
            color: d7 && d7.eligible > 0 ? 'accent' : 'warning',
          }}
          details={
            <span>
              {t('analytics.kpi.d1d30', {
                d1: formatPercent(d1?.ratio),
                d30: formatPercent(d30?.ratio),
              })}
            </span>
          }
        />

        <MetricCard
          title={t('analytics.kpi.trialSignups')}
          value={<CountTo value={data.overview.trialStarts} formatter={formatInt} />}
          details={
            <span>
              {t('overview.kpi.paidActivations', {
                value: formatInt(data.overview.paidConversions),
              })}
            </span>
          }
        />

        <MetricCard
          title={t('analytics.kpi.avgSession')}
          value={<CountTo value={data.overview.avgSessionMinutes} decimals={1} />}
          unit={t('analytics.kpi.minUnit')}
          details={
            <span>
              {t('overview.kpi.dauMau', {
                value: formatPercent(data.overview.dauMauRatio),
              })}
            </span>
          }
        />

        <MetricCard
          title={t('analytics.kpi.bounceRate')}
          value={<CountTo value={data.overview.bounceRate} formatter={formatPercent} />}
          badge={{
            text:
              data.overview.bounceRate <= 0.34
                ? t('analytics.kpi.optimal')
                : t('analytics.kpi.watch'),
            color: data.overview.bounceRate <= 0.34 ? 'success' : 'warning',
          }}
          details={
            <span>
              {t('overview.kpi.sessions', {
                value: formatInt(data.overview.sessions),
              })}
            </span>
          }
        />
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="text-[15px] font-semibold tracking-tight sm:text-base">
              {t('analytics.velocityTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent className="min-w-0 pt-0">
            <RevenueTrendChart points={data.timeSeries} mode="acquisition" />
          </CardContent>
        </Card>

        <CohortRetentionChart cohorts={data.retention} />
      </div>

      <ChannelBreakdownCard channels={data.channels} />
    </div>
  );
}
