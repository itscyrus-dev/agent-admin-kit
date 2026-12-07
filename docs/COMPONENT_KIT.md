# AI Agent Component Kit & Usage Cookbook

> **Purpose**: This guide is the practical component selection and composition playbook for AI coding agents building new modules in **Agent Admin Kit**. Always follow [`AGENTS.md`](../AGENTS.md) as the authoritative engineering spec, and pick components from this catalog before writing custom JSX.

---

## 1. Selection Hierarchy (Follow in Order)

1. **First choice — Admin Kit (`@/components/kit`)**: High-level enterprise admin building blocks (`SchemaForm`, `CrudSearchForm`, `DataTable`, `CrudModal`, `ActionGroup`, `DescriptionList`, `StatCard`, `EllipsisText`, `Combobox`, `TagInput`, `IconPicker`, `StepIndicator`, `Timeline`, `JsonViewer`, plus 6 theme-aware Recharts charts in `ChartsKit`). Every kit component enforces semantic tokens, theme palette alignment, neutral-gray hover, accessibility, and Casbin RBAC where applicable.
2. **Second choice — Base shadcn/ui Primitives (`@/components/ui/*`)**: Radix-backed UI primitives (`Button`, `Input`, `InputOTP`, `Select`, `Checkbox`, `RadioGroup`, `Switch`, `Slider`, `ToggleGroup`, `Popover`, `HoverCard`, `ContextMenu`, `Collapsible`, `ScrollArea`, `Accordion`, `Tabs`, `Dialog`, `Sheet`, `Card`, `Badge`, `Tooltip`, `Chart`, etc.).
3. **Forbidden**: Never hand-roll raw `<table>`/`<select>`/`<textarea>`, raw `window.alert`/`confirm`/`prompt`, raw `fetch(`, `lucide-react` icons, or raw Tailwind palette classes (`bg-blue-500`, `text-red-600`, etc.).

---

## 2. Scenario → Component Decision Matrix

