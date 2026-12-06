import { IconCheck, IconChevronRight, IconMinus } from '@tabler/icons-react';
import { useId, useMemo, useState } from 'react';
import type { MenuNode, MenuType } from '@shared/rbac';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface PermissionTreeLabels {
  selectAll?: string;
  clear?: string;
  expandAll?: string;
  collapseAll?: string;
  selectedCount?: (selected: number, total: number) => string;
  empty?: string;
  typeDirectory?: string;
  typeMenu?: string;
  typeButton?: string;
  expandNode?: string;
  collapseNode?: string;
}

export interface PermissionTreeProps {
  nodes: readonly MenuNode[];
  value: readonly string[];
  onChange: (nextPermissions: string[]) => void;
  locale?: 'en' | 'zh-CN';
  disabled?: boolean;
  /** Stretch to fill parent flex container height instead of clamping at max-h-80. */
  fillHeight?: boolean;
  labels?: PermissionTreeLabels;
  className?: string;
}

type CheckState = 'checked' | 'unchecked' | 'indeterminate';

interface TreeIndex {
  subtreePermissions: Map<string, string[]>;
  allPermissions: string[];
  allBranchIds: string[];
}

function buildTreeIndex(nodes: readonly MenuNode[]): TreeIndex {
  const subtreePermissions = new Map<string, string[]>();
  const allPermissionsSet = new Set<string>();
  const allBranchIds: string[] = [];

  function walk(node: MenuNode): string[] {
    const collected = new Set<string>();
    if (node.permission) {
      collected.add(node.permission);
      allPermissionsSet.add(node.permission);
    }

    const children = node.children ?? [];
    if (children.length > 0) {
      allBranchIds.push(node.id);
      for (const child of children) {
        for (const perm of walk(child)) {
          collected.add(perm);
        }
      }
    }

    const list = [...collected];
    subtreePermissions.set(node.id, list);
    return list;
  }

  for (const root of nodes) {
    walk(root);
  }

  return {
    subtreePermissions,
    allPermissions: [...allPermissionsSet],
    allBranchIds,
  };
}

function getTypeLabel(
  type: MenuType,
  labels: PermissionTreeLabels | undefined,
): string {
  if (type === 'directory') return labels?.typeDirectory ?? 'Directory';
  if (type === 'menu') return labels?.typeMenu ?? 'Menu';
  return labels?.typeButton ?? 'Button';
}

const TYPE_BADGE_CLASSES: Record<MenuType, string> = {
  directory: 'bg-secondary text-secondary-foreground',
  menu: 'bg-muted text-foreground',
  button: 'bg-accent text-muted-foreground',
};

interface PermissionTreeRowProps {
  node: MenuNode;
  depth: number;
  locale: 'en' | 'zh-CN';
  disabled: boolean;
  idPrefix: string;
  labels: PermissionTreeLabels | undefined;
  selectedSet: ReadonlySet<string>;
  collapsedIds: ReadonlySet<string>;
  subtreePermissions: ReadonlyMap<string, string[]>;
  onToggleNode: (nodeId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
}

function PermissionTreeRow({
  node,
  depth,
  locale,
  disabled,
  idPrefix,
  labels,
  selectedSet,
  collapsedIds,
  subtreePermissions,
  onToggleNode,
  onToggleCollapse,
}: PermissionTreeRowProps) {
  const children = node.children ?? [];
  const hasChildren = children.length > 0;
  const isExpanded = hasChildren && !collapsedIds.has(node.id);

  const perms = subtreePermissions.get(node.id) ?? [];
  const selectedInSubtree = perms.reduce(
    (count, perm) => (selectedSet.has(perm) ? count + 1 : count),
    0,
  );

  let checkState: CheckState = 'unchecked';
  if (perms.length > 0) {
    if (selectedInSubtree === perms.length) {
      checkState = 'checked';
    } else if (selectedInSubtree > 0) {
      checkState = 'indeterminate';
    }
  }

  const labelId = `${idPrefix}-node-${node.id}`;
  const title = locale === 'zh-CN' ? node.titleZh || node.title : node.title;
  const isCheckboxDisabled = disabled || perms.length === 0;

  return (
    <div
      role="treeitem"
      aria-expanded={hasChildren ? isExpanded : undefined}
      aria-selected={checkState === 'checked'}
      className="flex flex-col"
    >
      <div
        className={cn(
          'flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60',
          depth > 0 && 'ml-1',
        )}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={
              isExpanded
                ? (labels?.collapseNode ?? `Collapse ${title}`)
                : (labels?.expandNode ?? `Expand ${title}`)
            }
            aria-expanded={isExpanded}
            onClick={() => onToggleCollapse(node.id)}
            className="flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <IconChevronRight
              aria-hidden="true"
              className={cn(
                'size-3.5 transition-transform duration-150',
                isExpanded && 'rotate-90',
              )}
            />
          </button>
        ) : (
          <span aria-hidden="true" className="size-5 shrink-0" />
        )}

        <button
          type="button"
          role="checkbox"
          aria-checked={
            checkState === 'indeterminate' ? 'mixed' : checkState === 'checked'
          }
          aria-labelledby={labelId}
          disabled={isCheckboxDisabled}
          data-state={checkState}
          onClick={() => {
            if (!isCheckboxDisabled) {
              onToggleNode(node.id);
            }
          }}
          className={cn(
            'flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors outline-none focus-visible:border-foreground focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-45',
            checkState === 'unchecked'
              ? 'border-input bg-background text-transparent hover:border-foreground/40'
              : 'border-primary bg-primary text-primary-foreground',
          )}
        >
          {checkState === 'checked' ? (
            <IconCheck aria-hidden="true" className="size-3 stroke-[2.5]" />
          ) : checkState === 'indeterminate' ? (
            <IconMinus aria-hidden="true" className="size-3 stroke-[2.5]" />
          ) : null}
        </button>

