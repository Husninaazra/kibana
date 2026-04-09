/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { SortResults } from '@elastic/elasticsearch/lib/api/types';
import { isString } from 'lodash';

/**
 * Opaque cursor encoding for `_find_with_facets` (base64(JSON)).
 * Payload: `searchAfter`, required `sortField` and `sortOrder` (must match request body).
 */
export type FindRulesWithFacetsCursorSortValue = string | number | boolean | null;

export interface FindRulesWithFacetsCursorPit {
  readonly id: string;
  readonly keepAlive?: string;
}

export type DecodeFindRulesWithFacetsCursorResult =
  | {
      readonly ok: true;
      readonly value: { searchAfter: SortResults; sortField: string; sortOrder: 'asc' | 'desc' };
    }
  | { readonly ok: false; readonly error: string };

const isPlainObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

const isSortValue = (item: unknown): item is FindRulesWithFacetsCursorSortValue =>
  item === null ||
  typeof item === 'string' ||
  typeof item === 'number' ||
  typeof item === 'boolean';

export const encodeFindRulesWithFacetsCursor = (payload: {
  searchAfter: SortResults;
  sortField: string;
  sortOrder: 'asc' | 'desc';
}): string => {
  return Buffer.from(JSON.stringify(payload)).toString('base64');
};

const decodeSearchAfterField = (
  raw: unknown
): { ok: true; searchAfter: SortResults } | { ok: false; error: string } => {
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'cursor.searchAfter must be an array' };
  }
  if (!raw.every(isSortValue)) {
    return {
      ok: false,
      error:
        'cursor.searchAfter values must be string, number, boolean, or null (Elasticsearch sort values)',
    };
  }
  if (raw.length === 0) {
    return { ok: false, error: 'cursor.searchAfter must be non-empty' };
  }
  return { ok: true, searchAfter: raw };
};

const decodeSortOrderField = (
  raw: unknown
): { ok: true; sortOrder: 'asc' | 'desc' } | { ok: false; error: string } => {
  if (raw !== 'asc' && raw !== 'desc') {
    return { ok: false, error: 'cursor.sortOrder must be "asc" or "desc"' };
  }
  return { ok: true, sortOrder: raw };
};

const decodeSortFieldName = (
  raw: unknown
): { ok: true; sortField: string } | { ok: false; error: string } => {
  if (!isString(raw) || raw.trim() === '') {
    return { ok: false, error: 'cursor.sortField must be a non-empty string' };
  }
  return { ok: true, sortField: raw };
};

export const decodeFindRulesWithFacetsCursor = (
  cursor: string
): DecodeFindRulesWithFacetsCursorResult => {
  if (cursor.length === 0) {
    return { ok: false, error: 'cursor must be a non-empty string' };
  }

  let json: string;
  try {
    json = Buffer.from(cursor, 'base64').toString('utf8');
  } catch {
    return { ok: false, error: 'cursor is not valid base64' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: 'cursor payload is not valid JSON' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'cursor payload must be a JSON object' };
  }

  const searchAfterResult = decodeSearchAfterField(parsed.searchAfter);
  if (!searchAfterResult.ok) {
    return searchAfterResult;
  }

  const sortFieldResult = decodeSortFieldName(parsed.sortField);
  if (!sortFieldResult.ok) {
    return sortFieldResult;
  }

  const sortOrderResult = decodeSortOrderField(parsed.sortOrder);
  if (!sortOrderResult.ok) {
    return sortOrderResult;
  }

  return {
    ok: true,
    value: {
      searchAfter: searchAfterResult.searchAfter,
      sortField: sortFieldResult.sortField,
      sortOrder: sortOrderResult.sortOrder,
    },
  };
};