| UI Scenario / Requirement                             | Use This Component                                                                                                   | Import                             | Key Props & Notes                                                                                              | Do NOT Do                                                                                    |
| :---------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- | :--------------------------------- | :------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------- |
| Standard CRUD page filter/search bar                  | `CrudSearchForm` + `CrudSearchSelect`                                                                                | `@/components/kit`                 | `fields`, `onSearch`, `onReset`; auto-shows expand/collapse only when >1 row                                   | Hand-rolled `div` grid with inconsistent heights                                             |
| Date & time range filter (with presets & HH:mm)       | `DateTimeRangePicker`                                                                                                | `@/components/kit`                 | `value` (`{ from, to } \| null`), `onChange`; dual-month calendar + 7 presets + HH:mm inputs                   | Native `<input type="datetime-local">` pairs or third-party date libs                        |
| Paginated list table with sorting & column settings   | `DataTable` + `createDataTableColumnHelper`                                                                          | `@/components/kit`                 | `fillHeight` on `FIXED_VIEWPORT_VIEWS`, `pagination`, `toolbarActions`                                         | Raw HTML `<table>` or custom pagination math                                                 |
| Hierarchical tree table (Menus, Depts)                | `Table` + `TableHeader` + `TableBody`                                                                                | `@/components/ui/table`            | Sticky header uses `shadow-[0_1px_0_var(--border)] [&_tr]:border-b-0`                                          | Raw HTML `<table>`                                                                           |
| Table row actions (>2 actions, RBAC + delete confirm) | `ActionGroup`                                                                                                        | `@/components/kit`                 | `items`, `maxVisible={2\|3}`, `density="icon"\|"label"`, built-in `permission` & `confirm`                     | 5+ unguarded inline icon buttons cluttering cells                                            |
| Create / Edit entity form (standard CRUD)             | `CrudModal` + `SchemaForm`                                                                                           | `@/components/kit`                 | **MUST** use default right-side drawer (`presentation="drawer"`); only pass `"dialog"` if explicitly requested | Building create/edit forms with centered `Dialog`/`DialogContent` or manual form boilerplate |
| Dynamic key-value pairs (headers, env vars, metadata) | `KeyValueEditor`                                                                                                     | `@/components/kit`                 | `value`, `onChange`, `maxItems`, built-in duplicate-key `aria-invalid`                                         | Manual array `map` + raw inputs                                                              |
| Searchable dropdown / command-backed selector         | `Combobox`                                                                                                           | `@/components/kit`                 | `options`, `value`, `onChange`, `clearable`, keyboard filter & empty state                                     | Unsearchable `Select` with 30+ items                                                         |
| Multi-tag / keyword / domain chip input               | `TagInput`                                                                                                           | `@/components/kit`                 | `value`, `onChange`, `maxTags`, Enter/comma commit, Backspace remove, deduping                                 | Comma-separated plain `<Input>`                                                              |
| Verification / MFA / 6-digit one-time code            | `InputOTP` + `InputOTPGroup` + `InputOTPSlot`                                                                        | `@/components/ui/input-otp`        | `maxLength`, paste support, arrow navigation, single-focus styling                                             | 6 disconnected `<input>` elements                                                            |
| Slide-to-verify interaction gate (login/actions)      | `SliderVerify`                                                                                                       | `@/components/kit`                 | `verified`, `onVerifiedChange`, `invalid`, Pointer Events + keyboard accessible, semantic tokens               | Custom unaccessible drag divs or inline mouse hacks                                          |
| Numeric range / threshold / rate-limit slider         | `Slider`                                                                                                             | `@/components/ui/slider`           | `value`, `onValueChange`, `min`, `max`, `step`, theme `--primary` track                                        | Raw `<input type="range">`                                                                   |
| Menu / navigation icon picker & dynamic icon renderer | `IconPicker` + `DynamicIcon`                                                                                         | `@/components/kit`                 | Curated Tabler icon registry (`@/lib/iconRegistry`), search filter, `clearable`                                | Free-text icon name guesses without preview                                                  |
| Trend, comparison, distribution, radar & KPI charts   | `AreaTrendChart`, `BarComparisonChart`, `LineTrendChart`, `DonutPieChart`, `RadarMetricChart`, `RadialProgressChart` | `@/components/kit`                 | Built on `@/components/ui/chart` + Recharts 3; auto-synced with `var(--chart-1..5)` & active theme             | Hardcoding `#hex` chart colors or raw SVG plots                                              |
| Multi-step wizard / workflow progress                 | `StepIndicator`                                                                                                      | `@/components/kit`                 | `steps`, `currentStep`, `orientation="horizontal"\|"vertical"`, clickable navigation                           | Custom numbered circle flex rows                                                             |
| Audit trail / release history / activity stream       | `Timeline`                                                                                                           | `@/components/kit`                 | `items`, `tone="default"\|"success"\|"warning"\|"danger"\|"accent"`, optional timestamp & badge                | Unstyled `<ul>` lists                                                                        |
| Structured JSON / webhook payload inspector           | `JsonViewer`                                                                                                         | `@/components/kit`                 | `data`, collapsible tree nodes, `defaultExpandDepth`, built-in copy JSON button                                | Raw `<pre>{JSON.stringify(...)}</pre>`                                                       |
| Destructive or high-risk confirmation                 | `Popconfirm` (inline) / `ConfirmDialog` (modal)                                                                      | `@/components/kit`                 | `variant="destructive"`, `onConfirm`, `loading`                                                                | `window.confirm()`                                                                           |
| Read-only detail drawer / profile / audit info        | `DescriptionList`                                                                                                    | `@/components/kit`                 | `items`, `columns={1\|2\|3}`, `copyable`, `mono`, `span`                                                       | Ad-hoc CSS grids with mismatched label colors                                                |
| Long text, descriptions, or URLs in table cells       | `EllipsisText`                                                                                                       | `@/components/kit`                 | `lineClamp={1\|2\|3\|4}`, auto `Tooltip`, optional `copyable`                                                  | Unbounded strings stretching table width                                                     |
| Copyable IDs, API keys, trace IDs, tokens             | `CopyButton` / `CopyableText`                                                                                        | `@/components/kit`                 | `text`, `mono`, `notify` (toast), auto check feedback                                                          | Manual `navigator.clipboard` boilerplate                                                     |
| KPI metric cards & dashboard stat rows                | `StatCard` + `CountTo`                                                                                               | `@/components/kit`                 | `value`, `delta`, `trend="up"\|"down"\|"neutral"`, `icon`, `loading`                                           | Custom card divs with hardcoded colors                                                       |
| Page / section title header with actions              | `PageHeader`                                                                                                         | `@/components/kit`                 | `title`, `description`, `badge`, `actions`, `extra`                                                            | Inconsistent `h1`/`h2` + flex header bars                                                    |
| Entity status / semantic pills                        | `StatusBadge`                                                                                                        | `@/components/kit`                 | `status="active"\|"disabled"`, `tone="default"\|"success"\|"warning"\|"danger"\|"accent"`                      | Custom colored `<span>` pills                                                                |
| Multipart file upload with preview & RBAC delete      | `FileUploader`                                                                                                       | `@/components/kit`                 | Wired to `/api/v1/uploads`, `deletePermission`, MIME & size limits                                             | Raw `<input type="file">` without validation                                                 |
| Hierarchical RBAC permission selection                | `PermissionTree`                                                                                                     | `@/components/kit`                 | Tri-state parent checkboxes, `fillHeight` inside drawers                                                       | Flat checkbox lists                                                                          |
| 2–5 mutually exclusive mode/view options              | `ToggleGroup` + `ToggleGroupItem`                                                                                    | `@/components/ui/toggle-group`     | `type="single"\|"multiple"`, automatic `--selected-bg` styling                                                 | Looping `Button` with manual active classes                                                  |
| Contextual inline panel / lightweight filter          | `Popover` + `PopoverContent`                                                                                         | `@/components/ui/popover`          | Click-triggered floating card                                                                                  | Heavy modal `Dialog` for tiny info panels                                                    |
| Collapsible FAQ / progressive disclosure              | `Accordion` / `Collapsible`                                                                                          | `@/components/ui/accordion`        | `Accordion` for multi-item groups; `Collapsible` for single expandable block                                   | Custom `useState` toggle divs                                                                |
| Rich hover preview card (user/service summary)        | `HoverCard` + `HoverCardContent`                                                                                     | `@/components/ui/hover-card`       | Pointer-hover card for rich read-only previews; keep `Tooltip` for short text                                  | Packing complex layouts inside `Tooltip`                                                     |
| Right-click row or canvas menu                        | `ContextMenu` + `ContextMenuContent`                                                                                 | `@/components/ui/context-menu`     | Native right-click menu with shortcuts & destructive item styling                                              | Custom `onContextMenu` absolute `<div>`                                                      |
| Styled scrollable viewport (logs, trees, drawers)     | `ScrollArea` + `ScrollBar`                                                                                           | `@/components/ui/scroll-area`      | Radix custom scrollbar matching semantic border tokens                                                         | Unstyled nested overflow containers                                                          |
| User notifications & async feedback                   | `useToast()`                                                                                                         | `@/components/common/toastContext` | `showToast`, `updateToast`, native top-layer `popover="manual"`                                                | `window.alert()` or inline page error banners on login                                       |