        <button
          type="button"
          id={labelId}
          disabled={isCheckboxDisabled}
          onClick={() => {
            if (!isCheckboxDisabled) {
              onToggleNode(node.id);
            }
          }}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-left text-xs outline-none disabled:cursor-default"
        >
          <span className="font-medium text-foreground">{title}</span>
          <Badge
            variant="secondary"
            className={cn(
              'h-4.5 border-0 px-1.5 text-[10px] font-medium',
              TYPE_BADGE_CLASSES[node.type],
            )}
          >
            {getTypeLabel(node.type, labels)}
          </Badge>
          {node.permission ? (
            <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
              {node.permission}
            </code>
          ) : null}
        </button>
      </div>

      {hasChildren && isExpanded ? (
        <div
          role="group"
          className="ml-4 flex flex-col gap-0.5 border-l border-border/70 pl-2.5"
        >
          {children.map((child) => (
            <PermissionTreeRow
              key={child.id}
              node={child}
              depth={depth + 1}
              locale={locale}
              disabled={disabled}
              idPrefix={idPrefix}
              labels={labels}
              selectedSet={selectedSet}
              collapsedIds={collapsedIds}
              subtreePermissions={subtreePermissions}
              onToggleNode={onToggleNode}
              onToggleCollapse={onToggleCollapse}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function PermissionTree({
  nodes,
  value,
  onChange,
  locale = 'en',
  disabled = false,
  fillHeight = false,
  labels,
  className,
}: PermissionTreeProps) {
  const idPrefix = useId();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const { subtreePermissions, allPermissions, allBranchIds } = useMemo(
    () => buildTreeIndex(nodes),
    [nodes],
  );

  const collapsedIds = useMemo(
    () => new Set(allBranchIds.filter((id) => !expandedIds.has(id))),
    [allBranchIds, expandedIds],
  );
  const isAllExpanded =
    allBranchIds.length > 0 && allBranchIds.every((id) => expandedIds.has(id));

  const selectedSet = useMemo(() => new Set(value), [value]);

  const matchedSelectedCount = useMemo(
    () =>
      allPermissions.reduce(
        (count, perm) => (selectedSet.has(perm) ? count + 1 : count),
        0,
      ),
    [allPermissions, selectedSet],
  );

  const handleToggleNode = (nodeId: string) => {
    const perms = subtreePermissions.get(nodeId);
    if (!perms || perms.length === 0) return;

    const allChecked = perms.every((perm) => selectedSet.has(perm));
    const next = new Set(value);

    if (allChecked) {
      for (const perm of perms) {
        next.delete(perm);
      }
    } else {
      for (const perm of perms) {
        next.add(perm);
      }
    }

    onChange([...next]);
  };

  const handleToggleCollapse = (nodeId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    onChange([...allPermissions]);
  };

  const handleClear = () => {
    onChange([]);
  };

  const handleToggleExpandAll = () => {
    setExpandedIds(isAllExpanded ? new Set() : new Set(allBranchIds));
  };

  const countLabel = labels?.selectedCount
    ? labels.selectedCount(matchedSelectedCount, allPermissions.length)
    : `${matchedSelectedCount} / ${allPermissions.length} permissions selected`;

  return (
    <div
      className={cn(
        'flex flex-col gap-2.5 rounded-xl border border-border/80 bg-card p-3',
        fillHeight && 'min-h-0 flex-1',
        className,
      )}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2.5">
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {countLabel}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          {allBranchIds.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-expanded={isAllExpanded}
              onClick={handleToggleExpandAll}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              {isAllExpanded
                ? (labels?.collapseAll ?? 'Collapse all')
                : (labels?.expandAll ?? 'Expand all')}
            </Button>
          ) : null}

          <Button
            type="button"
            variant="secondary"
            size="xs"
            disabled={disabled || allPermissions.length === 0}
            onClick={handleSelectAll}
            className="rounded-full border-0 bg-[var(--control-bg)] px-2.5 text-xs hover:bg-[var(--control-bg-hover)]"
          >
            {labels?.selectAll ?? 'Select all'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="xs"
            disabled={disabled || value.length === 0}
            onClick={handleClear}
            className="rounded-full border-0 bg-[var(--control-bg)] px-2.5 text-xs hover:bg-[var(--control-bg-hover)]"
          >
            {labels?.clear ?? 'Clear'}
          </Button>
        </div>
      </div>

      {nodes.length === 0 ? (
        <p className="m-0 py-6 text-center text-xs text-muted-foreground">
          {labels?.empty ?? 'No menu permissions available.'}
        </p>
      ) : (
        <div
          role="tree"
          aria-multiselectable="true"
          className={cn(
            'flex flex-col gap-0.5 overflow-y-auto pr-1',
            fillHeight ? 'min-h-0 flex-1' : 'max-h-80',
          )}
        >
          {nodes.map((node) => (
            <PermissionTreeRow
              key={node.id}
              node={node}
              depth={0}
              locale={locale}
              disabled={disabled}
              idPrefix={idPrefix}
              labels={labels}
              selectedSet={selectedSet}
              collapsedIds={collapsedIds}
              subtreePermissions={subtreePermissions}
              onToggleNode={handleToggleNode}
              onToggleCollapse={handleToggleCollapse}
            />
          ))}
        </div>
      )}
    </div>
  );
}
