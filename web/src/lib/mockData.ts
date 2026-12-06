import type {
  BillingInvoice,
  ChannelMetric,
  ConcreteRegionId,
  DashboardFilters,
  DashboardSnapshot,
  DirectoryUser,
  EnvironmentId,
  PlanRevenueMetric,
  PlanTier,
  RegionId,
  RetentionCohort,
  TeamMember,
  TimeSeriesPoint,
  UserStatus,
  WorkspaceMetadata,
} from '@/types/dashboard';
import { DEFAULT_WORKSPACE, WORKSPACE_CATALOG } from './filters';

const WORKSPACE_MULTIPLIER: Record<string, number> = {
  'acme-cloud': 1.0,
  'nova-commerce': 0.78,
  'pulse-ai': 1.34,
};

const ENVIRONMENT_MULTIPLIER: Record<EnvironmentId, number> = {
  production: 1.0,
  staging: 0.24,
  sandbox: 0.12,
};

const REGION_MULTIPLIER: Record<RegionId, number> = {
  all: 1.0,
  na: 0.48,
  eu: 0.31,
  apac: 0.21,
};

function seededRatio(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash % 10_000);
}

const BASE_USERS: ReadonlyArray<{
  id: string;
  name: string;
  email: string;
  company: string;
  role: string;
  plan: PlanTier;
  status: UserStatus;
  region: ConcreteRegionId;
  baseSpend: number;
  baseSessions: number;
  lastActiveHoursAgo: number;
  joinedDaysAgo: number;
}> = [
  {
    id: 'usr-101',
    name: 'Elena Vance',
    email: 'elena.vance@northstar.io',
    company: 'Northstar Systems',
    role: 'VP Engineering',
    plan: 'Enterprise',
    status: 'active',
    region: 'na',
    baseSpend: 2400,
    baseSessions: 142,
    lastActiveHoursAgo: 1,
    joinedDaysAgo: 210,
  },
  {
    id: 'usr-102',
    name: 'Marcus Chen',
    email: 'm.chen@helioslabs.dev',
    company: 'Helios Labs',
    role: 'Staff Engineer',
    plan: 'Enterprise',
    status: 'active',
    region: 'apac',
    baseSpend: 1950,
    baseSessions: 118,
    lastActiveHoursAgo: 2,
    joinedDaysAgo: 175,
  },
  {
    id: 'usr-103',
    name: 'Clara Lindqvist',
    email: 'clara@nordicgrid.se',
    company: 'NordicGrid',
    role: 'Head of Product',
    plan: 'Pro',
    status: 'active',
    region: 'eu',
    baseSpend: 680,
    baseSessions: 94,
    lastActiveHoursAgo: 3,
    joinedDaysAgo: 148,
  },
  {
    id: 'usr-104',
    name: 'Devon Brooks',
    email: 'devon@latticepay.com',
    company: 'LatticePay',
    role: 'Operations Lead',
    plan: 'Enterprise',
    status: 'active',
    region: 'na',
    baseSpend: 3100,
    baseSessions: 164,
    lastActiveHoursAgo: 1,
    joinedDaysAgo: 260,
  },
  {
    id: 'usr-105',
    name: 'Hannah Sato',
    email: 'hannah@kuroda.jp',
    company: 'Kuroda Cloud',
    role: 'Data Analyst',
    plan: 'Pro',
    status: 'active',
    region: 'apac',
    baseSpend: 540,
    baseSessions: 83,
    lastActiveHoursAgo: 5,
    joinedDaysAgo: 112,
  },
  {
    id: 'usr-106',
    name: 'Lukas Weber',
    email: 'lukas.weber@alpenwerk.de',
    company: 'Alpenwerk GmbH',
    role: 'CTO',
    plan: 'Enterprise',
    status: 'active',
    region: 'eu',
    baseSpend: 2750,
    baseSessions: 131,
    lastActiveHoursAgo: 4,
    joinedDaysAgo: 195,
  },
  {
    id: 'usr-107',
    name: 'Priya Nair',
    email: 'priya@veridian.ai',
    company: 'Veridian AI',
    role: 'Growth Manager',
    plan: 'Pro',
    status: 'trial',
    region: 'na',
    baseSpend: 0,
    baseSessions: 39,
    lastActiveHoursAgo: 6,
    joinedDaysAgo: 9,
  },
  {
    id: 'usr-108',
    name: 'Mateo Morales',
    email: 'mateo@solarisops.io',
    company: 'Solaris Ops',
    role: 'DevOps Lead',
    plan: 'Pro',
    status: 'active',
    region: 'na',
    baseSpend: 490,
    baseSessions: 76,
    lastActiveHoursAgo: 9,
    joinedDaysAgo: 88,
  },
  {
    id: 'usr-109',
    name: 'Sophie Laurent',
    email: 'sophie@atelierdata.fr',
    company: 'Atelier Data',
    role: 'Analytics Lead',
    plan: 'Starter',
    status: 'active',
    region: 'eu',
    baseSpend: 149,
    baseSessions: 52,
    lastActiveHoursAgo: 11,
    joinedDaysAgo: 64,
  },
  {
    id: 'usr-110',
    name: 'Daniel Park',
    email: 'dpark@seoulstack.kr',
    company: 'SeoulStack',
    role: 'Engineering Manager',
    plan: 'Enterprise',
    status: 'active',
    region: 'apac',
    baseSpend: 2200,
    baseSessions: 127,
    lastActiveHoursAgo: 3,
    joinedDaysAgo: 184,
  },
  {
    id: 'usr-111',
    name: 'Nora Okafor',
    email: 'nora@meridianhq.co.uk',
    company: 'Meridian HQ',
    role: 'Finance Director',
    plan: 'Pro',
    status: 'active',
    region: 'eu',
    baseSpend: 620,
    baseSessions: 68,
    lastActiveHoursAgo: 14,
    joinedDaysAgo: 120,
  },
  {
    id: 'usr-112',
    name: 'Liam O’Connor',
    email: 'liam@harborfreight.dev',
    company: 'Harbor DevTools',
    role: 'Product Manager',
    plan: 'Starter',
    status: 'trial',
    region: 'na',
    baseSpend: 0,
    baseSessions: 24,
    lastActiveHoursAgo: 18,
    joinedDaysAgo: 6,
  },
  {
    id: 'usr-113',
    name: 'Amara Patel',
    email: 'amara@singaporefx.sg',
    company: 'Clearstream SG',
    role: 'Security Architect',
    plan: 'Enterprise',
    status: 'active',
    region: 'apac',
    baseSpend: 2890,
    baseSessions: 109,
    lastActiveHoursAgo: 7,
    joinedDaysAgo: 230,
  },
  {
    id: 'usr-114',
    name: 'Julian Ross',
    email: 'jross@cobaltmedia.com',
    company: 'Cobalt Media',
    role: 'Solutions Engineer',
    plan: 'Starter',
    status: 'suspended',
    region: 'na',
    baseSpend: 99,
    baseSessions: 12,
    lastActiveHoursAgo: 168,
    joinedDaysAgo: 95,
  },
  {
    id: 'usr-115',
    name: 'Freja Holm',
    email: 'freja@krono.dk',
    company: 'Krono Analytics',
    role: 'Platform Lead',
    plan: 'Pro',
    status: 'invited',
    region: 'eu',
    baseSpend: 450,
    baseSessions: 4,
    lastActiveHoursAgo: 48,
    joinedDaysAgo: 3,
  },
  {
    id: 'usr-116',
    name: 'Owen Takahashi',
    email: 'owen@pacificmesh.au',
    company: 'Pacific Mesh',
    role: 'Infrastructure Lead',
    plan: 'Starter',
    status: 'active',
    region: 'apac',
    baseSpend: 179,
    baseSessions: 47,
    lastActiveHoursAgo: 21,
    joinedDaysAgo: 74,
  },
];

