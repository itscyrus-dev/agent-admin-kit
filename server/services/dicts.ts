import type {
  CreateDictItemInput,
  CreateDictTypeInput,
  EntityListQuery,
  UpdateDictItemInput,
  UpdateDictTypeInput,
} from '@shared/rbac';
import { repository } from '@server/store/repository';
import { ServiceError } from './error';

function requireDictType(code: string) {
  const dictType = repository.getDictTypeByCode(code);
  if (!dictType) throw new ServiceError('NOT_FOUND', `Dictionary "${code}" not found`);
  return dictType;
}

function validateItemValue(code: string, value: string, excludeId?: string): void {
  if (repository.hasDictItemValue(code, value, excludeId)) {
    throw new ServiceError(
      'CONFLICT',
      `Item value "${value}" already exists in "${code}"`,
    );
  }
}

export const dictsService = {
  listTypes(query: EntityListQuery, consistency?: string) {
    return repository.readBusinessSnapshot(consistency, () =>
      repository.listDictTypes(query),
    );
  },

  createType(input: CreateDictTypeInput) {
    if (repository.hasDictTypeCode(input.code)) {
      throw new ServiceError(
        'CONFLICT',
        `Dictionary code "${input.code}" already exists`,
      );
    }
    return repository.createDictType(input);
  },

  updateType(id: string, input: UpdateDictTypeInput) {
    const dictType = repository.updateDictType(id, input);
    if (!dictType) throw new ServiceError('NOT_FOUND', 'Dictionary type not found');
    return dictType;
  },

  removeType(id: string): void {
    if (!repository.deleteDictType(id)) {
      throw new ServiceError('NOT_FOUND', 'Dictionary type not found');
    }
  },

  listItems(code: string) {
    const dictType = requireDictType(code);
    return repository.listDictItems(dictType.code);
  },

  createItem(code: string, input: CreateDictItemInput) {
    const dictType = requireDictType(code);
    validateItemValue(dictType.code, input.value);
    return repository.createDictItem(dictType.code, input);
  },

  updateItem(code: string, itemId: string, input: UpdateDictItemInput) {
    const dictType = requireDictType(code);
    if (!repository.getDictItemById(dictType.code, itemId)) {
      throw new ServiceError('NOT_FOUND', 'Dictionary item not found');
    }
    if (input.value) validateItemValue(dictType.code, input.value, itemId);

    const item = repository.updateDictItem(dictType.code, itemId, input);
    if (!item) throw new ServiceError('NOT_FOUND', 'Dictionary item not found');
    return item;
  },

  removeItem(code: string, itemId: string): void {
    const dictType = requireDictType(code);
    if (!repository.deleteDictItem(dictType.code, itemId)) {
      throw new ServiceError('NOT_FOUND', 'Dictionary item not found');
    }
  },
};
