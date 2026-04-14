/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { Observable } from 'rxjs';
import { getLatestVersion } from '@kbn/agent-builder-common/attachments';
import type { AgentBuilderPluginStart } from '@kbn/agent-builder-plugin/public';
import type { DashboardApi } from '@kbn/dashboard-plugin/public';
import type { DashboardAttachment } from '@kbn/dashboard-agent-common/types';
import {
  isDashboardAttachment,
  dashboardStateToAttachmentData,
  DASHBOARD_ATTACHMENT_TYPE,
} from '@kbn/dashboard-agent-common';
import { v4 as uuidv4 } from 'uuid';
import { createAgentLiveUpdatesSubscription } from './agent_live_updates_subscription';
import { createManualChangesSubscription } from './manual_changes_subscription';
import { createOriginSyncSubscription } from './origin_sync_subscription';
import { selectDashboardAttachmentForSync } from './select_dashboard_attachment_for_sync';

export interface DashboardAppIntegrationParams {
  agentBuilder: AgentBuilderPluginStart;
  api: DashboardApi;
  checkSavedDashboardExist: (dashboardId: string) => Promise<boolean>;
}

// TODO: when should this be regenerated? when the attachment is added to the conversation?
const newStableId = uuidv4();

export const registerDashboardAppIntegration = ({
  agentBuilder,
  api,
  checkSavedDashboardExist,
}: DashboardAppIntegrationParams): (() => void) => {
  const currentConversationIdRef: { current: string | undefined } = { current: undefined };
  let dashboardAttachments: undefined | DashboardAttachment[];
  const getAttachments = (): undefined | DashboardAttachment[] => dashboardAttachments;

  const agentLiveUpdatesSubscription = createAgentLiveUpdatesSubscription({
    agentBuilder,
    api,
  });

  const originSyncSubscription = createOriginSyncSubscription({
    api,
    checkSavedDashboardExist,
    getAttachments,
    updateOrigin: (id: string, origin: string) =>
      currentConversationIdRef.current
        ? agentBuilder.updateAttachmentOrigin(currentConversationIdRef.current, id, origin)
        : undefined,
  });

  const manualChangesSubscription = createManualChangesSubscription({
    agentBuilder,
    api,
    getSyncAttachment: (currentSavedObjectId: string | undefined) =>
      selectDashboardAttachmentForSync({
        attachments: getAttachments(),
        currentSavedObjectId,
      }),
    newStableId,
  });

  const unsubscribeConversationChanges = agentBuilder.subscribeToConversationChanges(
    ({ id: conversationId, attachments }) => {
      currentConversationIdRef.current = conversationId;
      dashboardAttachments = attachments
        ?.filter(isDashboardAttachment)
        .flatMap((attachment): DashboardAttachment[] => {
          const latestVersionData = getLatestVersion(attachment)?.data;

          return latestVersionData
            ? [
                {
                  id: attachment.id,
                  type: attachment.type,
                  data: latestVersionData,
                  origin: attachment.origin,
                },
              ]
            : [];
        });
      // if the conversation id is new, attach it the dashboard attachment to the conversation immediately
      if (!conversationId) {
        const currentSavedObjectId = api.savedObjectId$.getValue();
        agentBuilder.addAttachment({
          id: newStableId,
          type: DASHBOARD_ATTACHMENT_TYPE,
          data: dashboardStateToAttachmentData(api.getSerializedState().attributes),
          origin: currentSavedObjectId,
        });
      }
    }
  );

  return () => {
    agentLiveUpdatesSubscription.unsubscribe();
    originSyncSubscription.unsubscribe();
    manualChangesSubscription.unsubscribe();
    unsubscribeConversationChanges();
  };
};

export const createDashboardAppIntegration$ = (
  params: DashboardAppIntegrationParams
  // this stream is meant to be subscribed to for the side effect of registering the integration, it doesn't emit any values and completes when the integration is unregistered
): Observable<never> => new Observable<never>(() => registerDashboardAppIntegration(params));
