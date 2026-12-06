import { createCrudStore } from '@server/store/crud';
import { repository } from '@server/store/repository';

export function createCrudService(resource: string) {
  const store = createCrudStore(resource);
  return {
    ...store,
    list(query: Parameters<typeof store.list>[0], consistency?: string) {
      return repository.readBusiness(consistency, () => store.list(query));
    },
  };
}
