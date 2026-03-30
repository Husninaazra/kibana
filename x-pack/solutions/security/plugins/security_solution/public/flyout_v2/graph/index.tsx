/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import React, { memo } from 'react';
import { css } from '@emotion/react';
import { EuiLoadingSpinner } from '@elastic/eui';
import type { Filter, Query, TimeRange } from '@kbn/es-query';
import type { DataTableRecord } from '@kbn/discover-utils';
import type { NodeViewModel } from '@kbn/cloud-security-posture-graph';
import { PREFIX } from '../../flyout/shared/test_ids';
import { PageScope } from '../../data_view_manager/constants';
import { useDataView } from '../../data_view_manager/hooks/use_data_view';
import { useGetScopedSourcererDataView } from '../../sourcerer/components/use_get_sourcerer_data_view';
import { useIsExperimentalFeatureEnabled } from '../../common/hooks/use_experimental_features';
import { useGraphPreview } from '../document/hooks/use_graph_preview';

export const GRAPH_VISUALIZATION_TEST_ID = `${PREFIX}GraphVisualization` as const;

const GraphInvestigationLazy = React.lazy(() =>
  import('@kbn/cloud-security-posture-graph').then((module) => ({
    default: module.GraphInvestigation,
  }))
);

export interface GraphVisualizationProps {
  /**
   * Document record used to render the graph visualization
   */
  hit: DataTableRecord;
  /**
   * Scope ID for graph queries and preview panels
   */
  scopeId: string;
  /**
   * Callback when the user clicks on a network node to open a network preview
   */
  onOpenNetwork: (ip: string, scopeId: string) => void;
  /**
   * Callback when the user clicks on an event/entity node to open a preview
   */
  onOpenEvent: (node: NodeViewModel) => void;
  /**
   * Callback when the user clicks "Investigate in timeline" in the graph
   */
  onInvestigateInTimeline: (
    query: Query | undefined,
    filters: Filter[],
    timeRange: TimeRange
  ) => void;
}

/**
 * Graph visualization view displayed in the graph tools flyout
 */
export const GraphVisualization = memo(
  ({ hit, scopeId, onOpenNetwork, onOpenEvent, onInvestigateInTimeline }: GraphVisualizationProps) => {
    const oldDataView = useGetScopedSourcererDataView({
      sourcererScope: PageScope.default,
    });

    const { dataView: experimentalDataView } = useDataView(PageScope.default);
    const newDataViewPickerEnabled = useIsExperimentalFeatureEnabled('newDataViewPickerEnabled');

    const dataView = newDataViewPickerEnabled ? experimentalDataView : oldDataView;

    const { eventIds, timestamp = new Date().toISOString(), isAlert } = useGraphPreview({ hit });

    const originEventIds = eventIds.map((id) => ({ id, isAlert }));

    return (
      <div
        data-test-subj={GRAPH_VISUALIZATION_TEST_ID}
        css={css`
          height: calc(100vh - 250px);
          min-height: 400px;
          width: 100%;
        `}
      >
        {dataView && (
          <React.Suspense fallback={<EuiLoadingSpinner />}>
            <GraphInvestigationLazy
              scopeId={scopeId}
              initialState={{
                dataView,
                originEventIds,
                timeRange: {
                  from: `${timestamp}||-30m`,
                  to: `${timestamp}||+30m`,
                },
              }}
              showInvestigateInTimeline={true}
              showToggleSearch={true}
              onInvestigateInTimeline={onInvestigateInTimeline}
              onOpenEventPreview={onOpenEvent}
              onOpenNetworkPreview={onOpenNetwork}
            />
          </React.Suspense>
        )}
      </div>
    );
  }
);

GraphVisualization.displayName = 'GraphVisualization';
