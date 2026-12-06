import { IconArrowRight } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useI18n } from '@/i18n';
import type { DashboardSnapshot, DashboardView } from '@/types/dashboard';

interface OverviewDigestRowProps {
  data: DashboardSnapshot;
  onNavigate: (view: DashboardView) => void;
}

export function OverviewDigestRow({ data, onNavigate }: OverviewDigestRowProps) {
  const { formatCurrency, formatInt, formatPercent, t } = useI18n();
  const totalPlanMrr = Math.max(
    1,
    data.planRevenue.reduce((sum, item) => sum + item.recurringRevenue, 0),
  );

  return (
    <section
      aria-label={t('overview.digest.section')}
      className="grid grid-cols-1 gap-3 lg:grid-cols-2"
    >
      <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
        <CardHeader className="items-center pb-0">
          <CardTitle className="text-[15px] font-semibold tracking-tight sm:text-base">
            {t('overview.digest.retentionTitle')}
          </CardTitle>
          <CardAction>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onNavigate('analytics')}
              className="control-pill touch-target h-8 rounded-full border-0 text-xs font-medium text-foreground"
            >
              <span>{t('nav.analytics.label')}</span>
              <IconArrowRight aria-hidden="true" data-icon="inline-end" />
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent className="grid grid-cols-2 gap-2.5 pt-0 sm:grid-cols-4">
          {data.retention.map((item) => (
            <div
              key={item.day}
              className="flex flex-col gap-1 rounded-xl bg-muted/60 px-3 py-2.5 tabular-nums"
            >
              <span className="text-[11px] font-medium text-muted-foreground">
                {t('cohort.dayLabel', { day: item.day })}
              </span>
              <span className="text-lg font-bold tracking-tight text-foreground">
                {formatPercent(item.ratio)}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {item.eligible > 0
                  ? `${formatInt(item.retained)} / ${formatInt(item.eligible)}`
                  : t('overview.digest.pendingWindow')}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
        <CardHeader className="items-center pb-0">
          <CardTitle className="text-[15px] font-semibold tracking-tight sm:text-base">
            {t('overview.digest.planMixTitle')}
          </CardTitle>
          <CardAction>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onNavigate('system-users')}
              className="control-pill touch-target h-8 rounded-full border-0 text-xs font-medium text-foreground"
            >
              <span>{t('nav.system-users.label')}</span>
              <IconArrowRight aria-hidden="true" data-icon="inline-end" />
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-3 pt-0">
          {data.planRevenue.map((tier) => {
            const sharePct = Math.round((tier.recurringRevenue / totalPlanMrr) * 100);
            const planLabel = t(`plan.${tier.plan}`);
            return (
              <div key={tier.plan} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="font-medium text-foreground">
                    {planLabel}{' '}
                    <span className="font-normal text-muted-foreground">
                      (
                      {t('overview.digest.accountsCount', {
                        count: formatInt(tier.customers),
                      })}
                      )
                    </span>
                  </span>
                  <span className="font-semibold text-foreground">
                    {formatCurrency(tier.recurringRevenue)}{' '}
                    <span className="font-normal text-muted-foreground">
                      ({sharePct}%)
                    </span>
                  </span>
                </div>
                <Progress
                  value={sharePct}
                  aria-label={t('overview.digest.planShareAria', {
                    plan: planLabel,
                    pct: sharePct,
                  })}
                  className="h-2"
                />
              </div>
            );
          })}
        </CardContent>
      </Card>
    </section>
  );
}