const TEAM_MEMBERS: readonly TeamMember[] = [
  {
    id: 'tm-01',
    name: 'Alex Rivera',
    email: 'alex.rivera@acme.dev',
    role: 'Owner',
    department: 'Platform Engineering',
    mfaEnabled: true,
    status: 'active',
    lastSeenAt: 1000 * 60 * 5,
  },
  {
    id: 'tm-02',
    name: 'Maya Lin',
    email: 'maya.lin@acme.dev',
    role: 'Admin',
    department: 'Security & Compliance',
    mfaEnabled: true,
    status: 'active',
    lastSeenAt: 1000 * 60 * 24,
  },
  {
    id: 'tm-03',
    name: 'Samuel Grant',
    email: 'sam.grant@acme.dev',
    role: 'Admin',
    department: 'Revenue Operations',
    mfaEnabled: true,
    status: 'active',
    lastSeenAt: 1000 * 60 * 90,
  },
  {
    id: 'tm-04',
    name: 'Chloe Bennett',
    email: 'chloe.bennett@acme.dev',
    role: 'Analyst',
    department: 'Growth Analytics',
    mfaEnabled: true,
    status: 'active',
    lastSeenAt: 1000 * 60 * 180,
  },
  {
    id: 'tm-05',
    name: 'Victor Alvarez',
    email: 'victor.alvarez@acme.dev',
    role: 'Analyst',
    department: 'Customer Success',
    mfaEnabled: false,
    status: 'active',
    lastSeenAt: 1000 * 60 * 420,
  },
  {
    id: 'tm-06',
    name: 'Grace Kim',
    email: 'grace.kim@acme.dev',
    role: 'Viewer',
    department: 'Finance',
    mfaEnabled: false,
    status: 'invited',
    lastSeenAt: 1000 * 60 * 60 * 30,
  },
];

