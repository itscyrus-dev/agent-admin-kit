import { OverviewDigestRow } from '@/components/overview/OverviewDigestRow';
import { OverviewKpiRow } from '@/components/overview/OverviewKpiRow';
import { OverviewTrendCard } from '@/components/overview/OverviewTrendCard';
import type { DashboardSnapshot, DashboardView } from '@/types/dashboard';

interface OverviewPageProps {
  data: DashboardSnapshot;
  onNavigate: (view: DashboardView) => void;
}

export function OverviewPage({ data, onNavigate }: OverviewPageProps) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <OverviewKpiRow overview={data.overview} />

      <OverviewTrendCard
        points={data.timeSeries}
        workspaceName={data.workspace.name}
        days={data.days}
        onNavigate={onNavigate}
      />

      <OverviewDigestRow data={data} onNavigate={onNavigate} />
    </div>
  );
}
