/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { fromKueryExpression } from '@kbn/es-query';
import type { FindRulesRequestQueryInput } from '../find_rules/find_rules_route.gen';
import { validateFindRulesRequestQuery } from '../find_rules/request_schema_validation';
import type { FindRulesWithFacetsRequestBodyInput } from './find_rules_with_facets_route.gen';
import {
  MAX_FIND_RULES_WITH_FACETS_FILTER_KQL_LENGTH,
  MAX_FIND_RULES_WITH_FACETS_SEARCH_TERM_LENGTH,
} from './find_rules_with_facets_limits';

/**
 * Validates KQL syntax only (not field allow-lists). Empty or whitespace-only strings are accepted.
 */
export const validateFindRulesWithFacetsKqlFilter = (filter: string | undefined): string[] => {
  if (filter == null || filter.trim() === '') {
    return [];
  }
  if (filter.length > MAX_FIND_RULES_WITH_FACETS_FILTER_KQL_LENGTH) {
    return [`filter exceeds maximum length of ${MAX_FIND_RULES_WITH_FACETS_FILTER_KQL_LENGTH}`];
  }
  try {
    fromKueryExpression(filter);
    return [];
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return [`invalid KQL filter: ${message}`];
  }
};

const validateCursorRequiresSort = (body: FindRulesWithFacetsRequestBodyInput): string[] => {
  const trimmedCursor = body.cursor?.trim() ?? '';
  if (trimmedCursor.length === 0) {
    return [];
  }
  if (body.sort_field == null || body.sort_order == null) {
    return ['when cursor is provided, sort_field and sort_order must be set'];
  }
  return [];
};

const validateAggregationsCountsUnique = (
  aggregations: FindRulesWithFacetsRequestBodyInput['aggregations']
): string[] => {
  const counts = aggregations?.counts;
  if (counts == null || counts.length === 0) {
    return [];
  }
  if (new Set(counts).size !== counts.length) {
    return ['aggregations.counts must not contain duplicate facet categories'];
  }
  return [];
};

export const validateFindRulesWithFacetsRequestBody = (
  body: FindRulesWithFacetsRequestBodyInput
): string[] => {
  const errors = [...validateFindRulesRequestQuery(body as FindRulesRequestQueryInput)];

  const searchTerm = body.search?.term;
  if (searchTerm != null && searchTerm.length > MAX_FIND_RULES_WITH_FACETS_SEARCH_TERM_LENGTH) {
    errors.push(
      `search.term exceeds maximum length of ${MAX_FIND_RULES_WITH_FACETS_SEARCH_TERM_LENGTH}`
    );
  }

  errors.push(...validateFindRulesWithFacetsKqlFilter(body.filter));
  errors.push(...validateCursorRequiresSort(body));
  errors.push(...validateAggregationsCountsUnique(body.aggregations));

  const searchMode = body.search?.mode;
  if (searchMode != null && searchMode !== 'legacy') {
    errors.push(`unsupported search.mode "${searchMode}"`);
  }

  return errors;
};
