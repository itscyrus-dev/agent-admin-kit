import { randomUUID } from 'node:crypto';
import type {
  CreateMenuInput,
  EntityStatus,
  MenuNode,
  UpdateMenuInput,
} from '@shared/rbac';
import type { StoreAccess, StoredMenu } from './types';

export function createMenusStore(store: StoreAccess) {
  function buildMenuTree(items: StoredMenu[]): MenuNode[] {
    const nodeMap = new Map<string, MenuNode>();
    for (const item of items) {
      nodeMap.set(item.id, { ...item, children: [] });
    }
    const roots: MenuNode[] = [];
    for (const item of items) {
      const node = nodeMap.get(item.id);
      if (!node) continue;
      if (item.parentId && nodeMap.has(item.parentId)) {
        nodeMap.get(item.parentId)!.children!.push(node);
      } else {
        roots.push(node);
      }
    }
    const sortNodes = (nodes: MenuNode[]): MenuNode[] => {
      nodes.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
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
    listMenus(filter?: {
      keyword?: string;
      status?: EntityStatus;
      tree?: boolean;
    }): MenuNode[] {
      const keyword = filter?.keyword?.trim().toLowerCase();
      let items = [...store.data.menus];

      if (filter?.status) {
        items = items.filter((m) => m.status === filter.status);
      }

      if (keyword) {
        const matchedIds = new Set(
          items
            .filter(
              (m) =>
                m.title.toLowerCase().includes(keyword) ||
                m.titleZh.toLowerCase().includes(keyword) ||
                m.path.toLowerCase().includes(keyword) ||
                (m.permission ?? '').toLowerCase().includes(keyword),
            )
            .map((m) => m.id),
        );
        if (filter?.tree) {
          const byId = new Map(items.map((m) => [m.id, m]));
          for (const id of [...matchedIds]) {
            let current = byId.get(id);
            while (current?.parentId) {
              matchedIds.add(current.parentId);
              current = byId.get(current.parentId);
            }
          }
        }
        items = items.filter((m) => matchedIds.has(m.id));
      }

      if (filter?.tree) {
        return buildMenuTree(items);
      }

      return items
        .map((m) => ({ ...m }))
        .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    },

    getMenuById(id: string): MenuNode | undefined {
      const found = store.data.menus.find((m) => m.id === id);
      return found ? { ...found } : undefined;
    },

    hasMenuChildren(id: string): boolean {
      return store.data.menus.some((m) => m.parentId === id);
    },

    isMenuDescendant(ancestorId: string, candidateId: string): boolean {
      if (ancestorId === candidateId) return true;
      const byId = new Map(store.data.menus.map((m) => [m.id, m]));
      let current = byId.get(candidateId);
      while (current?.parentId) {
        if (current.parentId === ancestorId) return true;
        current = byId.get(current.parentId);
      }
      return false;
    },

    createMenu(input: CreateMenuInput): MenuNode {
      const record: StoredMenu = {
        id: `menu-${randomUUID()}`,
        parentId: input.parentId,
        type: input.type,
        title: input.title.trim(),
        titleZh: input.titleZh.trim(),
        path: input.path.trim(),
        viewId: input.viewId,
        permission: input.permission,
        icon: input.icon,
        order: input.order,
        status: input.status,
        visible: input.visible,
      };
      store.data.menus.push(record);
      store.markChanged();
      return { ...record };
    },

    updateMenu(id: string, input: UpdateMenuInput): MenuNode | undefined {
      const menu = store.data.menus.find((m) => m.id === id);
      if (!menu) return undefined;

      if (input.parentId !== undefined) menu.parentId = input.parentId;
      if (input.type !== undefined) menu.type = input.type;
      if (input.title !== undefined) menu.title = input.title.trim();
      if (input.titleZh !== undefined) menu.titleZh = input.titleZh.trim();
      if (input.path !== undefined) menu.path = input.path.trim();
      if (input.viewId !== undefined) menu.viewId = input.viewId;
      if (input.permission !== undefined) menu.permission = input.permission;
      if (input.icon !== undefined) menu.icon = input.icon;
      if (input.order !== undefined) menu.order = input.order;
      if (input.status !== undefined) menu.status = input.status;
      if (input.visible !== undefined) menu.visible = input.visible;

      store.markChanged();
      return { ...menu };
    },

    deleteMenu(id: string): boolean {
      const idx = store.data.menus.findIndex((m) => m.id === id);
      if (idx === -1) return false;
      store.data.menus.splice(idx, 1);
      store.markChanged();
      return true;
    },
  };
}
