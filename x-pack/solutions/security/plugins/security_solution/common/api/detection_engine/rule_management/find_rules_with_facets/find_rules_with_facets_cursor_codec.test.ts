/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import {
  decodeFindRulesWithFacetsCursor,
  encodeFindRulesWithFacetsCursor,
} from './find_rules_with_facets_cursor_codec';

describe('findRulesWithFacetsCursorCodec', () => {
  it('round-trips searchAfter, sortField, and sortOrder', () => {
    const payload = {
      searchAfter: ['alert.id', 'rule-1'] as const,
      sortField: 'name',
      sortOrder: 'asc' as const,
    };
    const encoded = encodeFindRulesWithFacetsCursor({
      searchAfter: [...payload.searchAfter],
      sortField: payload.sortField,
      sortOrder: payload.sortOrder,
    });
    const decoded = decodeFindRulesWithFacetsCursor(encoded);
    expect(decoded).toEqual({
      ok: true,
      value: {
        searchAfter: [...payload.searchAfter],
        sortField: payload.sortField,
        sortOrder: payload.sortOrder,
      },
    });
  });

  it('ignores unknown keys on the payload', () => {
    const cursor = Buffer.from(
      JSON.stringify({
        searchAfter: ['a'],
        sortField: 'name',
        sortOrder: 'asc',
        extra: 'ignored',
      })
    ).toString('base64');
    expect(decodeFindRulesWithFacetsCursor(cursor)).toEqual({
      ok: true,
      value: { searchAfter: ['a'], sortField: 'name', sortOrder: 'asc' },
    });
  });

  it('rejects empty cursor', () => {
    expect(decodeFindRulesWithFacetsCursor('')).toEqual({
      ok: false,
      error: 'cursor must be a non-empty string',
    });
  });

  it('rejects invalid JSON payload', () => {
    const encoded = Buffer.from('not-json').toString('base64');
    expect(decodeFindRulesWithFacetsCursor(encoded)).toEqual({
      ok: false,
      error: 'cursor payload is not valid JSON',
    });
  });

  it('rejects non-array searchAfter', () => {
    const encoded = Buffer.from(
      JSON.stringify({ searchAfter: 'x', sortField: 'name', sortOrder: 'asc' })
    ).toString('base64');
    expect(decodeFindRulesWithFacetsCursor(encoded)).toEqual({
      ok: false,
      error: 'cursor.searchAfter must be an array',
    });
  });

  it('round-trips numeric and null sort values', () => {
    const searchAfter = ['rule-name', 42, null, false] as const;
    const payload = {
      searchAfter: [...searchAfter],
      sortField: 'name',
      sortOrder: 'asc' as const,
    };
    const decoded = decodeFindRulesWithFacetsCursor(encodeFindRulesWithFacetsCursor(payload));
    expect(decoded).toEqual({ ok: true, value: payload });
  });

  it('rejects empty searchAfter', () => {
    const encoded = Buffer.from(
      JSON.stringify({ searchAfter: [], sortField: 'name', sortOrder: 'asc' })
    ).toString('base64');
    expect(decodeFindRulesWithFacetsCursor(encoded)).toEqual({
      ok: false,
      error: 'cursor.searchAfter must be non-empty',
    });
  });

  it('rejects missing sortField', () => {
    const encoded = Buffer.from(JSON.stringify({ searchAfter: ['a'], sortOrder: 'asc' })).toString(
      'base64'
    );
    expect(decodeFindRulesWithFacetsCursor(encoded)).toEqual({
      ok: false,
      error: 'cursor.sortField must be a non-empty string',
    });
  });

  it('rejects missing sortOrder', () => {
    const encoded = Buffer.from(JSON.stringify({ searchAfter: ['a'], sortField: 'name' })).toString(
      'base64'
    );
    expect(decodeFindRulesWithFacetsCursor(encoded)).toEqual({
      ok: false,
      error: 'cursor.sortOrder must be "asc" or "desc"',
    });
  });

  it('decode rejects empty sortField (encode does not validate)', () => {
    const encoded = encodeFindRulesWithFacetsCursor({
      searchAfter: ['a'],
      sortField: '',
      sortOrder: 'asc',
    });
    expect(decodeFindRulesWithFacetsCursor(encoded)).toEqual({
      ok: false,
      error: 'cursor.sortField must be a non-empty string',
    });
  });

  it('rejects invalid sortOrder string', () => {
    const encoded = Buffer.from(
      JSON.stringify({ searchAfter: ['a'], sortField: 'name', sortOrder: 'up' })
    ).toString('base64');
    expect(decodeFindRulesWithFacetsCursor(encoded)).toEqual({
      ok: false,
      error: 'cursor.sortOrder must be "asc" or "desc"',
    });
  });
});