function buildTimeSeries(
  filters: DashboardFilters,
  scale: number,
  seedBase: number,
  now: number,
): TimeSeriesPoint[] {
  const bucketCount =
    filters.days === 7 ? 7 : filters.days === 14 ? 7 : filters.days === 30 ? 10 : 12;
  const bucketSpanDays = filters.days / bucketCount;
  const dayMs = 24 * 60 * 60 * 1000;
  const shortDate = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  });

  const points: TimeSeriesPoint[] = [];

  for (let i = 0; i < bucketCount; i += 1) {
    const startMs = now - (bucketCount - i) * bucketSpanDays * dayMs;
    const endMs = now - (bucketCount - i - 1) * bucketSpanDays * dayMs;
    const progress = i / Math.max(1, bucketCount - 1);
    const wave = 0.88 + seededRatio(seedBase + i * 17) * 0.24 + progress * 0.18;

    const revenue = Math.round((8_600 * bucketSpanDays * scale * wave) / 3);
    const expansion = Math.round(
      revenue * (0.16 + seededRatio(seedBase + i * 31) * 0.08),
    );
    const signups = Math.max(6, Math.round((145 * bucketSpanDays * scale * wave) / 3));
    const conversionRate = Number(
      Math.min(
        0.48,
        Math.max(
          0.11,
          0.22 + progress * 0.05 + (seededRatio(seedBase + i * 43) - 0.5) * 0.06,
        ),
      ).toFixed(3),
    );
    const activations = Math.round(signups * conversionRate);

    const startLabel = shortDate.format(new Date(startMs));
    const endLabel = shortDate.format(new Date(endMs));

    points.push({
      id: `bucket-${i + 1}`,
      label: filters.days === 7 ? endLabel : startLabel,
      dateRange: filters.days === 7 ? endLabel : `${startLabel} – ${endLabel}`,
      revenue,
      expansion,
      signups,
      activations,
      conversionRate,
    });
  }

  return points;
}

function buildRetention(
  days: number,
  cohortSize: number,
  seedBase: number,
): RetentionCohort[] {
  const windows: ReadonlyArray<{ day: number; label: string; baseRate: number }> = [
    { day: 1, label: 'Day 1', baseRate: 0.68 },
    { day: 7, label: 'Day 7', baseRate: 0.46 },
    { day: 14, label: 'Day 14', baseRate: 0.37 },
    { day: 30, label: 'Day 30', baseRate: 0.29 },
  ];

  return windows.map((win, idx) => {
    const maturityFraction = Math.min(1, Math.max(0, (days - win.day + 1) / days));
    const eligible = Math.round(cohortSize * maturityFraction);
    if (eligible <= 0) {
      return {
        day: win.day,
        label: win.label,
        cohortSize,
        eligible: 0,
        retained: 0,
        ratio: null,
      };
    }
    const variance = (seededRatio(seedBase + idx * 53) - 0.5) * 0.06;
    const rate = Math.min(0.92, Math.max(0.12, win.baseRate + variance));
    const retained = Math.min(eligible, Math.round(eligible * rate));
    return {
      day: win.day,
      label: win.label,
      cohortSize,
      eligible,
      retained,
      ratio: retained / eligible,
    };
  });
}