---

## 3. Copy-Paste Agent Recipes

### Recipe A: Create / Edit Drawer with `CrudModal` + `SchemaForm`

Use this pattern for **every** standard entity create/edit flow so form layout, required asterisks, validation states, and focus borders stay identical across all modules.

```tsx
import { useMemo, useState, type FormEvent } from 'react';
import { CrudModal, SchemaForm, type SchemaFormField } from '@/components/kit';

interface WebhookForm extends Record<string, unknown> {
  name: string;
  endpoint: string;
  method: string;
  enabled: boolean;
  remark: string;
}

export function WebhookFormDrawer({
  open,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (payload: WebhookForm) => Promise<void>;
}) {
  const [values, setValues] = useState<WebhookForm>({
    name: '',
    endpoint: '',
    method: 'POST',
    enabled: true,
    remark: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof WebhookForm, string>>>({});
  const [submitting, setSubmitting] = useState(false);

  const fields = useMemo<readonly SchemaFormField<WebhookForm>[]>(
    () => [
      { name: 'name', label: 'Name', type: 'text', required: true },
      {
        name: 'method',
        label: 'Method',
        type: 'select',
        options: [
          { value: 'POST', label: 'POST' },
          { value: 'PUT', label: 'PUT' },
        ],
      },
      {
        name: 'endpoint',
        label: 'Endpoint URL',
        type: 'url',
        required: true,
        colSpan: 2,
      },
      { name: 'enabled', label: 'Enabled', type: 'switch', colSpan: 2 },
      { name: 'remark', label: 'Remark', type: 'textarea', colSpan: 2, rows: 3 },
    ],
    [],
  );

  const handleSubmit = async (_event: FormEvent<HTMLFormElement>) => {
    if (!values.name.trim()) {
      setErrors({ name: 'Name is required' });
      return;
    }
    setSubmitting(true);
    try {
      await onSave(values);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CrudModal
      open={open}
      onOpenChange={onOpenChange}
      title="Create Webhook"
      submitting={submitting}
      onSubmit={handleSubmit}
    >
      <SchemaForm
        columns={2}
        fields={fields}
        values={values}
        errors={errors}
        onChange={(name, next) => {
          setValues((prev) => ({ ...prev, [name]: next }));
          setErrors((prev) => ({ ...prev, [name]: undefined }));
        }}
      />
    </CrudModal>
  );
}
```

