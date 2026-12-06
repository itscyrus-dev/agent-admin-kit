import { paths } from './openapi/paths';
import { department, menu, treeSchema } from './openapi/schemas';

export const openApiDocument = {
  openapi: '3.1.0',
  info: { title: 'Agent Admin Kit API', version: '0.3.2' },
  servers: [{ url: '/api/v1' }],
  security: [{ bearerAuth: [] }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      MenuNode: treeSchema(menu, 'MenuNode'),
      DepartmentNode: treeSchema(department, 'DepartmentNode'),
    },
  },
  paths,
};