function buildChannels(
  totalRevenue: number,
  totalSignups: number,
  seedBase: number,
): ChannelMetric[] {
  const definitions = [
    { id: 'organic', channel: 'Organic Search', weight: 0.34, conv: 0.058 },
    { id: 'direct', channel: 'Direct & Product-Led', weight: 0.26, conv: 0.074 },
    { id: 'referral', channel: 'Partner Referrals', weight: 0.18, conv: 0.089 },
    { id: 'paid', channel: 'Paid Acquisition', weight: 0.14, conv: 0.041 },
    { id: 'api', channel: 'Marketplace & Integrations', weight: 0.08, conv: 0.066 },
  ] as const;

  return definitions.map((def, idx) => {
    const jitter = 0.92 + seededRatio(seedBase + idx * 29) * 0.16;
    const share = def.weight;
    const signups = Math.max(4, Math.round(totalSignups * share * jitter));
    const conversionRate = Math.min(0.16, def.conv * jitter);
    const visitors = Math.max(signups, Math.round(signups / conversionRate));
    const revenue = Math.round(totalRevenue * share * jitter);
    return {
      id: def.id,
      channel: def.channel,
      visitors,
      signups,
      conversionRate,
      revenue,
      share,
    };
  });
}

function buildPlanRevenue(
  mrr: number,
  activeUsers: number,
  seedBase: number,
): PlanRevenueMetric[] {
  const tiers: ReadonlyArray<{
    plan: PlanTier;
    revShare: number;
    custShare: number;
    expRate: number;
    churnRate: number;
  }> = [
    {
      plan: 'Enterprise',
      revShare: 0.56,
      custShare: 0.14,
      expRate: 0.19,
      churnRate: 0.014,
    },
    { plan: 'Pro', revShare: 0.31, custShare: 0.42, expRate: 0.12, churnRate: 0.028 },
    {
      plan: 'Starter',
      revShare: 0.13,
      custShare: 0.44,
      expRate: 0.06,
      churnRate: 0.046,
    },
  ];

  return tiers.map((tier, idx) => {
    const variance = 0.95 + seededRatio(seedBase + idx * 19) * 0.1;
    const recurringRevenue = Math.round(mrr * tier.revShare * variance);
    const customers = Math.max(1, Math.round(activeUsers * 0.12 * tier.custShare));
    const expansionRevenue = Math.round(recurringRevenue * tier.expRate);
    const churnedRevenue = Math.round(recurringRevenue * tier.churnRate);
    return {
      plan: tier.plan,
      customers,
      recurringRevenue,
      expansionRevenue,
      churnedRevenue,
      arpu: Math.round(recurringRevenue / customers),
    };
  });
}