### Recipe B: Table Row Actions with RBAC & Overflow (`ActionGroup`)

```tsx
import { IconEye, IconPencil, IconTrash } from '@tabler/icons-react';
import { ActionGroup } from '@/components/kit';

<ActionGroup
  maxVisible={2}
  items={[
    { key: 'view', label: 'Details', icon: IconEye, onClick: () => openDetail(row) },
    {
      key: 'edit',
      label: 'Edit',
      icon: IconPencil,
      permission: 'system:user:update',
      onClick: () => openEdit(row),
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: IconTrash,
      permission: 'system:user:delete',
      danger: true,
      confirm: {
        title: 'Delete record?',
        description: 'This action cannot be undone.',
      },
      onClick: () => removeRow(row.id),
    },
  ]}
/>;
```

### Recipe C: Detail Drawer with `DescriptionList` + `EllipsisText`

```tsx
import { DescriptionList, EllipsisText, StatusBadge } from '@/components/kit';

<DescriptionList
  title="Resource Metadata"
  columns={2}
  items={[
    { key: 'id', label: 'ID', value: record.id, mono: true, copyable: true },
    { key: 'status', label: 'Status', value: <StatusBadge status={record.status} /> },
    {
      key: 'url',
      label: 'Callback URL',
      value: <EllipsisText text={record.url} lineClamp={1} copyable />,
      span: 2,
    },
  ]}
/>;
```

### Recipe D: Module Summary Header (`PageHeader` + `StatCard`)

```tsx
import { IconUsers } from '@tabler/icons-react';
import { PageHeader, StatCard, StatusBadge } from '@/components/kit';
import { Button } from '@/components/ui/button';

<div className="flex flex-col gap-4">
  <PageHeader
    title="Webhooks"
    description="Manage outbound event subscriptions and delivery retries."
    badge={<StatusBadge tone="success" label="Active" />}
    actions={<Button size="sm">New Webhook</Button>}
  />

  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
    <StatCard
      title="Active Endpoints"
      value={18}
      delta="+12%"
      trend="up"
      icon={IconUsers}
      description="99.94% delivery rate"
    />
  </div>
</div>;
```

### Recipe E: Theme-Synced Charts (`ChartsKit`)

All 6 charts automatically inherit `var(--chart-1..5)` from the active theme palette and dark/light mode—never pass hex colors.

```tsx
import { AreaTrendChart, DonutPieChart } from '@/components/kit';

<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
  <AreaTrendChart
    data={[
      { month: 'Jan', api: 1240, jobs: 480 },
      { month: 'Feb', api: 1680, jobs: 610 },
      { month: 'Mar', api: 1920, jobs: 740 },
    ]}
    xKey="month"
    series={[
      { key: 'api', label: 'API Requests' },
      { key: 'jobs', label: 'Async Jobs' },
    ]}
  />

  <DonutPieChart
    data={[
      { name: 'Active', value: 64 },
      { name: 'Trial', value: 24 },
      { name: 'Suspended', value: 12 },
    ]}
    centerValue="100%"
    centerLabel="Tenants"
  />
</div>;
```

### Recipe F: Date & Time Range Filter in `CrudSearchForm` (`DateTimeRangePicker`)

Always use `DateTimeRangePicker` from `@/components/kit` for creation-time, order-time, or audit-time range filters instead of native `<input type="date">` / `<input type="datetime-local">` pairs. Full-day ranges (`00:00 ~ 23:59`) automatically display compactly as `YYYY-MM-DD ~ YYYY-MM-DD`, while custom times auto-fit their full `YYYY-MM-DD HH:mm ~ YYYY-MM-DD HH:mm` string without truncation.

