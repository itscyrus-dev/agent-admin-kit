import {
  IconChartArea,
  IconChartBar,
  IconChartDonut3,
  IconChartLine,
  IconChartRadar,
  IconGauge,
} from '@tabler/icons-react';
import { useState } from 'react';
import {
  AreaTrendChart,
  BarComparisonChart,
  DonutPieChart,
  LineTrendChart,
  PageHeader,
  RadarMetricChart,
  RadialProgressChart,
  StatusBadge,
} from '@/components/kit';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useI18n } from '@/i18n';

const TRAFFIC_DATA = [
  { month: 'Jul', web: 4200, api: 2400, target: 5800 },
  { month: 'Aug', web: 4850, api: 2900, target: 6200 },
  { month: 'Sep', web: 5120, api: 3450, target: 6800 },
  { month: 'Oct', web: 5980, api: 3920, target: 7400 },
  { month: 'Nov', web: 6640, api: 4510, target: 8100 },
  { month: 'Dec', web: 7320, api: 5180, target: 8800 },
];

const CHANNEL_BAR_DATA = [
  { channel: 'Direct', revenue: 4820, expansion: 1420 },
  { channel: 'Search', revenue: 3960, expansion: 1180 },
  { channel: 'Partner', revenue: 3150, expansion: 980 },
  { channel: 'Referral', revenue: 2640, expansion: 860 },
  { channel: 'Social', revenue: 1920, expansion: 540 },
];

const PLAN_PIE_DATA = [
  { key: 'enterprise', label: 'Enterprise', value: 52 },
  { key: 'pro', label: 'Pro', value: 31 },
  { key: 'starter', label: 'Starter', value: 12 },
  { key: 'trial', label: 'Trial', value: 5 },
];

const RADAR_DATA = [
  { metric: 'Speed', current: 92, baseline: 76 },
  { metric: 'Reliability', current: 96, baseline: 84 },
  { metric: 'Security', current: 94, baseline: 82 },
  { metric: 'A11y', current: 90, baseline: 72 },
  { metric: 'Consistency', current: 95, baseline: 70 },
  { metric: 'DX', current: 93, baseline: 78 },
];

