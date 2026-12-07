import { z } from 'zod';
import { firstQueryValue } from './api';

export type EnvironmentId = 'production' | 'staging' | 'sandbox';
export type RegionId = 'all' | 'na' | 'eu' | 'apac';
export type ConcreteRegionId = Exclude<RegionId, 'all'>;
export type WindowDays = 7 | 14 | 30 | 90;

export type DashboardView =
  | 'overview'
  | 'analytics'
  | 'profile'
  | 'system-users'
  | 'system-roles'
  | 'system-menus'
  // <demos-only:replace with="  | 'system-departments';">
  | 'system-departments'
  | 'components'
  | 'kit-forms'
  | 'kit-inputs'
  | 'kit-charts'
  | 'kit-table'
  | 'kit-display'
  | 'kit-overlays'
  | 'kit-upload'
  | 'access-demo';
// </demos-only:replace>

export type PlanTier = 'Enterprise' | 'Pro' | 'Starter';
export type UserStatus = 'active' | 'trial' | 'invited' | 'suspended';
export type InvoiceStatus = 'paid' | 'pending' | 'failed' | 'refunded';
export type TeamRole = 'Owner' | 'Admin' | 'Analyst' | 'Viewer';

export interface WorkspaceMetadata {
  id: string;
  name: string;
  domain: string;
  planTier: PlanTier;
  description: string;
}

export interface DashboardFilters {
  workspace: string;
  environment: EnvironmentId;
  region: RegionId;
  days: WindowDays;
}

export const dashboardQuerySchema = z.object({
  workspace: z.preprocess(
    firstQueryValue,
    z.string().trim().min(1).catch('acme-cloud'),
  ),
  environment: z.preprocess(
    firstQueryValue,
    z
      .string()
      .trim()
      .pipe(z.enum(['production', 'staging', 'sandbox']))
      .catch('production'),
  ),
  region: z.preprocess(
    firstQueryValue,
    z
      .string()
      .trim()
      .pipe(z.enum(['all', 'na', 'eu', 'apac']))
      .catch('all'),
  ),
  days: z.preprocess(
    firstQueryValue,
    z
      .string()
      .transform(Number)
      .pipe(z.literal([7, 14, 30, 90]))
      .catch(30),
  ),
});

export interface OverviewMetrics {
  mrr: number;
  mrrChangePct: number;
  arr: number;
  netNewMrr: number;
  activeUsers: number;
  activeUsersChangePct: number;
  sessions: number;
  dauMauRatio: number;
  conversionRate: number;
  conversionChangePct: number;
  trialStarts: number;
  paidConversions: number;
  uptimePct: number;
  p95LatencyMs: number;
  incidents: number;
  bounceRate: number;
  avgSessionMinutes: number;
}

export interface TimeSeriesPoint {
  id: string;
  label: string;
  dateRange: string;
  revenue: number;
  expansion: number;
  signups: number;
  activations: number;
  conversionRate: number;
}

export interface RetentionCohort {
  day: number;
  label: string;
  cohortSize: number;
  eligible: number;
  retained: number;
  ratio: number | null;
}

export interface ChannelMetric {
  id: string;
  channel: string;
  visitors: number;
  signups: number;
  conversionRate: number;
  revenue: number;
  share: number;
}

export interface DirectoryUser {
  id: string;
  name: string;
  email: string;
  company: string;
  role: string;
  plan: PlanTier;
  status: UserStatus;
  region: ConcreteRegionId;
  monthlySpend: number;
  sessions: number;
  lastActiveAt: number;
  joinedAt: number;
}

export interface PlanRevenueMetric {
  plan: PlanTier;
  customers: number;
  recurringRevenue: number;
  expansionRevenue: number;
  churnedRevenue: number;
  arpu: number;
}

export interface BillingInvoice {
  id: string;
  customerName: string;
  customerEmail: string;
  plan: PlanTier;
  cycle: 'Monthly' | 'Annual';
  amount: number;
  status: InvoiceStatus;
  issuedAt: number;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  department: string;
  mfaEnabled: boolean;
  status: 'active' | 'invited';
  lastSeenAt: number;
}

export interface DashboardSnapshot {
  generatedAt: number;
  from: number;
  days: WindowDays;
  workspace: WorkspaceMetadata;
  environment: EnvironmentId;
  region: RegionId;
  dataSource: 'demo' | 'api';
  overview: OverviewMetrics;
  timeSeries: TimeSeriesPoint[];
  retention: RetentionCohort[];
  channels: ChannelMetric[];
  users: DirectoryUser[];
  planRevenue: PlanRevenueMetric[];
  invoices: BillingInvoice[];
  teamMembers: TeamMember[];
}
