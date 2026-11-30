import type { FastifyInstance } from 'fastify';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import { buildOpenApi } from './openapi';

/**
 * Serves the generated OpenAPI 3.1 document at /docs/openapi.json and an
 * interactive Swagger UI at /docs ("Try it out" sends real RPC calls).
 */
export async function docsPlugin(app: FastifyInstance): Promise<void> {
  const document = buildOpenApi();

  await app.register(fastifySwagger, {
    mode: 'static',
    specification: { document: document as never },
  });
  await app.register(fastifySwaggerUi, {
    routePrefix: '/docs',
    uiConfig: { docExpansion: 'list', deepLinking: true, defaultModelsExpandDepth: 0 },
  });

  app.get('/docs/openapi.json', { schema: { hide: true } }, async () => document);
}
