/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import React, { useCallback, useMemo } from 'react';
import { EuiAvatar, EuiLink, EuiMarkdownFormat } from '@elastic/eui';
import classNames from 'classnames';
import { useNavigation } from '@kbn/security-solution-navigation/src/navigation';
import type {
  UnifiedValueAttachmentType,
  UnifiedValueAttachmentViewProps,
} from '@kbn/cases-plugin/public';
import { ISOLATED_HOST, RELEASED_HOST, OTHER_ENDPOINTS } from '../../pages/translations';
import { getEndpointDetailsPath } from '../../../management/common/routing';

const ENDPOINT_ACTION_ATTACHMENT_TYPE_ID = 'endpointAction' as const;

interface EndpointActionData {
  content: string;
  action: {
    type: string;
    targets: Array<{ endpointId: string; hostname: string; agentType?: string }>;
  };
}

interface EndpointActionEventProps {
  type: string;
  targets: EndpointActionData['action']['targets'];
  attachmentId: string;
}

const EndpointActionEvent: React.FC<EndpointActionEventProps> = ({
  type,
  targets,
  attachmentId,
}) => {
  const { getAppUrl, navigateTo } = useNavigation();

  const endpointDetailsHref = getAppUrl({
    path: getEndpointDetailsPath({
      name: 'endpointActivityLog',
      selected_endpoint: targets[0]?.endpointId ?? '',
    }),
  });
  const hostsDetailsHref = getAppUrl({
    path: `/hosts/name/${targets[0]?.hostname ?? ''}`,
  });

  const actionText = useMemo(() => {
    return type === 'isolate' ? `${ISOLATED_HOST} ` : `${RELEASED_HOST} `;
  }, [type]);

  const agentType = targets[0]?.agentType ?? 'endpoint';
  const linkHref = useMemo(
    () => (agentType === 'endpoint' ? endpointDetailsHref : hostsDetailsHref),
    [agentType, endpointDetailsHref, hostsDetailsHref]
  );

  const onLinkClick = useCallback(
    (ev: React.MouseEvent<HTMLAnchorElement>) => {
      ev.preventDefault();
      return navigateTo({ url: linkHref });
    },
    [navigateTo, linkHref]
  );

  if (targets.length === 0) {
    return <>{actionText}</>;
  }

  return (
    <>
      {actionText}
      {/* eslint-disable-next-line @elastic/eui/href-or-on-click */}
      <EuiLink
        onClick={onLinkClick}
        href={linkHref}
        data-test-subj={`actions-link-${targets[0].endpointId}`}
      >
        {targets[0].hostname}
      </EuiLink>
      {targets.length > 1 && OTHER_ENDPOINTS(targets.length - 1)}
    </>
  );
};

const EndpointActionCommentContent: React.FC<UnifiedValueAttachmentViewProps> = (props) => {
  const data = props.data as unknown as EndpointActionData;
  const content = data?.content ?? '';
  return content ? <EuiMarkdownFormat textSize="s">{content}</EuiMarkdownFormat> : null;
};

export const getEndpointActionType = (): UnifiedValueAttachmentType => ({
  id: ENDPOINT_ACTION_ATTACHMENT_TYPE_ID,
  displayName: 'Endpoint action',
  icon: 'lock',
  getAttachmentViewObject: (props: UnifiedValueAttachmentViewProps) => {
    const data = props.data as unknown as EndpointActionData;
    const actionIconName = data.action?.type === 'isolate' ? 'lock' : 'lockOpen';
    const content = data.content ?? '';
    const action = data.action ?? { type: 'isolate', targets: [] };
    const targets = action.targets ?? [];

    return {
      event: (
        <EndpointActionEvent
          type={action.type}
          targets={targets}
          attachmentId={props.attachmentId}
        />
      ),
      timelineAvatar: (
        <EuiAvatar
          name="endpoint"
          color="subdued"
          iconType={actionIconName}
          aria-label={actionIconName}
        />
      ),
      className: classNames('comment-action', {
        'empty-comment': content.trim().length === 0,
      }),
      'data-test-subj': 'endpoint-action',
      children:
        content.trim().length > 0
          ? React.lazy(
              async () =>
                ({ default: EndpointActionCommentContent } as {
                  default: React.FC<UnifiedValueAttachmentViewProps>;
                })
            )
          : undefined,
    };
  },
});
