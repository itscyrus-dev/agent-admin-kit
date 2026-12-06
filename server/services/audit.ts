import type { AuditQuery } from '@shared/audit';
import { repository } from '@server/store/repository';

export const auditService = {
  list: (query: AuditQuery) => repository.listAuditEntries(query),
};
