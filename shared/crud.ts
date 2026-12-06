import { z } from 'zod';
import { pageQuerySchema } from './api';

export const crudResourceNameSchema = z
  .string()
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/)
  .max(48)
  .refine((name) => name === name.trim());
export const crudIdSchema = z.object({ id: z.uuid() });
export const crudQuerySchema = pageQuerySchema.pick({
  page: true,
  pageSize: true,
  keyword: true,
});

export function crudRecordSchema<T extends z.ZodObject>(data: T) {
  return z.object({
    id: z.uuid(),
    data,
    createdAt: z.number().int(),
    updatedAt: z.number().int(),
  });
}

export interface CrudRecord {
  id: string;
  data: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}