export function buildMockDashboardSnapshot(
  filters: DashboardFilters,
  now = Date.now(),
): DashboardSnapshot {
  const workspace: WorkspaceMetadata =
    WORKSPACE_CATALOG.find((item) => item.id === filters.workspace) ??
    DEFAULT_WORKSPACE;

  const wsMult = WORKSPACE_MULTIPLIER[workspace.id] ?? 1.0;
  const envMult = ENVIRONMENT_MULTIPLIER[filters.environment];
  const regMult = REGION_MULTIPLIER[filters.region];
  const scale = wsMult * envMult * regMult;
  const seedBase = hashString(
    `${workspace.id}|${filters.environment}|${filters.region}|${filters.days}`,
  );

  const dayMs = 24 * 60 * 60 * 1000;
  const timeSeries = buildTimeSeries(filters, scale, seedBase, now);
  const totalRevenue = timeSeries.reduce((sum, pt) => sum + pt.revenue, 0);
  const totalExpansion = timeSeries.reduce((sum, pt) => sum + pt.expansion, 0);
  const totalSignups = timeSeries.reduce((sum, pt) => sum + pt.signups, 0);
  const totalActivations = timeSeries.reduce((sum, pt) => sum + pt.activations, 0);

  const mrr = Math.round((totalRevenue / filters.days) * 30);
  const activeUsers = Math.max(
    18,
    Math.round(
      4_850 *
        scale *
        (0.72 + filters.days / 90) *
        (0.94 + seededRatio(seedBase + 3) * 0.12),
    ),
  );
  const sessions = Math.round(activeUsers * (4.1 + seededRatio(seedBase + 5) * 1.4));
  const conversionRate = totalSignups > 0 ? totalActivations / totalSignups : 0.24;

  const users: DirectoryUser[] = BASE_USERS.filter(
    (item) => filters.region === 'all' || item.region === filters.region,
  ).map((item, idx) => {
    const envFactor =
      filters.environment === 'production'
        ? 1
        : filters.environment === 'staging'
          ? 0.45
          : 0.25;
    const spend =
      item.status === 'trial' ? 0 : Math.round(item.baseSpend * wsMult * envFactor);
    const sessionCount = Math.max(
      1,
      Math.round(
        item.baseSessions *
          (filters.days / 30) *
          envFactor *
          (0.85 + seededRatio(seedBase + idx) * 0.3),
      ),
    );
    return {
      id: item.id,
      name: item.name,
      email: item.email,
      company: item.company,
      role: item.role,
      plan: item.plan,
      status: item.status,
      region: item.region,
      monthlySpend: spend,
      sessions: sessionCount,
      lastActiveAt: now - item.lastActiveHoursAgo * 60 * 60 * 1000,
      joinedAt: now - item.joinedDaysAgo * dayMs,
    };
  });

  const invoices: BillingInvoice[] = users
    .filter((u) => u.monthlySpend > 0)
    .slice(0, 10)
    .map((user, idx) => {
      const cycle = idx % 3 === 0 ? 'Annual' : 'Monthly';
      const amount = cycle === 'Annual' ? user.monthlySpend * 10 : user.monthlySpend;
      const status =
        idx === 4 ? 'pending' : idx === 7 ? 'failed' : idx === 9 ? 'refunded' : 'paid';
      return {
        id: `INV-${202600 + idx + 1}`,
        customerName: user.company,
        customerEmail: user.email,
        plan: user.plan,
        cycle,
        amount,
        status,
        issuedAt: now - (idx * 2 + 1) * dayMs,
      };
    });

  const teamMembers: TeamMember[] = TEAM_MEMBERS.map((member) => ({
    ...member,
    email: member.email.replace('acme.dev', workspace.domain),
    lastSeenAt: now - member.lastSeenAt,
  }));

  const mrrChangePct = Number(
    (
      6.4 +
      seededRatio(seedBase + 11) * 11.2 -
      (filters.environment === 'sandbox' ? 4 : 0)
    ).toFixed(1),
  );
  const activeUsersChangePct = Number(
    (4.1 + seededRatio(seedBase + 13) * 9.8).toFixed(1),
  );
  const conversionChangePct = Number(
    (-0.8 + seededRatio(seedBase + 17) * 4.2).toFixed(1),
  );

  return {
    generatedAt: now,
    from: now - filters.days * dayMs,
    days: filters.days,
    workspace,
    environment: filters.environment,
    region: filters.region,
    dataSource: 'demo',
    overview: {
      mrr,
      mrrChangePct,
      arr: mrr * 12,
      netNewMrr: Math.round(totalExpansion * 0.65),
      activeUsers,
      activeUsersChangePct,
      sessions,
      dauMauRatio: Number((0.41 + seededRatio(seedBase + 23) * 0.14).toFixed(2)),
      conversionRate,
      conversionChangePct,
      trialStarts: totalSignups,
      paidConversions: totalActivations,
      uptimePct: filters.environment === 'production' ? 99.98 : 99.91,
      p95LatencyMs: Math.round(118 + seededRatio(seedBase + 37) * 42),
      incidents: filters.environment === 'production' ? 0 : 1,
      bounceRate: Number((0.28 + seededRatio(seedBase + 41) * 0.09).toFixed(3)),
      avgSessionMinutes: Number((6.4 + seededRatio(seedBase + 47) * 3.1).toFixed(1)),
    },
    timeSeries,
    retention: buildRetention(filters.days, totalSignups, seedBase),
    channels: buildChannels(totalRevenue, totalSignups, seedBase),
    users,
    planRevenue: buildPlanRevenue(mrr, activeUsers, seedBase),
    invoices,
    teamMembers,
  };
}
