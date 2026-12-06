import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useI18n, type MessageKey } from '@/i18n';
import type { ChannelMetric } from '@/types/dashboard';

interface ChannelBreakdownCardProps {
  channels: ChannelMetric[];
}

const CHANNEL_LABEL_KEYS: Record<string, MessageKey> = {
  organic: 'channel.organic',
  direct: 'channel.direct',
  referral: 'channel.referral',
  paid: 'channel.paid',
  api: 'channel.api',
};

export function ChannelBreakdownCard({ channels }: ChannelBreakdownCardProps) {
  const { formatCurrency, formatInt, formatPercent, t } = useI18n();
  const totalVisitors = channels.reduce((sum, c) => sum + c.visitors, 0);

  return (
    <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
      <CardHeader className="items-center pb-0">
        <CardTitle className="text-[15px] font-semibold tracking-tight sm:text-base">
          {t('analytics.channelsTitle')}
        </CardTitle>
        <CardAction>
          <span className="text-xs text-muted-foreground/80 tabular-nums">
            {t('analytics.channelsVisitors', {
              count: formatInt(totalVisitors),
            })}
          </span>
        </CardAction>
      </CardHeader>

      <CardContent className="min-w-0 pt-0">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="channels-table-caption"
          className="overflow-x-auto rounded-xl border border-border/70 bg-card focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Table className="min-w-[640px]">
            <caption id="channels-table-caption" className="visually-hidden">
              {t('analytics.channelsCaption')}
            </caption>
            <TableHeader className="bg-muted/55">
              <TableRow className="hover:bg-transparent">
                <TableHead
                  scope="col"
                  className="h-9 px-3 text-xs font-medium text-muted-foreground"
                >
                  {t('analytics.col.channel')}
                </TableHead>
                <TableHead
                  scope="col"
                  className="h-9 px-3 text-right text-xs font-medium text-muted-foreground"
                >
                  {t('analytics.col.visitors')}
                </TableHead>
                <TableHead
                  scope="col"
                  className="h-9 px-3 text-right text-xs font-medium text-muted-foreground"
                >
                  {t('analytics.col.signups')}
                </TableHead>
                <TableHead
                  scope="col"
                  className="h-9 px-3 text-right text-xs font-medium text-muted-foreground"
                >
                  {t('analytics.col.conversion')}
                </TableHead>
                <TableHead
                  scope="col"
                  className="h-9 px-3 text-right text-xs font-medium text-muted-foreground"
                >
                  {t('analytics.col.revenue')}
                </TableHead>
                <TableHead
                  scope="col"
                  className="h-9 w-36 px-3 text-xs font-medium text-muted-foreground"
                >
                  {t('analytics.col.share')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {channels.map((item) => {
                const sharePct = Math.round(item.share * 100);
                const labelKey = CHANNEL_LABEL_KEYS[item.id];
                const channelLabel = labelKey ? t(labelKey) : item.channel;

                return (
                  <TableRow key={item.id} className="text-[13px]">
                    <th
                      scope="row"
                      className="px-3 py-2.5 text-left font-medium text-foreground"
                    >
                      {channelLabel}
                    </th>
                    <TableCell className="px-3 py-2.5 text-right tabular-nums">
                      {formatInt(item.visitors)}
                    </TableCell>
                    <TableCell className="px-3 py-2.5 text-right tabular-nums">
                      {formatInt(item.signups)}
                    </TableCell>
                    <TableCell className="px-3 py-2.5 text-right tabular-nums">
                      {formatPercent(item.conversionRate)}
                    </TableCell>
                    <TableCell className="px-3 py-2.5 text-right font-medium text-primary tabular-nums">
                      {formatCurrency(item.revenue)}
                    </TableCell>
                    <TableCell className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <Progress
                          value={sharePct}
                          aria-label={t('analytics.channelShareAria', {
                            channel: channelLabel,
                            pct: sharePct,
                          })}
                          className="h-1.5 flex-1"
                        />
                        <span className="w-8 text-right text-xs text-muted-foreground tabular-nums">
                          {sharePct}%
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
