/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import React, { useMemo } from 'react';
import { EuiFlexItem } from '@elastic/eui';
import { css } from '@emotion/react';

import { type CaseUI } from '../../../../common';
import type { CaseViewProps } from '../types';

import { EVENT_ATTACHMENT_TYPE } from '../../../../common/constants/attachments';
import { AttachmentType, type EventAttachment } from '../../../../common/types/domain';
import { isUnifiedReferenceAttachmentRequest } from '../../../../common/utils/attachments';

interface CaseViewEventsProps {
  caseData: CaseUI;
  renderEventsTable: CaseViewProps['renderEventsTable'];
}

const toEventItem = (
  attachment: { type: string } & (
    | { eventId: string | string[]; index?: string | string[] }
    | { attachmentId: string; metadata?: { index?: string } }
  )
): Array<{ eventId: string; index: string }> => {
  if (isUnifiedReferenceAttachmentRequest(attachment)) {
    const unified = attachment as { attachmentId: string; metadata?: { index?: string } };
    return [
      {
        eventId: unified.attachmentId,
        index: unified.metadata?.index ?? '',
      },
    ];
  }
  const legacy = attachment as EventAttachment;
  const eventIds = Array.isArray(legacy.eventId) ? legacy.eventId : [legacy.eventId];
  const indices = Array.isArray(legacy.index) ? legacy.index : [legacy.index];
  return eventIds.map((eventId, i) => ({
    eventId,
    index: indices[i] ?? '',
  }));
};

export const CaseViewEvents = ({
  caseData,
  renderEventsTable: EventsTable,
}: CaseViewEventsProps) => {
  const events = useMemo(
    () =>
      caseData.comments
        .filter(
          (comment) =>
            comment.type === AttachmentType.event || comment.type === EVENT_ATTACHMENT_TYPE
        )
        .flatMap((attachment) => toEventItem(attachment as EventAttachment)),
    [caseData.comments]
  );

  if (!EventsTable) {
    throw new Error('renderEventsTable has not been specified during case plugin init');
  }

  return (
    <EuiFlexItem
      css={css`
        width: 100%;
      `}
      data-test-subj="case-view-events"
    >
      <EventsTable events={events} />
    </EuiFlexItem>
  );
};
CaseViewEvents.displayName = 'CaseViewEvents';
