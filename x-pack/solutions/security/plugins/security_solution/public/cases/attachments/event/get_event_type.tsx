/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import React, { useCallback } from 'react';
import { EuiAvatar, EuiToolTip, EuiButtonIcon } from '@elastic/eui';
import { i18n } from '@kbn/i18n';
import type { UnifiedReferenceAttachmentType } from '@kbn/cases-plugin/public';
import {
  AttachmentActionType,
  useCaseViewNavigation,
  useCaseViewParams,
} from '@kbn/cases-plugin/public';
import { CASE_VIEW_PAGE_TABS } from '@kbn/cases-plugin/common';

const EVENT_ATTACHMENT_TYPE_ID = 'securityEvent' as const;

const EVENT_COMMENT_LABEL_TITLE = i18n.translate(
  'xpack.securitySolution.cases.eventAttachment.eventCommentLabelTitle',
  {
    defaultMessage: 'added an event',
  }
);

const SHOW_EVENT_TOOLTIP = i18n.translate(
  'xpack.securitySolution.cases.eventAttachment.showEventTooltip',
  {
    defaultMessage: 'Show event details',
  }
);

const ShowEventButton: React.FC<{
  id: string;
  eventId: string;
  index: string;
  onShowEventDetails?: (eventId: string, index: string) => void;
}> = ({ id, eventId, index, onShowEventDetails }) => {
  const { navigateToCaseView } = useCaseViewNavigation();
  const { detailName } = useCaseViewParams();

  const onClick = useCallback(() => {
    if (onShowEventDetails) {
      onShowEventDetails(eventId, index);
    } else {
      navigateToCaseView({ detailName, tabId: CASE_VIEW_PAGE_TABS.EVENTS });
    }
  }, [eventId, detailName, index, navigateToCaseView, onShowEventDetails]);

  return (
    <EuiToolTip position="top" content={<p>{SHOW_EVENT_TOOLTIP}</p>}>
      <EuiButtonIcon
        aria-label={SHOW_EVENT_TOOLTIP}
        data-test-subj={`comment-action-show-event-${id}`}
        onClick={onClick}
        iconType="arrowRight"
        id={`${id}-show-event`}
      />
    </EuiToolTip>
  );
};

export const getEventType = (): UnifiedReferenceAttachmentType => ({
  id: EVENT_ATTACHMENT_TYPE_ID,
  displayName: 'Event',
  icon: 'bell',
  getAttachmentViewObject: (props) => {
    const eventId = props.attachmentId;
    const index = props.metadata?.index ?? '';

    return {
      event: <span data-test-subj="single-event-user-action">{EVENT_COMMENT_LABEL_TITLE}</span>,
      timelineAvatar: <EuiAvatar name="event" color="subdued" iconType="bell" aria-label="event" />,
      getActions: (actionProps) => {
        const actions = [];
        if (eventId && index) {
          const onShowEventDetails = (
            actionProps as { onShowEventDetails?: (a: string, b: string) => void }
          ).onShowEventDetails;
          actions.push({
            type: AttachmentActionType.CUSTOM as const,
            isPrimary: true,
            render: () => (
              <ShowEventButton
                id={actionProps.attachmentId}
                eventId={eventId}
                index={index as string}
                onShowEventDetails={onShowEventDetails}
              />
            ),
          });
        }
        return actions;
      },
    };
  },
});