```tsx
import { useState } from 'react';
import {
  CrudSearchForm,
  DateTimeRangePicker,
  type DateTimeRangeValue,
} from '@/components/kit';

const [createdRange, setCreatedRange] = useState<DateTimeRangeValue | null>(null);

<CrudSearchForm
  fields={[
    {
      key: 'createdAt',
      label: t('sysUsers.field.createdAt'),
      htmlFor: 'filter-created-at',
      content: (
        <DateTimeRangePicker
          id="filter-created-at"
          ariaLabel={t('sysUsers.field.createdAt')}
          value={createdRange}
          onChange={(next) => {
            setCreatedRange(next);
            setPage(1);
          }}
        />
      ),
    },
  ]}
  onReset={() => {
    setCreatedRange(null);
    setPage(1);
  }}
  canReset={createdRange !== null}
/>;
```

---

## 4. Complete Primitive Inventory (`web/src/components/ui/`)

| Category                 | Primitives                                                                                                                                                                         |
| :----------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Form & Input**         | `Input`, `InputGroup`, `InputOTP`, `Textarea`, `Select` (always wrap `SelectItem` in `SelectGroup`), `Checkbox`, `RadioGroup`, `Switch`, `Slider`, `ToggleGroup`, `Field`, `Label` |
| **Actions & Navigation** | `Button`, `DropdownMenu` (wrap items in `DropdownMenuGroup`), `ContextMenu`, `Tabs`, `Breadcrumb`, `Command`, `Sidebar`                                                            |
| **Overlays**             | `Dialog`, `Sheet`, `Popover`, `HoverCard`, `Tooltip`                                                                                                                               |
| **Data & Layout**        | `Card`, `Table`, `Badge`, `Avatar`, `Accordion`, `Collapsible`, `ScrollArea`, `Separator`, `Kbd`, `Chart`                                                                          |
| **Feedback & States**    | `Alert`, `Empty`, `Progress`, `Skeleton`, `Spinner`                                                                                                                                |

---

## 5. Live Reference Implementation

<!-- <demos-only:replace with="All reusable components remain available under `web/src/components/kit/` and `web/src/components/ui/` (interactive demo pages were removed via `pnpm clean:demos`)."> -->

Explore and test every kit component interactively inside the running app under **Components & Demos** in the left sidebar (organized with collapsible 2nd-level sub-categories):

- **Components Kit Hub** (`components`) — `web/src/pages/demos/ComponentsKitPage.tsx`
- **Forms & Inputs**
  - **Schema Forms** (`kit-forms`) — `web/src/pages/demos/KitFormsPage.tsx`
  - **Advanced Inputs** (`kit-inputs`) — `web/src/pages/demos/KitInputsPage.tsx` (`Combobox`, `TagInput`, `InputOTP`, `Slider`, `KeyValueEditor`, `IconPicker`, `Checkbox`, `RadioGroup`, `ToggleGroup`)
- **Data & Charts**
  - **Charts** (`kit-charts`) — `web/src/pages/demos/KitChartsPage.tsx` (`AreaTrendChart`, `BarComparisonChart`, `LineTrendChart`, `DonutPieChart`, `RadarMetricChart`, `RadialProgressChart`)
  - **Table & Filters** (`kit-table`) — `web/src/pages/demos/KitTablePage.tsx` (`CrudSearchForm`, `DataTable`, `ActionGroup`)
  - **Data Display** (`kit-display`) — `web/src/pages/demos/KitDisplayPage.tsx` (`PageHeader`, `StatCard`, `CountTo`, `DescriptionList`, `StepIndicator`, `Timeline`, `JsonViewer`, `EllipsisText`, `CopyButton`, `StatusBadge`, `Accordion`, `Collapsible`, `ScrollArea`)
- **Overlays & Upload**
  - **Overlays & Menus** (`kit-overlays`) — `web/src/pages/demos/KitOverlaysPage.tsx` (`CrudModal`, `ConfirmDialog`, `Popconfirm`, `Popover`, `HoverCard`, `ContextMenu`, `useToast`)
  - **File Upload** (`kit-upload`) — `web/src/pages/demos/KitUploadPage.tsx` (`FileUploader`, `PermissionTree`)
- **Access Demo** (`access-demo`) — `web/src/pages/demos/AccessDemoPage.tsx`

<!-- </demos-only:replace> -->
