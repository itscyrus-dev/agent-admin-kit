import { randomUUID } from 'node:crypto';
import type {
  CreateDepartmentInput,
  DepartmentNode,
  EntityStatus,
  UpdateDepartmentInput,
} from '@shared/rbac';
import type { StoreAccess, StoredDepartment } from './types';

export function createDepartmentsStore(store: StoreAccess) {
  function toDepartmentNode(dept: StoredDepartment): DepartmentNode {
    const memberCount = store.data.users.filter(
      (u) => u.departmentId === dept.id,
    ).length;
    return {
      ...dept,
      memberCount,
    };
  }

  function buildDepartmentTree(items: DepartmentNode[]): DepartmentNode[] {
    const nodeMap = new Map<string, DepartmentNode>();
    for (const item of items) {
      nodeMap.set(item.id, { ...item, children: [] });
    }
    const roots: DepartmentNode[] = [];
    for (const item of items) {
      const node = nodeMap.get(item.id);
      if (!node) continue;
      if (item.parentId && nodeMap.has(item.parentId)) {
        nodeMap.get(item.parentId)!.children!.push(node);
      } else {
        roots.push(node);
      }
    }
    const sortNodes = (nodes: DepartmentNode[]): DepartmentNode[] => {
      nodes.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
      for (const node of nodes) {
        if (node.children && node.children.length > 0) {
          sortNodes(node.children);
        } else {
          delete node.children;
        }
      }
      return nodes;
    };
    return sortNodes(roots);
  }

  return {
    listDepartments(filter?: {
      keyword?: string;
      status?: EntityStatus;
      tree?: boolean;
    }): DepartmentNode[] {
      const keyword = filter?.keyword?.trim().toLowerCase();
      let items = store.data.departments.map((d) => toDepartmentNode(d));

      if (filter?.status) {
        items = items.filter((d) => d.status === filter.status);
      }

      if (keyword) {
        const matchedIds = new Set(
          items
            .filter(
              (d) =>
                d.name.toLowerCase().includes(keyword) ||
                d.code.toLowerCase().includes(keyword) ||
                d.leader.toLowerCase().includes(keyword),
            )
            .map((d) => d.id),
        );
        if (filter?.tree) {
          const byId = new Map(items.map((d) => [d.id, d]));
          for (const id of [...matchedIds]) {
            let current = byId.get(id);
            while (current?.parentId) {
              matchedIds.add(current.parentId);
              current = byId.get(current.parentId);
            }
          }
        }
        items = items.filter((d) => matchedIds.has(d.id));
      }

      if (filter?.tree) {
        return buildDepartmentTree(items);
      }

      return items.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
    },

    getDepartmentById(id: string): DepartmentNode | undefined {
      const dept = store.data.departments.find((d) => d.id === id);
      return dept ? toDepartmentNode(dept) : undefined;
    },

    hasDepartmentCode(code: string, excludeId?: string): boolean {
      const normalized = code.trim().toLowerCase();
      return store.data.departments.some(
        (d) => d.id !== excludeId && d.code.toLowerCase() === normalized,
      );
    },

    hasDepartmentChildren(id: string): boolean {
      return store.data.departments.some((d) => d.parentId === id);
    },

    hasDepartmentMembers(id: string): boolean {
      return store.data.users.some((u) => u.departmentId === id);
    },

    isDepartmentDescendant(ancestorId: string, candidateId: string): boolean {
      if (ancestorId === candidateId) return true;
      const byId = new Map(store.data.departments.map((d) => [d.id, d]));
      let current = byId.get(candidateId);
      while (current?.parentId) {
        if (current.parentId === ancestorId) return true;
        current = byId.get(current.parentId);
      }
      return false;
    },

    createDepartment(input: CreateDepartmentInput): DepartmentNode {
      const record: StoredDepartment = {
        id: `dept-${randomUUID()}`,
        parentId: input.parentId,
        name: input.name.trim(),
        code: input.code.trim().toUpperCase(),
        leader: input.leader.trim(),
        email: input.email.trim(),
        order: input.order,
        status: input.status,
        createdAt: Date.now(),
      };
      store.data.departments.push(record);
      store.markChanged();
      return toDepartmentNode(record);
    },

    updateDepartment(
      id: string,
      input: UpdateDepartmentInput,
    ): DepartmentNode | undefined {
      const dept = store.data.departments.find((d) => d.id === id);
      if (!dept) return undefined;

      if (input.parentId !== undefined) dept.parentId = input.parentId;
      if (input.name !== undefined) dept.name = input.name.trim();
      if (input.code !== undefined) dept.code = input.code.trim().toUpperCase();
      if (input.leader !== undefined) dept.leader = input.leader.trim();
      if (input.email !== undefined) dept.email = input.email.trim();
      if (input.order !== undefined) dept.order = input.order;
      if (input.status !== undefined) dept.status = input.status;

      store.markChanged();
      return toDepartmentNode(dept);
    },

    deleteDepartment(id: string): boolean {
      const idx = store.data.departments.findIndex((d) => d.id === id);
      if (idx === -1) return false;
      store.data.departments.splice(idx, 1);
      store.markChanged();
      return true;
    },
  };
}
