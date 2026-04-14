/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { DashboardAttachment } from '@kbn/dashboard-agent-common/types';

// sync with the first attachment linked to the current saved object or the first unsaved attachment
export const selectDashboardAttachmentForSync = ({
  attachments,
  currentSavedObjectId,
}: {
  attachments: DashboardAttachment[] | undefined;
  currentSavedObjectId: string | undefined;
}): DashboardAttachment | undefined => {
  return attachments
    ? attachments.find(({ origin }) => origin === currentSavedObjectId) ??
        attachments.find(({ origin }) => origin === undefined) ??
        attachments.at(0)
    : undefined;
};
