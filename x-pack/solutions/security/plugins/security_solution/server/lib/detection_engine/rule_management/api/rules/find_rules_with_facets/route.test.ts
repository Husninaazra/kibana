/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { loggingSystemMock } from '@kbn/core/server/mocks';

import { DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS } from '../../../../../../../common/constants';
import {
  decodeFindRulesWithFacetsCursor,
  encodeFindRulesWithFacetsCursor,
} from '../../../../../../../common/api/detection_engine/rule_management';
import { requestContextMock, requestMock, serverMock } from '../../../../routes/__mocks__';
import {
  getEmptyFindResult,
  getFindResultWithSingleHit,
} from '../../../../routes/__mocks__/request_responses';
import { findRulesWithFacetsRoute } from './route';
import type {
  MockClients,
  SecuritySolutionRequestHandlerContextMock,
} from '../../../../routes/__mocks__/request_context';

const baseFacetsBody = () => ({
  per_page: 20,
  page: 1,
  sort_field: 'name',
  sort_order: 'asc',
});

describe('Find rules with facets route', () => {
  let server: ReturnType<typeof serverMock.create>;
  let clients: MockClients;
  let context: SecuritySolutionRequestHandlerContextMock;
  let logger: ReturnType<typeof loggingSystemMock.createLogger>;

  beforeEach(async () => {
    server = serverMock.create();
    logger = loggingSystemMock.createLogger();
    ({ clients, context } = requestContextMock.createTools());

    clients.rulesClient.find.mockResolvedValue(getFindResultWithSingleHit());

    findRulesWithFacetsRoute(server.router, logger);
  });

  afterEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  describe('cursor-based pagination', () => {
    it('passes searchAfter from decoded cursor to rulesClient.find', async () => {
      const searchAfter = [1_234_567_890, 'rule-cursor-id'] as const;
      const cursor = encodeFindRulesWithFacetsCursor({
        searchAfter: [...searchAfter],
        sortField: 'name',
        sortOrder: 'asc',
      });

      const request = requestMock.create({
        method: 'post',
        path: DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS,
        body: {
          ...baseFacetsBody(),
          cursor,
        },
      });

      await server.inject(request, requestContextMock.convertContext(context));

      expect(clients.rulesClient.find).toHaveBeenCalledWith(
        expect.objectContaining({
          options: expect.objectContaining({
            searchAfter: [...searchAfter],
            page: undefined,
            perPage: 20,
            sortField: 'name',
            sortOrder: 'asc',
          }),
        })
      );
    });

    it('omits searchAfter when no cursor is provided', async () => {
      const request = requestMock.create({
        method: 'post',
        path: DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS,
        body: baseFacetsBody(),
      });

      await server.inject(request, requestContextMock.convertContext(context));

      const findParams = clients.rulesClient.find.mock.calls[0]?.[0];
      if (!findParams) {
        throw new Error('expected rulesClient.find to have been called');
      }
      const options = findParams.options as Record<string, unknown>;
      expect(options.searchAfter).toBeUndefined();
    });

    it('passes request page to rulesClient.find when cursor is absent', async () => {
      const request = requestMock.create({
        method: 'post',
        path: DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS,
        body: { ...baseFacetsBody(), page: 3 },
      });

      await server.inject(request, requestContextMock.convertContext(context));

      expect(clients.rulesClient.find).toHaveBeenCalledWith(
        expect.objectContaining({
          options: expect.objectContaining({ page: 3 }),
        })
      );
    });

    it('omits page for rulesClient.find when cursor is present (search_after pagination)', async () => {
      const cursor = encodeFindRulesWithFacetsCursor({
        searchAfter: ['x'],
        sortField: 'name',
        sortOrder: 'asc',
      });

      const request = requestMock.create({
        method: 'post',
        path: DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS,
        body: {
          ...baseFacetsBody(),
          page: 7,
          cursor,
        },
      });

      await server.inject(request, requestContextMock.convertContext(context));

      expect(clients.rulesClient.find).toHaveBeenCalledWith(
        expect.objectContaining({
          options: expect.objectContaining({ page: undefined }),
        })
      );
    });

    it('returns 400 when cursor is not decodable (invalid payload)', async () => {
      const request = requestMock.create({
        method: 'post',
        path: DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS,
        body: {
          ...baseFacetsBody(),
          cursor: Buffer.from('not-json').toString('base64'),
        },
      });

      const response = await server.inject(request, requestContextMock.convertContext(context));

      expect(response.status).toEqual(400);
      expect(response.body.message).toContain('cursor payload is not valid JSON');
    });

    it('returns 400 when cursor is present but sort_field and sort_order are missing', async () => {
      const cursor = encodeFindRulesWithFacetsCursor({
        searchAfter: ['a'],
        sortField: 'name',
        sortOrder: 'asc',
      });

      const request = requestMock.create({
        method: 'post',
        path: DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS,
        body: {
          per_page: 20,
          page: 1,
          cursor,
        },
      });

      const response = await server.inject(request, requestContextMock.convertContext(context));

      expect(response.status).toEqual(400);
      expect(response.body.message).toEqual(
        expect.arrayContaining(['when cursor is provided, sort_field and sort_order must be set'])
      );
    });

    it('returns 400 when cursor sort does not match request', async () => {
      const cursor = encodeFindRulesWithFacetsCursor({
        searchAfter: ['x'],
        sortField: 'name',
        sortOrder: 'desc',
      });

      const request = requestMock.create({
        method: 'post',
        path: DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS,
        body: {
          ...baseFacetsBody(),
          cursor,
        },
      });

      const response = await server.inject(request, requestContextMock.convertContext(context));

      expect(response.status).toEqual(400);
      expect(response.body.message).toContain('sort does not match');
    });

    it('returns 400 when only sort_field is set without sort_order', async () => {
      const request = requestMock.create({
        method: 'post',
        path: DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS,
        body: {
          per_page: 20,
          page: 1,
          sort_field: 'name',
        },
      });

      const response = await server.inject(request, requestContextMock.convertContext(context));

      expect(response.status).toEqual(400);
      expect(response.body.message).toEqual(
        expect.arrayContaining([
          'when "sort_order" and "sort_field" must exist together or not at all',
        ])
      );
    });

    it('does not set next_cursor when results are empty', async () => {
      clients.rulesClient.find.mockResolvedValue(getEmptyFindResult());

      const request = requestMock.create({
        method: 'post',
        path: DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS,
        body: baseFacetsBody(),
      });

      const response = await server.inject(request, requestContextMock.convertContext(context));

      expect(response.status).toEqual(200);
      expect(response.body.total).toEqual(0);
      expect(response.body.data).toEqual([]);
      expect(response.body.next_cursor).toBeUndefined();
    });

    it('does not set next_cursor when request has no sort_field / sort_order (no deep pagination)', async () => {
      const request = requestMock.create({
        method: 'post',
        path: DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS,
        body: { per_page: 20, page: 1 },
      });

      const response = await server.inject(request, requestContextMock.convertContext(context));

      expect(response.status).toEqual(200);
      expect(response.body.next_cursor).toBeUndefined();
    });

    it('sets next_cursor when rulesClient returns searchAfter and request has sort_field and sort_order', async () => {
      clients.rulesClient.find.mockResolvedValue({
        ...getFindResultWithSingleHit(),
        searchAfter: ['opaque-sort', 'rule-id'],
      });

      const request = requestMock.create({
        method: 'post',
        path: DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS,
        body: baseFacetsBody(),
      });

      const response = await server.inject(request, requestContextMock.convertContext(context));

      expect(response.status).toEqual(200);
      expect(typeof response.body.next_cursor).toBe('string');

      const decoded = decodeFindRulesWithFacetsCursor(response.body.next_cursor);
      expect(decoded.ok).toBe(true);
      if (decoded.ok) {
        expect(decoded.value.sortField).toEqual('name');
        expect(decoded.value.sortOrder).toEqual('asc');
        expect(decoded.value.searchAfter).toEqual(['opaque-sort', 'rule-id']);
      }
    });

    it('returns next_cursor using searchAfter after a follow-up request with cursor', async () => {
      clients.rulesClient.find.mockResolvedValue({
        ...getFindResultWithSingleHit(),
        searchAfter: ['s'],
      });

      const incoming = encodeFindRulesWithFacetsCursor({
        searchAfter: ['prev'],
        sortField: 'name',
        sortOrder: 'asc',
      });

      const request = requestMock.create({
        method: 'post',
        path: DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS,
        body: {
          ...baseFacetsBody(),
          cursor: incoming,
        },
      });

      const response = await server.inject(request, requestContextMock.convertContext(context));

      expect(response.status).toEqual(200);
      const decoded = decodeFindRulesWithFacetsCursor(response.body.next_cursor);
      expect(decoded.ok).toBe(true);
      if (decoded.ok) {
        expect(decoded.value.sortField).toEqual('name');
        expect(decoded.value.sortOrder).toEqual('asc');
        expect(decoded.value.searchAfter).toEqual(['s']);
      }
    });
  });

  describe('status codes', () => {
    it('returns 200', async () => {
      const request = requestMock.create({
        method: 'post',
        path: DETECTION_ENGINE_RULES_URL_FIND_WITH_FACETS,
        body: baseFacetsBody(),
      });

      const response = await server.inject(request, requestContextMock.convertContext(context));

      expect(response.status).toEqual(200);
    });
  });
});
