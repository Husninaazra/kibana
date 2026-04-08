/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { Logger } from '@kbn/core/server';
import type { MigrationComments } from '../../../../../../../../common/siem_migrations/model/common.gen';
import { cleanMarkdown, generateAssistantComment } from '../../../util/comments';
import type { EsqlKnowledgeBase } from '../../../util/esql_knowledge_base';
import { ESQL_SYNTAX_TRANSLATION_PROMPT } from './prompts';
import type { NodeHelperCreator } from '../types';

export interface GetTranslateSplToEsqlParams {
  esqlKnowledgeBase: EsqlKnowledgeBase;
  logger: Logger;
}

export interface TranslateSplToEsqlInput {
  title: string;
  taskDescription: string;
  description: string;
  inlineQuery: string;
  indexPattern: string;
  indexMapping?: Record<string, object>;
  indexResourceContext?: string;
}
export interface TranslateSplToEsqlOutput {
  esqlQuery?: string;
  comments: MigrationComments;
}

export const getTranslateSplToEsql: NodeHelperCreator<
  GetTranslateSplToEsqlParams,
  TranslateSplToEsqlInput,
  TranslateSplToEsqlOutput
> = ({ esqlKnowledgeBase, logger }) => {
  return async (input) => {
    const splunkQuery = {
      title: input.title,
      description: input.description,
      inline_query: input.inlineQuery,
    };

    const indexMappingContext =
      input.indexResourceContext ??
      (input.indexMapping ? JSON.stringify(input.indexMapping, null, 2) : 'Not available');

    const hasIndexContext = !!input.indexResourceContext;

    const prompt = await ESQL_SYNTAX_TRANSLATION_PROMPT.format({
      splunk_query: JSON.stringify(splunkQuery, null, 2),
      index_pattern: input.indexPattern,
      task_description: input.taskDescription,
      index_mapping: indexMappingContext,
      field_mapping_instructions: hasIndexContext
        ? `You MUST map SPL field names to the correct Elasticsearch field names using the provided index mapping and sample values.
Carefully analyze the sample values to understand the semantic meaning of each field and match SPL fields to the most appropriate Elasticsearch fields.
For example, if the SPL query uses a field "app" and the index has a field "okta.actor.display_name" with sample values showing application names, use "okta.actor.display_name" instead of "app".`
        : 'Focus on translating the syntax and structure without changing field names, except for lookup lists when relevant.',
      field_mapping_steps: hasIndexContext
        ? `- Carefully study the index mapping and sample values to understand what data each field contains.
- Map each SPL field to the correct Elasticsearch field by matching the semantic meaning, NOT just the field name.
- Use sample values as evidence: if SPL field "action" maps to data like "app.oauth2.token.grant.access_token", find which Elasticsearch field contains those values.
- Only use fields that exist in the index mapping. Do NOT invent field names.`
        : `- Go through each part of the SPL query and determine the steps required to produce the same end results using ES|QL. Only focus on translating the structure without modifying any of the field names.
- Do NOT map any of the field names to the Elastic Common Schema (ECS), this will happen in a later step.`,
      field_mapping_guidelines: hasIndexContext
        ? `- You MUST map SPL field names to actual Elasticsearch field names from the index mapping. Do NOT keep the original SPL field names.
- Study the sample values carefully to determine the correct semantic mapping between SPL and Elasticsearch fields.
- If index mapping is provided with sample values, use the values to verify your field mapping is correct.`
        : `- Do NOT translate the field names of the SPL query.
- If index mapping is provided, use it to ensure the field names in your ES|QL query match the actual fields available in the index. Only use fields that exist in the mapping.`,
    });
    const response = await esqlKnowledgeBase.translate(prompt);

    const esqlQuery = response.match(/```esql\n([\s\S]*?)\n```/)?.[1].trim() ?? '';
    if (!esqlQuery) {
      logger.warn('Failed to extract ESQL query from translation response');
      const comment =
        '## Translation Summary\n\nFailed to extract ESQL query from translation response';
      return {
        comments: [generateAssistantComment(comment)],
      };
    }

    const translationSummary = response.match(/## Translation Summary[\s\S]*$/)?.[0] ?? '';

    return {
      esqlQuery,
      comments: [generateAssistantComment(cleanMarkdown(translationSummary))],
    };
  };
};
