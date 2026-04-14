/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { RoleApiCredentials } from '@kbn/scout';
import { tags } from '@kbn/scout';
import { expect } from '@kbn/scout/api';
import { mlApiTest as apiTest, COMMON_HEADERS } from '../fixtures';

apiTest.describe('Scout API test suite example', { tag: tags.deploymentAgnostic }, () => {
  let viewerApiCredentials: RoleApiCredentials;

  apiTest.beforeAll(async ({ requestAuth }) => {
    viewerApiCredentials = await requestAuth.getApiKey('viewer');
  });

  apiTest('should complete a basic API flow', async ({ apiClient }) => {
    const response = await apiClient.get('api/status', {
      headers: {
        ...viewerApiCredentials.apiKeyHeader,
        ...COMMON_HEADERS,
      },
      responseType: 'json',
    });
    expect(response.statusCode).toBe(200);
  });
});
