import { randomUUID } from 'node:crypto';
import type {
  CreateDictItemInput,
  CreateDictTypeInput,
  DictItem,
  DictType,
  EntityStatus,
  UpdateDictItemInput,
  UpdateDictTypeInput,
} from '@shared/rbac';
import type { StoreAccess, StoredDictType } from './types';

export function createDictsStore(store: StoreAccess) {
  function toDictType(type: StoredDictType): DictType {
    const itemCount = store.data.dictItems.filter(
      (i) => i.typeCode === type.code,
    ).length;
    return {
      ...type,
      itemCount,
    };
  }

  return {
    listDictTypes(filter?: { keyword?: string; status?: EntityStatus }): DictType[] {
      const keyword = filter?.keyword?.trim().toLowerCase();
      let types = store.data.dictTypes.map((t) => toDictType(t));
      if (keyword) {
        types = types.filter(
          (t) =>
            t.code.toLowerCase().includes(keyword) ||
            t.name.toLowerCase().includes(keyword) ||
            t.nameZh.toLowerCase().includes(keyword),
        );
      }
      if (filter?.status) {
        types = types.filter((t) => t.status === filter.status);
      }
      return types;
    },

    getDictTypeById(id: string): DictType | undefined {
      const found = store.data.dictTypes.find((t) => t.id === id);
      return found ? toDictType(found) : undefined;
    },

    getDictTypeByCode(code: string): DictType | undefined {
      const found = store.data.dictTypes.find((t) => t.code === code);
      return found ? toDictType(found) : undefined;
    },

    hasDictTypeCode(code: string, excludeId?: string): boolean {
      const normalized = code.trim().toLowerCase();
      return store.data.dictTypes.some(
        (t) => t.id !== excludeId && t.code.toLowerCase() === normalized,
      );
    },

    createDictType(input: CreateDictTypeInput): DictType {
      const record: StoredDictType = {
        id: `dict-${randomUUID()}`,
        code: input.code.trim().toLowerCase(),
        name: input.name.trim(),
        nameZh: input.nameZh.trim(),
        status: input.status,
        remark: input.remark.trim(),
        createdAt: Date.now(),
      };
      store.data.dictTypes.push(record);
      store.markChanged();
      return toDictType(record);
    },

    updateDictType(id: string, input: UpdateDictTypeInput): DictType | undefined {
      const record = store.data.dictTypes.find((t) => t.id === id);
      if (!record) return undefined;

      if (input.name !== undefined) record.name = input.name.trim();
      if (input.nameZh !== undefined) record.nameZh = input.nameZh.trim();
      if (input.status !== undefined) record.status = input.status;
      if (input.remark !== undefined) record.remark = input.remark.trim();

      store.markChanged();
      return toDictType(record);
    },

    deleteDictType(id: string): boolean {
      const idx = store.data.dictTypes.findIndex((t) => t.id === id);
      if (idx === -1) return false;
      const [removed] = store.data.dictTypes.splice(idx, 1);
      if (removed) {
        store.data.dictItems = store.data.dictItems.filter(
          (item) => item.typeCode !== removed.code,
        );
      }
      store.markChanged();
      return true;
    },

    listDictItems(typeCode: string): DictItem[] {
      return store.data.dictItems
        .filter((item) => item.typeCode === typeCode)
        .map((item) => ({ ...item }))
        .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
    },

    getDictItemById(typeCode: string, itemId: string): DictItem | undefined {
      const found = store.data.dictItems.find(
        (item) => item.typeCode === typeCode && item.id === itemId,
      );
      return found ? { ...found } : undefined;
    },

    hasDictItemValue(typeCode: string, value: string, excludeId?: string): boolean {
      const normalized = value.trim().toLowerCase();
      return store.data.dictItems.some(
        (item) =>
          item.typeCode === typeCode &&
          item.id !== excludeId &&
          item.value.toLowerCase() === normalized,
      );
    },

    createDictItem(typeCode: string, input: CreateDictItemInput): DictItem {
      const record: DictItem = {
        id: `di-${randomUUID()}`,
        typeCode,
        label: input.label.trim(),
        labelZh: input.labelZh.trim(),
        value: input.value.trim(),
        color: input.color,
        order: input.order,
        status: input.status,
        remark: input.remark.trim(),
      };
      store.data.dictItems.push(record);
      store.markChanged();
      return { ...record };
    },

    updateDictItem(
      typeCode: string,
      itemId: string,
      input: UpdateDictItemInput,
    ): DictItem | undefined {
      const item = store.data.dictItems.find(
        (i) => i.typeCode === typeCode && i.id === itemId,
      );
      if (!item) return undefined;

      if (input.label !== undefined) item.label = input.label.trim();
      if (input.labelZh !== undefined) item.labelZh = input.labelZh.trim();
      if (input.value !== undefined) item.value = input.value.trim();
      if (input.color !== undefined) item.color = input.color;
      if (input.order !== undefined) item.order = input.order;
      if (input.status !== undefined) item.status = input.status;
      if (input.remark !== undefined) item.remark = input.remark.trim();

      store.markChanged();
      return { ...item };
    },

    deleteDictItem(typeCode: string, itemId: string): boolean {
      const idx = store.data.dictItems.findIndex(
        (i) => i.typeCode === typeCode && i.id === itemId,
      );
      if (idx === -1) return false;
      store.data.dictItems.splice(idx, 1);
      store.markChanged();
      return true;
    },
  };
}
