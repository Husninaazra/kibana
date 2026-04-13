/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type {
  SavedObjectsUpdateResponse,
  SavedObject,
  SavedObjectReference,
} from '@kbn/core/server';
import { isEqual, uniqWith } from 'lodash';
import type {
  AttachmentAttributesV2,
  AttachmentPatchAttributesV2,
} from '../../common/types/domain';
import type { PersistableStateAttachmentTypeRegistry } from '../attachment_framework/persistable_state_registry';
import type { UnifiedAttachmentTypeRegistry } from '../attachment_framework/unified_attachment_registry';
import {
  injectReferencesIntoAttributes,
  extractReferencesFromAttributes,
  type AttachmentReferenceSourceAttributes,
} from '../attachment_framework/so_references';
import { EXTERNAL_REFERENCE_REF_NAME } from '../common/constants';
import type {
  AttachmentPersistedAttributes,
  AttachmentRequestAttributes,
} from '../common/types/attachments_v1';
import { isCommentRequestTypeExternalReferenceSO } from './type_guards';
import { SOReferenceExtractor } from './so_reference_extractor';
import type { OptionalAttributes } from './types';

type InjectAttachmentAttributes = AttachmentAttributesV2 | AttachmentPersistedAttributes;

export const getAttachmentSOExtractor = (
  attachment: Partial<AttachmentAttributesV2 | AttachmentRequestAttributes>
): SOReferenceExtractor => {
  const fieldsToExtract = [];

  if (isCommentRequestTypeExternalReferenceSO(attachment)) {
    fieldsToExtract.push({
      path: 'externalReferenceId',
      type: attachment.externalReferenceStorage.soType,
      name: EXTERNAL_REFERENCE_REF_NAME,
    });
  }

  return new SOReferenceExtractor(fieldsToExtract);
};

/**
 * This function should be used when the attributes field could be undefined. Specifically when
 * performing a bulkGet within the core saved object library. If one of the requested ids does not exist in elasticsearch
 * then the error field will be set and attributes will be undefined.
 */
export const injectAttachmentAttributesAndHandleErrors = (
  savedObject: OptionalAttributes<InjectAttachmentAttributes>,
  persistableStateAttachmentTypeRegistry: PersistableStateAttachmentTypeRegistry,
  unifiedAttachmentTypeRegistry: UnifiedAttachmentTypeRegistry
): OptionalAttributes<InjectAttachmentAttributes> => {
  if (!hasAttributes(savedObject)) {
    // we don't actually have an attributes field here so the type doesn't matter, this cast is to get the types to stop
    // complaining though
    return savedObject as OptionalAttributes<InjectAttachmentAttributes>;
  }

  return injectAttachmentSOAttributesFromRefs(
    savedObject,
    persistableStateAttachmentTypeRegistry,
    unifiedAttachmentTypeRegistry
  );
};

const hasAttributes = <T>(savedObject: OptionalAttributes<T>): savedObject is SavedObject<T> => {
  return savedObject.error == null && savedObject.attributes != null;
};

export const injectAttachmentSOAttributesFromRefs = (
  savedObject: SavedObject<InjectAttachmentAttributes>,
  persistableStateAttachmentTypeRegistry: PersistableStateAttachmentTypeRegistry,
  unifiedAttachmentTypeRegistry: UnifiedAttachmentTypeRegistry
): SavedObject<InjectAttachmentAttributes> => {
  const soExtractor = getAttachmentSOExtractor(savedObject.attributes);
  const so = soExtractor.populateFieldsFromReferences<InjectAttachmentAttributes>(savedObject);
  const injectedAttributes = injectReferencesIntoAttributes(so.attributes, so.references, {
    persistableStateAttachmentTypeRegistry,
    unifiedAttachmentTypeRegistry,
  });

  return { ...so, attributes: { ...so.attributes, ...injectedAttributes } };
};

export const injectAttachmentSOAttributesFromRefsForPatch = (
  updatedAttributes: AttachmentPatchAttributesV2,
  savedObject: SavedObjectsUpdateResponse<InjectAttachmentAttributes>,
  persistableStateAttachmentTypeRegistry: PersistableStateAttachmentTypeRegistry,
  unifiedAttachmentTypeRegistry: UnifiedAttachmentTypeRegistry
): SavedObjectsUpdateResponse<InjectAttachmentAttributes> => {
  const soExtractor = getAttachmentSOExtractor(savedObject.attributes);
  const so = soExtractor.populateFieldsFromReferencesForPatch<InjectAttachmentAttributes>({
    dataBeforeRequest: updatedAttributes,
    dataReturnedFromRequest: savedObject,
  });

  /**
   *  We don't allow partial updates of attachments attributes.
   * Consumers will always get state of the attachment.
   */
  const injectedAttributes = injectReferencesIntoAttributes(
    so.attributes as AttachmentReferenceSourceAttributes,
    so.references ?? [],
    {
      persistableStateAttachmentTypeRegistry,
      unifiedAttachmentTypeRegistry,
    }
  );

  return {
    ...so,
    attributes: { ...so.attributes, ...injectedAttributes },
  } as SavedObjectsUpdateResponse<InjectAttachmentAttributes>;
};

interface ExtractionResults {
  attributes: AttachmentAttributesV2;
  references: SavedObjectReference[];
  didDeleteOperation: boolean;
}

export const extractAttachmentSORefsFromAttributes = (
  attributes: AttachmentAttributesV2 | AttachmentPatchAttributesV2,
  references: SavedObjectReference[],
  persistableStateAttachmentTypeRegistry: PersistableStateAttachmentTypeRegistry,
  unifiedAttachmentTypeRegistry: UnifiedAttachmentTypeRegistry
): ExtractionResults => {
  const soExtractor = getAttachmentSOExtractor(attributes);

  const {
    transformedFields,
    references: refsWithExternalRefId,
    didDeleteOperation,
  } = soExtractor.extractFieldsToReferences<AttachmentAttributesV2>({
    data: attributes,
    existingReferences: references,
  });

  const { attributes: extractedAttributes, references: extractedReferences } =
    extractReferencesFromAttributes(transformedFields, {
      persistableStateAttachmentTypeRegistry,
      unifiedAttachmentTypeRegistry,
    });

  return {
    attributes: { ...transformedFields, ...extractedAttributes },
    references: getUniqueReferences([...refsWithExternalRefId, ...extractedReferences]),
    didDeleteOperation,
  };
};

export const getUniqueReferences = (references: SavedObjectReference[]): SavedObjectReference[] =>
  uniqWith(references, isEqual);
