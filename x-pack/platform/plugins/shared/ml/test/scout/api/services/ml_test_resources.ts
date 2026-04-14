/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { KbnClient, ScoutLogger } from '@kbn/scout';

export interface MlTestResourcesService {
  setKibanaTimeZoneToUTC: () => Promise<void>;
  resetKibanaTimeZone: () => Promise<void>;
  createDataViewIfNeeded: (
    title: string,
    timeFieldName?: string,
    space?: string
  ) => Promise<string>;
  deleteDataViewByTitle: (title: string, space?: string) => Promise<void>;
}

export const getMlTestResourcesService = ({
  kbnClient,
  log,
}: {
  kbnClient: KbnClient;
  log: ScoutLogger;
}): MlTestResourcesService => {
  const withSpace = (path: string, space?: string) => (space ? `/s/${space}${path}` : path);

  return {
    async setKibanaTimeZoneToUTC() {
      log.debug('[mlTestResources] Setting timezone to UTC');
      await kbnClient.uiSettings.update({ 'dateFormat:tz': 'UTC' });
    },

    async resetKibanaTimeZone() {
      log.debug('[mlTestResources] Resetting timezone');
      await kbnClient.uiSettings.unset('dateFormat:tz');
    },

    async createDataViewIfNeeded(title, timeFieldName?, space?) {
      const listResp = await kbnClient.request<{
        data_view: Array<{ id: string; title: string }>;
      }>({
        method: 'GET',
        path: withSpace('/api/data_views', space),
      });
      const existing = listResp.data.data_view?.find((dv) => dv.title === title);
      if (existing) {
        log.debug(`[mlTestResources] Data view already exists: ${title} (id: ${existing.id})`);
        return existing.id;
      }

      log.debug(`[mlTestResources] Creating data view: ${title}`);
      const createResp = await kbnClient.request<{ data_view: { id: string } }>({
        method: 'POST',
        path: withSpace('/api/data_views/data_view', space),
        body: { data_view: { title, ...(timeFieldName ? { timeFieldName } : {}) } },
      });
      return createResp.data.data_view.id;
    },

    async deleteDataViewByTitle(title, space?) {
      const listResp = await kbnClient.request<{
        data_view: Array<{ id: string; title: string }>;
      }>({
        method: 'GET',
        path: withSpace('/api/data_views', space),
      });
      const dv = listResp.data.data_view?.find((d) => d.title === title);
      if (!dv) {
        log.debug(`[mlTestResources] Data view not found, skipping delete: ${title}`);
        return;
      }
      log.debug(`[mlTestResources] Deleting data view: ${title} (id: ${dv.id})`);
      await kbnClient.request({
        method: 'DELETE',
        path: withSpace(`/api/data_views/data_view/${dv.id}`, space),
        ignoreErrors: [404],
      });
    },
  };
};