export function KitChartsPage() {
  const { locale } = useI18n();
  const isZh = locale === 'zh-CN';
  const [areaStacked, setAreaStacked] = useState<'layered' | 'stacked'>('stacked');
  const [barMode, setBarMode] = useState<'grouped' | 'stacked'>('grouped');
  const [barLayout, setBarLayout] = useState<'horizontal' | 'vertical'>('horizontal');

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title={isZh ? '图表组件套件（Charts）' : 'Charts Kit (Recharts + shadcn)'}
        description={
          isZh
            ? '基于 Recharts 与 ChartContainer 封装的 6 类标准业务图表，全部绑定 --chart-1..5 语义变量，切换 12 套内置主题与浅/深色模式实时联动。'
            : 'Six reusable theme-aware chart wrappers built on Recharts and ChartContainer using --chart-1..5 tokens across all 12 built-in palettes.'
        }
        badge={
          <StatusBadge
            tone="success"
            label={isZh ? '6 类图表 · 主题联动' : '6 Charts · Theme Synced'}
          />
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconChartArea aria-hidden="true" className="size-4 text-primary" />
              <span>AreaTrendChart</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '渐变面积趋势图，支持叠层与堆叠模式，适用于流量、营收与活跃趋势。'
                : 'Smooth gradient area chart supporting layered and stacked series.'}
            </CardDescription>
            <CardAction>
              <ToggleGroup
                type="single"
                size="sm"
                value={areaStacked}
                onValueChange={(next) => {
                  if (next === 'layered' || next === 'stacked') setAreaStacked(next);
                }}
              >
                <ToggleGroupItem value="stacked">
                  {isZh ? '堆叠' : 'Stacked'}
                </ToggleGroupItem>
                <ToggleGroupItem value="layered">
                  {isZh ? '叠层' : 'Layered'}
                </ToggleGroupItem>
              </ToggleGroup>
            </CardAction>
          </CardHeader>
          <CardContent className="pt-0">
            <AreaTrendChart
              data={TRAFFIC_DATA}
              xKey="month"
              stacked={areaStacked === 'stacked'}
              series={[
                { key: 'web', label: isZh ? 'Web 控制台' : 'Web Console' },
                { key: 'api', label: isZh ? 'API 调用' : 'API Calls' },
              ]}
            />
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconChartBar aria-hidden="true" className="size-4 text-primary" />
              <span>BarComparisonChart</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '分组/堆叠柱状图与横向条形图，适用于渠道、部门与分类对比。'
                : 'Grouped, stacked, or horizontal bar comparisons for categories and channels.'}
            </CardDescription>
            <CardAction className="flex flex-wrap items-center gap-1.5">
              <ToggleGroup
                type="single"
                size="sm"
                value={barMode}
                onValueChange={(next) => {
                  if (next === 'grouped' || next === 'stacked') setBarMode(next);
                }}
              >
                <ToggleGroupItem value="grouped">
                  {isZh ? '分组' : 'Grouped'}
                </ToggleGroupItem>
                <ToggleGroupItem value="stacked">
                  {isZh ? '堆叠' : 'Stacked'}
                </ToggleGroupItem>
              </ToggleGroup>
              <ToggleGroup
                type="single"
                size="sm"
                value={barLayout}
                onValueChange={(next) => {
                  if (next === 'horizontal' || next === 'vertical') setBarLayout(next);
                }}
              >
                <ToggleGroupItem value="horizontal">
                  {isZh ? '纵向' : 'Column'}
                </ToggleGroupItem>
                <ToggleGroupItem value="vertical">
                  {isZh ? '横向' : 'Bar'}
                </ToggleGroupItem>
              </ToggleGroup>
            </CardAction>
          </CardHeader>
          <CardContent className="pt-0">
            <BarComparisonChart
              data={CHANNEL_BAR_DATA}
              xKey="channel"
              stacked={barMode === 'stacked'}
              layout={barLayout}
              series={[
                { key: 'revenue', label: isZh ? '经常性收入' : 'Recurring' },
                { key: 'expansion', label: isZh ? '增购收入' : 'Expansion' },
              ]}
            />
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconChartLine aria-hidden="true" className="size-4 text-primary" />
              <span>LineTrendChart</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '多序列折线图，支持虚线目标基准线（dashed），适合指标趋势与预算对比。'
                : 'Multi-series line chart with dashed benchmark lines for target tracking.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <LineTrendChart
              data={TRAFFIC_DATA}
              xKey="month"
              series={[
                { key: 'web', label: isZh ? '实际完成' : 'Actual' },
                { key: 'target', label: isZh ? '目标基准' : 'Target', dashed: true },
              ]}
            />
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconChartDonut3 aria-hidden="true" className="size-4 text-primary" />
              <span>DonutPieChart</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '环形分布图，支持中心主指标摘要与底部图例，适用于套餐/渠道占比。'
                : 'Donut breakdown chart with centered KPI summary and interactive legend.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <DonutPieChart
              data={PLAN_PIE_DATA}
              centerValue="1,284"
              centerLabel={isZh ? '活跃租户' : 'Workspaces'}
            />
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconChartRadar aria-hidden="true" className="size-4 text-primary" />
              <span>RadarMetricChart</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '多维度能力评估雷达图，适合模型评分、服务质量与团队能力矩阵。'
                : 'Multi-axis radar chart for capability scoring and benchmark comparison.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <RadarMetricChart
              data={RADAR_DATA}
              angleKey="metric"
              series={[
                { key: 'current', label: isZh ? '当前版本' : 'Current' },
                { key: 'baseline', label: isZh ? '基线标准' : 'Baseline' },
              ]}
            />
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconGauge aria-hidden="true" className="size-4 text-primary" />
              <span>RadialProgressChart</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '圆形径向进度环，适合 SLO 达标率、配额使用率与任务完成度展示。'
                : 'Circular radial gauges for SLO attainment, quota usage, and completion.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2 pt-0 sm:grid-cols-3">
            <RadialProgressChart
              value={96}
              label={isZh ? '接口可用性' : 'API SLO'}
              subtitle="99.96%"
              heightClassName="h-48"
            />
            <RadialProgressChart
              value={74}
              label={isZh ? '缓存命中率' : 'Cache Hit'}
              subtitle="74 / 100"
              heightClassName="h-48"
            />
            <RadialProgressChart
              value={62}
              label={isZh ? '配额已用' : 'Quota Used'}
              subtitle="62 GB / 100 GB"
              heightClassName="h-48"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
