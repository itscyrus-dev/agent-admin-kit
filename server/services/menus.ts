import type { CreateMenuInput, TreeListQuery, UpdateMenuInput } from '@shared/rbac';
import { repository } from '@server/store/repository';
import { ServiceError } from './error';

function requireMenu(id: string): void {
  if (!repository.getMenuById(id))
    throw new ServiceError('NOT_FOUND', 'Menu not found');
}

function validateParent(parentId?: string | null): void {
  if (parentId && !repository.getMenuById(parentId)) {
    throw new ServiceError('BAD_REQUEST', 'Parent menu does not exist');
  }
}

export const menusService = {
  list(query: TreeListQuery, consistency?: string) {
    return repository.readBusinessSnapshot(consistency, () =>
      repository.listMenus(query),
    );
  },

  create(input: CreateMenuInput) {
    validateParent(input.parentId);
    return repository.createMenu(input);
  },

  update(id: string, input: UpdateMenuInput) {
    requireMenu(id);
    validateParent(input.parentId);
    if (input.parentId && repository.isMenuDescendant(id, input.parentId)) {
      throw new ServiceError(
        'BAD_REQUEST',
        'Cannot assign a menu under itself or one of its descendants',
      );
    }

    const menu = repository.updateMenu(id, input);
    if (!menu) throw new ServiceError('NOT_FOUND', 'Menu not found');
    return menu;
  },

  remove(id: string): void {
    requireMenu(id);
    if (repository.hasMenuChildren(id)) {
      throw new ServiceError(
        'BAD_REQUEST',
        'Cannot delete a menu that still has child items',
      );
    }
    repository.deleteMenu(id);
  },
};
