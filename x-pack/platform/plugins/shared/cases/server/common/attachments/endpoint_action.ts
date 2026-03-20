/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { AttachmentRequest, AttachmentRequestV2 } from '../../../common/types/api';
import type {
  UnifiedValueAttachmentPayload,
  AttachmentAttributesV2,
} from '../../../common/types/domain/attachment/v2';
import { AttachmentType } from '../../../common/types/domain';
import { ENDPOINT_ACTION_ATTACHMENT_TYPE } from '../../../common/constants/attachments';
import type {
  AttachmentPersistedAttributes,
  UnifiedAttachmentAttributes,
} from '../types/attachments_v2';
import type { AttachmentTypeTransformer } from './base';
import { extractCommonAttributes } from './base';
import {
  isLegacyAttachmentRequest,
  isUnifiedValueAttachmentRequest,
} from '../../../common/utils/attachments';

interface EndpointActionData {
  content: string;
  action: {
    type: string;
    targets: Array<{ hostname: string; endpointId: string }>;
  };
}

function isLegacyEndpointActionSchema(attributes: AttachmentAttributesV2): boolean {
  return (
    isLegacyAttachmentRequest(attributes) &&
    attributes.type === AttachmentType.actions &&
    'comment' in attributes &&
    'actions' in attributes
  );
}

function isUnifiedEndpointActionSchema(attributes: AttachmentAttributesV2): boolean {
  if (
    !isUnifiedValueAttachmentRequest(attributes) ||
    attributes.type !== ENDPOINT_ACTION_ATTACHMENT_TYPE ||
    attributes.data == null
  ) {
    return false;
  }
  const data = attributes.data as unknown as EndpointActionData;
  return typeof data.content === 'string' && data.action != null && typeof data.action === 'object';
}

/**
 * Transformer for endpoint action attachments (legacy schema <-> unified schema).
 * Legacy: { type: 'actions', comment, actions: { targets, type } } (AttachmentType.actions)
 * Unified: { type: 'endpointAction', data: { content, action: { type, targets } } }
 */
export const endpointActionAttachmentTransformer: AttachmentTypeTransformer<
  AttachmentPersistedAttributes,
  UnifiedAttachmentAttributes
> = {
  toUnifiedSchema(attributes: unknown): UnifiedAttachmentAttributes {
    const attrs = attributes as AttachmentAttributesV2;
    if (isUnifiedEndpointActionSchema(attrs)) {
      return attrs as UnifiedAttachmentAttributes;
    }
    if (isLegacyEndpointActionSchema(attrs)) {
      const legacyAttrs = attrs as AttachmentPersistedAttributes & {
        comment: string;
        actions: { targets: Array<{ hostname: string; endpointId: string }>; type: string };
      };
      return {
        type: ENDPOINT_ACTION_ATTACHMENT_TYPE,
        data: {
          content: legacyAttrs.comment,
          action: legacyAttrs.actions,
        },
        owner: legacyAttrs.owner,
        ...extractCommonAttributes(legacyAttrs as AttachmentAttributesV2),
      };
    }
    return attrs as UnifiedAttachmentAttributes;
  },

  toLegacySchema(attributes: unknown): AttachmentPersistedAttributes {
    const attrs = attributes as AttachmentPersistedAttributes | UnifiedAttachmentAttributes;
    const attrsAsCombined = attrs as AttachmentAttributesV2;

    if (isLegacyEndpointActionSchema(attrsAsCombined)) {
      return attrs as AttachmentPersistedAttributes;
    }

    if (isUnifiedEndpointActionSchema(attrsAsCombined)) {
      const unifiedAttrs = attrs as UnifiedAttachmentAttributes;
      const data = unifiedAttrs.data as unknown as EndpointActionData;
      return {
        type: AttachmentType.actions,
        comment: data.content,
        actions: data.action,
        owner: unifiedAttrs.owner,
        ...extractCommonAttributes(unifiedAttrs),
      } as AttachmentPersistedAttributes;
    }
    return attrs as AttachmentPersistedAttributes;
  },

  isType(attributes: AttachmentAttributesV2): boolean {
    return isLegacyEndpointActionSchema(attributes) || isUnifiedEndpointActionSchema(attributes);
  },

  isUnifiedType(attributes: AttachmentAttributesV2): boolean {
    return isUnifiedEndpointActionSchema(attributes);
  },

  isLegacyType(attributes: AttachmentAttributesV2): boolean {
    return isLegacyEndpointActionSchema(attributes);
  },

  isLegacyPayload(attachment: AttachmentRequestV2): boolean {
    return (
      isLegacyAttachmentRequest(attachment) &&
      attachment.type === AttachmentType.actions &&
      'comment' in attachment &&
      'actions' in attachment
    );
  },

  isUnifiedPayload(attachment: AttachmentRequestV2): boolean {
    if (
      !isUnifiedValueAttachmentRequest(attachment) ||
      attachment.type !== ENDPOINT_ACTION_ATTACHMENT_TYPE ||
      attachment.data == null
    ) {
      return false;
    }
    const data = attachment.data as unknown as EndpointActionData;
    return (
      typeof data.content === 'string' && data.action != null && typeof data.action === 'object'
    );
  },

  toUnifiedPayload(attachment: AttachmentRequestV2): UnifiedValueAttachmentPayload {
    if (this.isLegacyPayload(attachment)) {
      const legacy = attachment as { comment: string; actions: EndpointActionData['action'] };
      return {
        type: ENDPOINT_ACTION_ATTACHMENT_TYPE,
        data: {
          content: legacy.comment,
          action: legacy.actions,
        },
        owner: attachment.owner,
      };
    }
    return attachment as UnifiedValueAttachmentPayload;
  },

  toLegacyPayload(attachment: AttachmentRequestV2): AttachmentRequest {
    if (this.isUnifiedPayload(attachment)) {
      const unified = attachment as UnifiedValueAttachmentPayload;
      const data = unified.data as unknown as EndpointActionData;
      return {
        type: AttachmentType.actions,
        comment: data.content,
        actions: data.action,
        owner: unified.owner,
      };
    }
    return attachment as AttachmentRequest;
  },
};
