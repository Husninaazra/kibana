/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { GranularRulesFacetCategory } from './granular_rules_contract.gen';

export const RULES_FILTER_NAME_TO_ATTRIBUTE: Record<GranularRulesFacetCategory, string> = {
  tags: 'alert.attributes.tags',
  severity: 'alert.attributes.mapped_params.severity',
  risk_score: 'alert.attributes.mapped_params.risk_score',
  type: 'alert.attributes.alertTypeId',
  enabled: 'alert.attributes.enabled',
  customization_status: 'alert.attributes.params.ruleSource.isCustomized',
  execution_status: 'alert.attributes.lastRun.outcome',
  name: 'alert.attributes.name.keyword',
};
