import { MetricCard } from '@/components/common/MetricCard';
import { CountTo } from '@/components/kit';
import { useI18n } from '@/i18n';
import type { OverviewMetrics } from '@/types/dashboard';

interface OverviewKpiRowProps {
  overview: OverviewMetrics;
}

export function OverviewKpiRow({ overview }: OverviewKpiRowProps) {
  const {
    formatCompactCurrency,
    formatCurrency,
    formatInt,
    formatPercent,
    formatSignedPercent,
    t,
  } = useI18n();

  return (
    <section
      aria-label={t('overview.kpiSection')}
      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
    >
      <MetricCard
        className="col-span-2 lg:col-span-1"
        tone="primary"
        title={t('overview.kpi.mrr')}
        value={<CountTo value={overview.mrr} formatter={formatCurrency} />}
        badge={{
          text: t('overview.kpi.mrrBadge', {
            change: formatSignedPercent(overview.mrrChangePct),
          }),
          color: overview.mrrChangePct >= 0 ? 'success' : 'danger',
        }}
        details={
          <>
            <span>
              {t('overview.kpi.arr', {
                value: formatCompactCurrency(overview.arr),
              })}
            </span>
            <span>
              {t('overview.kpi.netExpansion', {
                value: formatCurrency(overview.netNewMrr),
              })}
            </span>
          </>
        }
      />

      <MetricCard
        title={t('overview.kpi.activeUsers')}
        value={<CountTo value={overview.activeUsers} formatter={formatInt} />}
        badge={{
          text: formatSignedPercent(overview.activeUsersChangePct),
          color: overview.activeUsersChangePct >= 0 ? 'accent' : 'danger',
        }}
        details={
          <>
            <span>
              {t('overview.kpi.sessions', {
                value: formatInt(overview.sessions),
              })}
            </span>
            <span>
              {t('overview.kpi.dauMau', {
                value: formatPercent(overview.dauMauRatio),
              })}
            </span>
          </>
        }
      />

      <MetricCard
        title={t('overview.kpi.conversion')}
        value={<CountTo value={overview.conversionRate} formatter={formatPercent} />}
        badge={{
          text: formatSignedPercent(overview.conversionChangePct),
          color: overview.conversionChangePct >= 0 ? 'default' : 'warning',
        }}
        details={
          <>
            <span>
              {t('overview.kpi.paidActivations', {
                value: formatInt(overview.paidConversions),
              })}
            </span>
            <span>
              {t('overview.kpi.trialSignups', {
                value: formatInt(overview.trialStarts),
              })}
            </span>
          </>
        }
      />

      <MetricCard
        title={t('overview.kpi.uptime')}
        value={<CountTo value={overview.uptimePct} decimals={2} suffix="%" />}
        badge={{
          text:
            overview.incidents === 0
              ? t('overview.kpi.healthy')
              : t('overview.kpi.incidentCount', { count: overview.incidents }),
          color: overview.incidents === 0 ? 'success' : 'warning',
        }}
        details={
          <>
            <span>{t('overview.kpi.p95Latency', { ms: overview.p95LatencyMs })}</span>
            <span>
              {t('overview.kpi.avgSession', {
                min: overview.avgSessionMinutes,
              })}
            </span>
          </>
        }
      />
    </section>
  );
}
