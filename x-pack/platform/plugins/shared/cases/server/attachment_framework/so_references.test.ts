/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { AttachmentType, SECURITY_SOLUTION_OWNER } from '../../common';
import {
  createPersistableStateAttachmentTypeRegistryMock,
  createUnifiedAttachmentTypeRegistryMock,
  createUnifiedAttachmentTypeRegistryWithTestTypeMock,
  persistableStateAttachment,
  persistableStateAttachmentAttributes,
  unifiedTestValueAttachmentAttributes,
  unifiedTestValueAttachmentAttributesAfterExtract,
} from './mocks';
import {
  extractReferencesFromAttributes,
  extractPersistableStateReferences,
  extractUnifiedAttachmentReferences,
  injectReferencesIntoAttributes,
  injectPersistableReferences,
  injectUnifiedAttachmentReferences,
} from './so_references';

describe('Persistable state SO references', () => {
  const persistableStateAttachmentTypeRegistry = createPersistableStateAttachmentTypeRegistryMock();
  const unifiedAttachmentTypeRegistry = createUnifiedAttachmentTypeRegistryMock();
  const references = [
    {
      id: 'testRef',
      name: 'myTestReference',
      type: 'test-so',
    },
  ];

  describe('extractPersistableStateReferences', () => {
    it('extracts references from a persistable state attachment correctly', async () => {
      const res = extractPersistableStateReferences(persistableStateAttachment, {
        persistableStateAttachmentTypeRegistry,
        unifiedAttachmentTypeRegistry,
      });

      expect(res).toEqual({
        references,
        state: {
          owner: 'securitySolutionFixture',
          persistableStateAttachmentState: {
            foo: 'foo',
          },
          persistableStateAttachmentTypeId: '.test',
          type: 'persistableState',
        },
      });
    });

    it('returns the same state if the attachment is not register in the registry', async () => {
      const res = extractPersistableStateReferences(
        { ...persistableStateAttachment, persistableStateAttachmentTypeId: 'not-exists' },
        {
          persistableStateAttachmentTypeRegistry,
          unifiedAttachmentTypeRegistry,
        }
      );

      expect(res).toEqual({
        references: [],
        state: {
          owner: 'securitySolutionFixture',
          persistableStateAttachmentState: {
            foo: 'foo',
            injectedId: 'testRef',
          },
          persistableStateAttachmentTypeId: 'not-exists',
          type: 'persistableState',
        },
      });
    });
  });

  describe('injectPersistableReferences', () => {
    it('inject references to a persistable state attachment correctly', async () => {
      const res = injectPersistableReferences(
        { state: persistableStateAttachment, references },
        {
          persistableStateAttachmentTypeRegistry,
          unifiedAttachmentTypeRegistry,
        }
      );

      expect(res).toEqual({
        owner: 'securitySolutionFixture',
        persistableStateAttachmentState: {
          foo: 'foo',
          injectedId: 'testRef',
        },
        persistableStateAttachmentTypeId: '.test',
        type: 'persistableState',
      });
    });

    it('returns the same state if the attachment is not registered in the registry', async () => {
      const res = injectPersistableReferences(
        {
          state: {
            ...persistableStateAttachment,
            persistableStateAttachmentState: { foo: 'foo' },
            persistableStateAttachmentTypeId: 'not-exists',
          },
          references,
        },
        {
          persistableStateAttachmentTypeRegistry,
          unifiedAttachmentTypeRegistry,
        }
      );

      expect(res).toEqual({
        owner: 'securitySolutionFixture',
        persistableStateAttachmentState: {
          foo: 'foo',
        },
        persistableStateAttachmentTypeId: 'not-exists',
        type: 'persistableState',
      });
    });
  });

  describe('extractUnifiedAttachmentReferences', () => {
    it('extracts references when the unified type is registered', () => {
      const registryWithTestType = createUnifiedAttachmentTypeRegistryWithTestTypeMock();
      const res = extractUnifiedAttachmentReferences(unifiedTestValueAttachmentAttributes, {
        persistableStateAttachmentTypeRegistry,
        unifiedAttachmentTypeRegistry: registryWithTestType,
      });

      expect(res).toEqual({
        state: unifiedTestValueAttachmentAttributesAfterExtract,
        references: [
          {
            id: 'unified-extract-ref-id',
            name: 'unifiedTestRef',
            type: 'unified-test-so',
          },
        ],
      });
    });

    it('returns empty references when the unified type is not registered', () => {
      const res = extractUnifiedAttachmentReferences(unifiedTestValueAttachmentAttributes, {
        persistableStateAttachmentTypeRegistry,
        unifiedAttachmentTypeRegistry,
      });

      expect(res).toEqual({
        state: unifiedTestValueAttachmentAttributes,
        references: [],
      });
    });
  });

  describe('injectUnifiedAttachmentReferences', () => {
    it('injects references when the unified type is registered', () => {
      const registryWithTestType = createUnifiedAttachmentTypeRegistryWithTestTypeMock();
      const res = injectUnifiedAttachmentReferences(
        {
          state: unifiedTestValueAttachmentAttributesAfterExtract,
          references: [
            {
              id: 'injected-from-so',
              name: 'unifiedTestRef',
              type: 'unified-test-so',
            },
          ],
        },
        {
          persistableStateAttachmentTypeRegistry,
          unifiedAttachmentTypeRegistry: registryWithTestType,
        }
      );

      expect(res).toEqual({
        ...unifiedTestValueAttachmentAttributesAfterExtract,
        data: {
          ...unifiedTestValueAttachmentAttributesAfterExtract.data,
          unifiedInjectedId: 'injected-from-so',
        },
      });
    });
  });

  describe('extractReferencesFromAttributes', () => {
    it('extracts references from a persistable state attachment correctly', async () => {
      const res = extractReferencesFromAttributes(persistableStateAttachmentAttributes, {
        persistableStateAttachmentTypeRegistry,
        unifiedAttachmentTypeRegistry,
      });

      expect(res).toEqual({
        references: [
          {
            id: 'testRef',
            name: 'myTestReference',
            type: 'test-so',
          },
        ],
        attributes: {
          ...persistableStateAttachmentAttributes,
          persistableStateAttachmentState: {
            foo: 'foo',
          },
        },
      });
    });

    it('does not extract references for other attachments', async () => {
      const comment = {
        comment: 'a comment',
        type: AttachmentType.user as const,
        owner: SECURITY_SOLUTION_OWNER,
      };

      const res = extractReferencesFromAttributes(comment, {
        persistableStateAttachmentTypeRegistry,
        unifiedAttachmentTypeRegistry,
      });

      expect(res).toEqual({
        references: [],
        attributes: comment,
      });
    });

    it('extracts unified attachment references when the type is registered', () => {
      const registryWithTestType = createUnifiedAttachmentTypeRegistryWithTestTypeMock();
      const res = extractReferencesFromAttributes(unifiedTestValueAttachmentAttributes, {
        persistableStateAttachmentTypeRegistry,
        unifiedAttachmentTypeRegistry: registryWithTestType,
      });

      expect(res).toEqual({
        references: [
          {
            id: 'unified-extract-ref-id',
            name: 'unifiedTestRef',
            type: 'unified-test-so',
          },
        ],
        attributes: unifiedTestValueAttachmentAttributesAfterExtract,
      });
    });
  });

  describe('injectReferencesIntoAttributes', () => {
    it('injects references to a persistable state attachment correctly', async () => {
      const res = injectReferencesIntoAttributes(persistableStateAttachmentAttributes, references, {
        persistableStateAttachmentTypeRegistry,
        unifiedAttachmentTypeRegistry,
      });

      expect(res).toEqual({
        ...persistableStateAttachmentAttributes,
        persistableStateAttachmentState: {
          foo: 'foo',
          injectedId: 'testRef',
        },
      });
    });

    it('does not inject references for other attachments', async () => {
      const comment = {
        comment: 'a comment',
        type: AttachmentType.user as const,
        owner: SECURITY_SOLUTION_OWNER,
      };

      const res = injectReferencesIntoAttributes(comment, references, {
        persistableStateAttachmentTypeRegistry,
        unifiedAttachmentTypeRegistry,
      });

      expect(res).toEqual(comment);
    });

    it('injects unified attachment references when the type is registered', () => {
      const registryWithTestType = createUnifiedAttachmentTypeRegistryWithTestTypeMock();
      const res = injectReferencesIntoAttributes(
        unifiedTestValueAttachmentAttributesAfterExtract,
        [
          {
            id: 'injected-from-so',
            name: 'unifiedTestRef',
            type: 'unified-test-so',
          },
        ],
        {
          persistableStateAttachmentTypeRegistry,
          unifiedAttachmentTypeRegistry: registryWithTestType,
        }
      );

      expect(res).toEqual({
        ...unifiedTestValueAttachmentAttributesAfterExtract,
        data: {
          ...unifiedTestValueAttachmentAttributesAfterExtract.data,
          unifiedInjectedId: 'injected-from-so',
        },
      });
    });
  });
});
