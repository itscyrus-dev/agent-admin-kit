import { IconChartBar } from '@tabler/icons-react';
import { useI18n } from '@/i18n';

const PREVIEW_BARS = [42, 68, 56, 84, 72, 92, 64, 78] as const;

export function LoginShowcase() {
  const { formatCurrency, t } = useI18n();

  return (
    <aside className="relative hidden w-[46%] shrink-0 flex-col justify-between border-r border-border bg-card p-10 lg:flex xl:w-[50%] xl:p-14">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
        >
          <IconChartBar className="size-4" />
        </span>
        <span className="text-lg font-semibold tracking-tight text-foreground">
          {t('brand.name')}
        </span>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-col gap-8">
        <div className="glass-panel flex flex-col gap-5 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t('login.showcase.metricLabel')}
              </span>
              <span className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
                {formatCurrency(148420)}
              </span>
            </div>
            <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">
              {t('login.showcase.badge')}
            </span>
          </div>

          <div
            aria-hidden="true"
            className="flex h-28 items-end justify-between gap-2.5 pt-2"
          >
            {PREVIEW_BARS.map((height, idx) => (
              <div key={idx} className="flex h-full flex-1 items-end gap-1">
                <div
                  className="flex-1 rounded-t-sm bg-[var(--chart-2)]"
                  style={{ height: `${Math.min(100, height + 10)}%` }}
                />
                <div
                  className="flex-1 rounded-t-sm bg-[var(--chart-1)]"
                  style={{ height: `${height}%` }}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="m-0 text-2xl font-semibold tracking-tight text-foreground">
            {t('login.showcase.heading')}
          </h2>
          <p className="m-0 text-sm leading-relaxed text-muted-foreground">
            {t('login.showcase.desc')}
          </p>
        </div>
      </div>

      <p className="m-0 text-xs text-muted-foreground">
        {t('brand.name')} · {t('brand.tagline')}
      </p>
    </aside>
  );
}
