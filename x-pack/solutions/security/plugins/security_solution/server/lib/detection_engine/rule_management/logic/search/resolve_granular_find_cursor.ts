/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { SortResults } from '@elastic/elasticsearch/lib/api/types';
import { decodeFindRulesWithFacetsCursor } from '../../../../../../common/api/detection_engine/rule_management';

export type ResolveGranularFindCursorResult =
  | { ok: true; searchAfter?: SortResults }
  | { ok: false; error: string };

export interface ResolveGranularFindCursorArgs {
  readonly cursor: string | undefined;
  readonly requestSortField: string | undefined;
  readonly requestSortOrder: 'asc' | 'desc' | undefined;
}

/**
 * Decodes `_find_with_facets` opaque cursor into saved-objects `searchAfter`.
 * The cursor's sort must match the request `sort_field` and `sort_order`.
 */
export const resolveGranularFindCursor = ({
  cursor,
  requestSortField,
  requestSortOrder,
}: ResolveGranularFindCursorArgs): ResolveGranularFindCursorResult => {
  const trimmed = cursor?.trim() ?? '';
  if (trimmed.length === 0) {
    return { ok: true };
  }

  const decoded = decodeFindRulesWithFacetsCursor(trimmed);
  if (!decoded.ok) {
    return { ok: false, error: decoded.error };
  }

  if (
    decoded.value.sortField !== requestSortField ||
    decoded.value.sortOrder !== requestSortOrder
  ) {
    return {
      ok: false,
      error:
        'cursor sort does not match request sort; pass the same sort_field and sort_order as the request that produced this cursor',
    };
  }

  const searchAfter = [...decoded.value.searchAfter] as SortResults;

  return { ok: true, searchAfter };
};
