/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { SavedObjectReference } from '@kbn/core/server';
import type { AttachmentRequest, AttachmentRequestV2 } from '../../common/types/api';
import type {
  AttachmentAttributesV2,
  PersistableStateAttachmentPayload,
} from '../../common/types/domain';
import type { UnifiedAttachmentPayload } from '../../common/types/domain/attachment/v2';
import type { AttachmentPersistedAttributes } from '../common/types/attachments_v1';
import {
  isCommentRequestTypePersistableState,
  isUnifiedAttachmentRequest,
} from '../../common/utils/attachments';
import type { PersistableStateAttachmentTypeRegistry } from './persistable_state_registry';
import type { UnifiedAttachmentTypeRegistry } from './unified_attachment_registry';

interface SavedObjectAttributesAndReferences {
  state: PersistableStateAttachmentPayload;
  references: SavedObjectReference[];
}

interface SavedObjectAttributesAndReferencesV2 {
  state: UnifiedAttachmentPayload;
  references: SavedObjectReference[];
}

interface ExtractDeps {
  persistableStateAttachmentTypeRegistry: PersistableStateAttachmentTypeRegistry;
  unifiedAttachmentTypeRegistry: UnifiedAttachmentTypeRegistry;
}

type InjectDeps = ExtractDeps;

/**
 * Attributes (request or persisted) that may embed saved object references for persistable-state
 * or unified attachment types.
 */
export type AttachmentReferenceSourceAttributes =
  | AttachmentRequestV2
  | AttachmentAttributesV2
  | AttachmentPersistedAttributes;

export function extractPersistableStateReferences(
  state: PersistableStateAttachmentPayload,
  deps: ExtractDeps
): SavedObjectAttributesAndReferences {
  const { persistableStateAttachmentState, persistableStateAttachmentTypeId } = state;

  if (!deps.persistableStateAttachmentTypeRegistry.has(persistableStateAttachmentTypeId)) {
    return { state, references: [] };
  }

  const attachment = deps.persistableStateAttachmentTypeRegistry.get(
    persistableStateAttachmentTypeId
  );

  const { state: extractedState, references: extractedReferences } = attachment.extract({
    persistableStateAttachmentState,
    persistableStateAttachmentTypeId,
  });

  return {
    state: { ...state, ...extractedState, persistableStateAttachmentTypeId },
    references: extractedReferences,
  };
}

export function injectPersistableReferences(
  { state, references = [] }: SavedObjectAttributesAndReferences,
  deps: InjectDeps
): PersistableStateAttachmentPayload {
  const { persistableStateAttachmentState, persistableStateAttachmentTypeId } = state;

  if (!deps.persistableStateAttachmentTypeRegistry.has(persistableStateAttachmentTypeId)) {
    return state;
  }

  const attachment = deps.persistableStateAttachmentTypeRegistry.get(
    persistableStateAttachmentTypeId
  );

  const injectedState = attachment.inject(
    {
      persistableStateAttachmentState,
      persistableStateAttachmentTypeId,
    },
    references
  );

  return { ...state, ...injectedState, persistableStateAttachmentTypeId };
}

export function extractUnifiedAttachmentReferences(
  state: UnifiedAttachmentPayload,
  deps: ExtractDeps
): { state: UnifiedAttachmentPayload; references: SavedObjectReference[] } {
  if (!deps.unifiedAttachmentTypeRegistry.has(state.type)) {
    return { state, references: [] };
  }
  const attachment = deps.unifiedAttachmentTypeRegistry.get(state.type);
  const { state: extractedState, references: extractedReferences } = attachment.extract(state);

  return {
    state: { ...state, ...extractedState, type: state.type },
    references: extractedReferences,
  };
}

export function injectUnifiedAttachmentReferences(
  { state, references = [] }: SavedObjectAttributesAndReferencesV2,
  deps: InjectDeps
): UnifiedAttachmentPayload {
  if (!deps.unifiedAttachmentTypeRegistry.has(state.type)) {
    return state;
  }

  const attachment = deps.unifiedAttachmentTypeRegistry.get(state.type);
  const injectedState = attachment.inject(state, references);

  return { ...state, ...injectedState, type: state.type };
}

export function extractReferencesFromAttributes<T extends AttachmentReferenceSourceAttributes>(
  attachmentAttributes: T,
  deps: ExtractDeps
): { attributes: T; references: SavedObjectReference[] } {
  let attributes = { ...attachmentAttributes } as T;
  let references: SavedObjectReference[] = [];

  const persistableStateCandidate = attachmentAttributes as
    | Partial<AttachmentRequest>
    | UnifiedAttachmentPayload;

  if (isCommentRequestTypePersistableState(persistableStateCandidate)) {
    const { state, references: extractedReferences } = extractPersistableStateReferences(
      persistableStateCandidate,
      deps
    );

    references = [...references, ...extractedReferences];
    attributes = { ...attributes, ...state } as T;
  } else if (isUnifiedAttachmentRequest(attachmentAttributes as AttachmentRequestV2)) {
    const { state, references: extractedReferences } = extractUnifiedAttachmentReferences(
      attachmentAttributes as UnifiedAttachmentPayload,
      deps
    );
    references = [...references, ...extractedReferences];
    attributes = { ...attributes, ...state } as T;
  }

  return { attributes, references };
}

export function injectReferencesIntoAttributes<T extends AttachmentReferenceSourceAttributes>(
  attachmentAttributes: T,
  references: SavedObjectReference[],
  deps: InjectDeps
): T {
  const persistableStateCandidate = attachmentAttributes as
    | Partial<AttachmentRequest>
    | UnifiedAttachmentPayload;

  if (isCommentRequestTypePersistableState(persistableStateCandidate)) {
    const injectedState = injectPersistableReferences(
      {
        state: persistableStateCandidate,
        references,
      },
      deps
    );

    return { ...attachmentAttributes, ...injectedState };
  }

  if (isUnifiedAttachmentRequest(attachmentAttributes as AttachmentRequestV2)) {
    const injectedState = injectUnifiedAttachmentReferences(
      {
        state: attachmentAttributes as UnifiedAttachmentPayload,
        references,
      },
      deps
    );
    return { ...attachmentAttributes, ...injectedState };
  }

  return attachmentAttributes;
}
