/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { badRequest } from '@hapi/boom';

export const ENDPOINT_ACTION_ATTACHMENT_TYPE_ID = 'endpointAction' as const;

/**
 * Server-side endpoint action attachment type registration.
 * schemaValidator receives data for value-based attachments.
 */
export const getEndpointActionAttachmentType = () => ({
  id: ENDPOINT_ACTION_ATTACHMENT_TYPE_ID,
  schemaValidator: (data: unknown) => {
    if (data == null || typeof data !== 'object') {
      throw badRequest('endpointAction attachment requires data object');
    }
    const d = data as Record<string, unknown>;
    if (d.action == null || typeof d.action !== 'object') {
      throw badRequest('endpointAction attachment data.action is required');
    }
    const action = d.action as Record<string, unknown>;
    if (typeof action.type !== 'string') {
      throw badRequest('endpointAction attachment data.action.type must be a string');
    }
    if (!Array.isArray(action.targets)) {
      throw badRequest('endpointAction attachment data.action.targets must be an array');
    }
    for (const target of action.targets) {
      if (target == null || typeof target !== 'object') {
        throw badRequest('endpointAction attachment data.action.targets must contain objects');
      }
      const t = target as Record<string, unknown>;
      if (typeof t.hostname !== 'string') {
        throw badRequest(
          'endpointAction attachment data.action.targets[].hostname must be a string'
        );
      }
      if (typeof t.endpointId !== 'string') {
        throw badRequest(
          'endpointAction attachment data.action.targets[].endpointId must be a string'
        );
      }
    }
  },
});
