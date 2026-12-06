import { useId } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  RadialBar,
  RadialBarChart,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { cn } from '@/lib/utils';

export interface ChartSeriesItem {
  key: string;
  label: string;
  /** Semantic CSS var token; defaults to var(--chart-1..5). */
  color?: string;
  dashed?: boolean;
}

const CHART_COLOR_TOKENS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-5)',
  'var(--chart-4)',
] as const;

function getSeriesColor(index: number, explicit?: string): string {
  return (
    explicit ??
    CHART_COLOR_TOKENS[index % CHART_COLOR_TOKENS.length] ??
    'var(--chart-1)'
  );
}

function buildChartConfig(series: readonly ChartSeriesItem[]): ChartConfig {
  const config: ChartConfig = {};
  series.forEach((item, index) => {
    config[item.key] = {
      label: item.label,
      color: getSeriesColor(index, item.color),
    };
  });
  return config;
}

export interface AreaTrendChartProps {
  data: Record<string, string | number>[];
  xKey: string;
  series: readonly ChartSeriesItem[];
  stacked?: boolean;
  showLegend?: boolean;
  heightClassName?: string;
  className?: string;
}

export function AreaTrendChart({
  data,
  xKey,
  series,
  stacked = false,
  showLegend = true,
  heightClassName = 'h-64',
  className,
}: AreaTrendChartProps) {
  const gradientPrefix = useId().replace(/:/g, '');
  const config = buildChartConfig(series);

  return (
    <ChartContainer
      config={config}
      className={cn('aspect-auto w-full', heightClassName, className)}
    >
      <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          {series.map((item, index) => {
            const color = getSeriesColor(index, item.color);
            return (
              <linearGradient
                key={item.key}
                id={`${gradientPrefix}-${item.key}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="5%" stopColor={color} stopOpacity={0.34} />
                <stop offset="95%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
            );
          })}
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey={xKey} tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={44} />
        <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
        {showLegend ? <ChartLegend content={<ChartLegendContent />} /> : null}
        {series.map((item, index) => {
          const color = getSeriesColor(index, item.color);
          return (
            <Area
              key={item.key}
              type="monotone"
              dataKey={item.key}
              name={item.label}
              stackId={stacked ? 'area' : undefined}
              stroke={color}
              strokeWidth={2}
              fill={`url(#${gradientPrefix}-${item.key})`}
              activeDot={{ r: 4 }}
            />
          );
        })}
      </AreaChart>
    </ChartContainer>
  );
}

export interface BarComparisonChartProps {
  data: Record<string, string | number>[];
  xKey: string;
  series: readonly ChartSeriesItem[];
  stacked?: boolean;
  layout?: 'horizontal' | 'vertical';
  showLegend?: boolean;
  heightClassName?: string;
  className?: string;
}

export function BarComparisonChart({
  data,
  xKey,
  series,
  stacked = false,
  layout = 'horizontal',
  showLegend = true,
  heightClassName = 'h-64',
  className,
}: BarComparisonChartProps) {
  const config = buildChartConfig(series);
  const isVertical = layout === 'vertical';

  return (
    <ChartContainer
      config={config}
      className={cn('aspect-auto w-full', heightClassName, className)}
    >
      <BarChart
        data={data}
        layout={layout}
        margin={{ top: 8, right: 12, left: isVertical ? 12 : 0, bottom: 0 }}
      >
        <CartesianGrid
          vertical={isVertical}
          horizontal={!isVertical}
          strokeDasharray="3 3"
        />
        {isVertical ? (
          <>
            <XAxis type="number" tickLine={false} axisLine={false} />
            <YAxis
              type="category"
              dataKey={xKey}
              tickLine={false}
              axisLine={false}
              width={72}
            />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis tickLine={false} axisLine={false} width={44} />
          </>
        )}
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent indicator="dot" />}
        />
        {showLegend ? <ChartLegend content={<ChartLegendContent />} /> : null}
        {series.map((item, index) => {
          const color = getSeriesColor(index, item.color);
          const isTopInStack = !stacked || index === series.length - 1;
          const radius: [number, number, number, number] = isVertical
            ? isTopInStack
              ? [0, 6, 6, 0]
              : [0, 0, 0, 0]
            : isTopInStack
              ? [6, 6, 0, 0]
              : [0, 0, 0, 0];

          return (
            <Bar
              key={item.key}
              dataKey={item.key}
              name={item.label}
              stackId={stacked ? 'bar' : undefined}
              fill={color}
              radius={radius}
              maxBarSize={28}
            />
          );
        })}
      </BarChart>
    </ChartContainer>
  );
}

export interface LineTrendChartProps {
  data: Record<string, string | number>[];
  xKey: string;
  series: readonly ChartSeriesItem[];
  showLegend?: boolean;
  heightClassName?: string;
  className?: string;
}

export function LineTrendChart({
  data,
  xKey,
  series,
  showLegend = true,
  heightClassName = 'h-64',
  className,
}: LineTrendChartProps) {
  const config = buildChartConfig(series);

  return (
    <ChartContainer
      config={config}
      className={cn('aspect-auto w-full', heightClassName, className)}
    >
      <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey={xKey} tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={44} />
        <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
        {showLegend ? <ChartLegend content={<ChartLegendContent />} /> : null}
        {series.map((item, index) => {
          const color = getSeriesColor(index, item.color);
          return (
            <Line
              key={item.key}
              type="monotone"
              dataKey={item.key}
              name={item.label}
              stroke={color}
              strokeWidth={2}
              strokeDasharray={item.dashed ? '5 4' : undefined}
              dot={{ r: 2.5, fill: color }}
              activeDot={{ r: 5 }}
            />
          );
        })}
      </LineChart>
    </ChartContainer>
  );
}

export interface DonutPieSlice {
  key: string;
  label: string;
  value: number;
  color?: string;
}

export interface DonutPieChartProps {
  data: readonly DonutPieSlice[];
  centerLabel?: string;
  centerValue?: string | number;
  innerRadius?: number;
  outerRadius?: number;
  showLegend?: boolean;
  heightClassName?: string;
  className?: string;
}

export function DonutPieChart({
  data,
  centerLabel,
  centerValue,
  innerRadius = 56,
  outerRadius = 86,
  showLegend = true,
  heightClassName = 'h-64',
  className,
}: DonutPieChartProps) {
  const config: ChartConfig = {};
  const chartData = data.map((item, index) => {
    const color = getSeriesColor(index, item.color);
    config[item.key] = { label: item.label, color };
    return { ...item, fill: color };
  });

  return (
    <div className={cn('relative w-full', className)}>
      <ChartContainer
        config={config}
        className={cn('aspect-auto w-full', heightClassName)}
      >
        <PieChart>
          <ChartTooltip
            content={<ChartTooltipContent nameKey="key" indicator="dot" />}
          />
          {showLegend ? (
            <ChartLegend content={<ChartLegendContent nameKey="key" />} />
          ) : null}
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="key"
            innerRadius={innerRadius}
            outerRadius={outerRadius}
            paddingAngle={2}
            strokeWidth={0}
          >
            {chartData.map((entry) => (
              <Cell key={entry.key} fill={entry.fill} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>

      {centerValue !== undefined ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-5 text-center"
        >
          <span className="text-xl font-semibold tracking-tight text-foreground tabular-nums">
            {centerValue}
          </span>
          {centerLabel ? (
            <span className="text-[11px] text-muted-foreground">{centerLabel}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export interface RadarMetricChartProps {
  data: Record<string, string | number>[];
  angleKey: string;
  series: readonly ChartSeriesItem[];
  showLegend?: boolean;
  heightClassName?: string;
  className?: string;
}

export function RadarMetricChart({
  data,
  angleKey,
  series,
  showLegend = true,
  heightClassName = 'h-64',
  className,
}: RadarMetricChartProps) {
  const config = buildChartConfig(series);

  return (
    <ChartContainer
      config={config}
      className={cn('aspect-auto w-full', heightClassName, className)}
    >
      <RadarChart data={data}>
        <PolarGrid />
        <PolarAngleAxis dataKey={angleKey} />
        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
        <ChartTooltip content={<ChartTooltipContent indicator="dot" />} />
        {showLegend ? <ChartLegend content={<ChartLegendContent />} /> : null}
        {series.map((item, index) => {
          const color = getSeriesColor(index, item.color);
          return (
            <Radar
              key={item.key}
              dataKey={item.key}
              name={item.label}
              stroke={color}
              fill={color}
              fillOpacity={index === 0 ? 0.28 : 0.16}
              strokeWidth={2}
            />
          );
        })}
      </RadarChart>
    </ChartContainer>
  );
}

export interface RadialProgressChartProps {
  value: number;
  max?: number;
  label: string;
  subtitle?: string;
  heightClassName?: string;
  className?: string;
}

export function RadialProgressChart({
  value,
  max = 100,
  label,
  subtitle,
  heightClassName = 'h-56',
  className,
}: RadialProgressChartProps) {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  const config: ChartConfig = {
    progress: { label, color: 'var(--chart-1)' },
  };
  const data = [{ name: label, progress: pct, fill: 'var(--chart-1)' }];

  return (
    <div className={cn('relative w-full', className)}>
      <ChartContainer
        config={config}
        className={cn('aspect-auto w-full', heightClassName)}
      >
        <RadialBarChart
          data={data}
          startAngle={90}
          endAngle={90 - (pct / 100) * 360}
          innerRadius={64}
          outerRadius={90}
        >
          <RadialBar dataKey="progress" background cornerRadius={10} />
        </RadialBarChart>
      </ChartContainer>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
          {pct}%
        </span>
        <span className="text-xs font-medium text-foreground">{label}</span>
        {subtitle ? (
          <span className="mt-0.5 text-[11px] text-muted-foreground">{subtitle}</span>
        ) : null}
      </div>
    </div>
  );
}
