/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { encodeFindRulesWithFacetsCursor } from '../../../../../../common/api/detection_engine/rule_management';
import { resolveGranularFindCursor } from './resolve_granular_find_cursor';

describe('resolveGranularFindCursor', () => {
  it('returns empty resolution when cursor is absent', () => {
    expect(
      resolveGranularFindCursor({
        cursor: undefined,
        requestSortField: 'name',
        requestSortOrder: 'asc',
      })
    ).toEqual({ ok: true });
  });

  it('fails when cursor is invalid', () => {
    const r = resolveGranularFindCursor({
      cursor: 'not-json',
      requestSortField: 'name',
      requestSortOrder: 'asc',
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.length).toBeGreaterThan(0);
    }
  });

  it('fails when cursor is present but request has no matching sort', () => {
    const cursor = encodeFindRulesWithFacetsCursor({
      searchAfter: ['x'],
      sortField: 'name',
      sortOrder: 'asc',
    });
    expect(
      resolveGranularFindCursor({
        cursor,
        requestSortField: undefined,
        requestSortOrder: undefined,
      })
    ).toEqual({
      ok: false,
      error:
        'cursor sort does not match request sort; pass the same sort_field and sort_order as the request that produced this cursor',
    });
  });

  it('returns searchAfter when decode succeeds and sort matches', () => {
    const cursor = encodeFindRulesWithFacetsCursor({
      searchAfter: ['a', 1],
      sortField: 'name',
      sortOrder: 'desc',
    });
    expect(
      resolveGranularFindCursor({
        cursor,
        requestSortField: 'name',
        requestSortOrder: 'desc',
      })
    ).toEqual({
      ok: true,
      searchAfter: ['a', 1],
    });
  });

  it('fails when request sort does not match cursor', () => {
    const cursor = encodeFindRulesWithFacetsCursor({
      searchAfter: ['a'],
      sortField: 'name',
      sortOrder: 'asc',
    });
    const r = resolveGranularFindCursor({
      cursor,
      requestSortField: 'enabled',
      requestSortOrder: 'desc',
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toContain('sort does not match');
    }
  });
});
