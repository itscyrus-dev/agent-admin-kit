import type {
  CreateDepartmentInput,
  TreeListQuery,
  UpdateDepartmentInput,
} from '@shared/rbac';
import { repository } from '@server/store/repository';
import { ServiceError } from './error';

function requireDepartment(id: string): void {
  if (!repository.getDepartmentById(id)) {
    throw new ServiceError('NOT_FOUND', 'Department not found');
  }
}

function validateParent(parentId?: string | null): void {
  if (parentId && !repository.getDepartmentById(parentId)) {
    throw new ServiceError('BAD_REQUEST', 'Parent department does not exist');
  }
}

export const departmentsService = {
  list(query: TreeListQuery, consistency?: string) {
    return repository.readBusinessSnapshot(consistency, () =>
      repository.listDepartments(query),
    );
  },

  create(input: CreateDepartmentInput) {
    if (repository.hasDepartmentCode(input.code)) {
      throw new ServiceError(
        'CONFLICT',
        `Department code "${input.code}" already exists`,
      );
    }
    validateParent(input.parentId);
    return repository.createDepartment(input);
  },

  update(id: string, input: UpdateDepartmentInput) {
    requireDepartment(id);
    if (input.code && repository.hasDepartmentCode(input.code, id)) {
      throw new ServiceError(
        'CONFLICT',
        `Department code "${input.code}" already exists`,
      );
    }
    validateParent(input.parentId);
    if (input.parentId && repository.isDepartmentDescendant(id, input.parentId)) {
      throw new ServiceError(
        'BAD_REQUEST',
        'Cannot assign a department under itself or one of its descendants',
      );
    }

    const department = repository.updateDepartment(id, input);
    if (!department) throw new ServiceError('NOT_FOUND', 'Department not found');
    return department;
  },

  remove(id: string): void {
    requireDepartment(id);
    if (repository.hasDepartmentChildren(id)) {
      throw new ServiceError(
        'BAD_REQUEST',
        'Cannot delete a department that still has sub-departments',
      );
    }
    if (repository.hasDepartmentMembers(id)) {
      throw new ServiceError(
        'BAD_REQUEST',
        'Cannot delete a department that still has assigned members',
      );
    }
    repository.deleteDepartment(id);
  },
};
