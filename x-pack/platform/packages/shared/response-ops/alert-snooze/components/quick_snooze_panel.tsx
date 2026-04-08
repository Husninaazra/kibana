/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import React, { useState, useCallback, useMemo } from 'react';
import moment from 'moment';
import { EuiButton, EuiButtonGroup, EuiHorizontalRule, EuiSpacer, EuiText } from '@elastic/eui';
import type { SnoozeUnit, QuickDurationId, CustomDurationState } from './types';
import { SNOOZE_DATE_DISPLAY_FORMAT, SNOOZE_UNIT_OPTIONS } from './constants';
import * as i18n from './translations';
import { SnoozeDurationPicker } from './snooze_duration_picker';

export type {
  SnoozeUnit,
  QuickDurationId,
  CustomSnoozeMode,
  SnoozePanelTab,
  CustomDurationState,
} from './types';

export interface QuickSnoozePanelProps {
  /**
   * Called with the ISO end date when snoozing, or null for indefinite snooze.
   */
  onSnooze: (endDate: string | null) => void;
  isLoading?: boolean;
}

// Character class built from SNOOZE_UNIT_OPTIONS so unit values have a single source of truth.
const DURATION_ID_REGEX = new RegExp(
  `^(?<value>\\d+)(?<unit>[${SNOOZE_UNIT_OPTIONS.map((o) => o.value).join('')}])$`
);

const SNOOZE_PRESET_OPTIONS: Array<{ id: QuickDurationId; label: string }> = [
  { id: 'indefinitely', label: i18n.DURATION_INDEFINITELY },
  { id: '1h', label: '1h' },
  { id: '8h', label: '8h' },
  { id: '24h', label: '24h' },
  { id: 'custom', label: i18n.DURATION_CUSTOM },
];

export const QuickSnoozePanel = ({ onSnooze, isLoading = false }: QuickSnoozePanelProps) => {
  const [selectedDuration, setSelectedDuration] = useState<QuickDurationId>('indefinitely');
  const [customDuration, setCustomDuration] = useState<CustomDurationState>({
    mode: 'duration',
    value: 1,
    unit: 'h',
    dateTime: null,
  });

  const snoozeEndDate = useMemo<string | null>(() => {
    if (selectedDuration === 'indefinitely') return null;

    if (selectedDuration === 'custom') {
      if (customDuration.mode === 'datetime') {
        return customDuration.dateTime ? customDuration.dateTime.toISOString() : null;
      }
      if (customDuration.value < 1) return null;
      return moment().add(customDuration.value, customDuration.unit).toISOString();
    }

    const { value, unit } = selectedDuration.match(DURATION_ID_REGEX)?.groups ?? {};
    return value && unit
      ? moment()
          .add(Number(value), unit as SnoozeUnit)
          .toISOString()
      : null;
  }, [selectedDuration, customDuration]);

  const isPastDateTime =
    customDuration.dateTime !== null && customDuration.dateTime.isBefore(moment());
  const isCustomDurationInvalid =
    selectedDuration === 'custom' &&
    customDuration.mode === 'duration' &&
    (customDuration.value < 1 || !Number.isInteger(customDuration.value));
  const isSnoozeDisabled =
    selectedDuration === 'custom' &&
    ((customDuration.mode === 'duration' && isCustomDurationInvalid) ||
      (customDuration.mode === 'datetime' && (customDuration.dateTime === null || isPastDateTime)));

  const onClickSnooze = useCallback(async () => {
    onSnooze(snoozeEndDate);
  }, [onSnooze, snoozeEndDate]);

  const previewText = isCustomDurationInvalid
    ? null
    : snoozeEndDate === null
    ? selectedDuration === 'indefinitely'
      ? i18n.INDEFINITELY_MESSAGE
      : null
    : i18n.getUnsnoozeOnDateMessage(moment(snoozeEndDate).format(SNOOZE_DATE_DISPLAY_FORMAT));

  return (
    <>
      <EuiText size="s">
        <p>{i18n.DURATION_QUESTION}</p>
      </EuiText>
      <EuiSpacer size="s" />
      <EuiButtonGroup
        legend={i18n.DURATION_LEGEND}
        options={SNOOZE_PRESET_OPTIONS}
        idSelected={selectedDuration}
        onChange={(id) => setSelectedDuration(id as QuickDurationId)}
        buttonSize="m"
        isFullWidth
        data-test-subj="quickSnoozeDurationOptions"
      />

      {selectedDuration === 'custom' && (
        <>
          <EuiSpacer size="s" />
          <SnoozeDurationPicker
            value={customDuration}
            onChange={(update) => setCustomDuration((prev) => ({ ...prev, ...update }))}
            isDurationInvalid={isCustomDurationInvalid}
            isDateTimeInvalid={isPastDateTime}
          />
        </>
      )}

      <EuiHorizontalRule margin="m" />

      {previewText !== null && (
        <EuiText size="s" data-test-subj="quickSnoozeUnsnoozeTime">
          <p>{previewText}</p>
        </EuiText>
      )}

      <EuiSpacer size="m" />

      <EuiButton
        fill
        fullWidth
        iconType="bellSlash"
        isLoading={isLoading}
        isDisabled={isSnoozeDisabled}
        onClick={onClickSnooze}
        data-test-subj="quickSnoozeApplyButton"
      >
        {i18n.SNOOZE_BUTTON}
      </EuiButton>
    </>
  );
};
