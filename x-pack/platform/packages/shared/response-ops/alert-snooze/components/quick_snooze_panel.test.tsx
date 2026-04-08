/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { __IntlProvider as IntlProvider } from '@kbn/i18n-react';
import moment from 'moment';
import { QuickSnoozePanel } from './quick_snooze_panel';
import { SNOOZE_DATE_DISPLAY_FORMAT } from './constants';

const MOCKED_NOW = '2026-03-09T19:05:00.000Z';

jest.mock('moment', () => {
  const actual = jest.requireActual('moment');
  return Object.assign(
    (...args: unknown[]) => (args.length ? actual(...args) : actual(MOCKED_NOW)),
    actual,
    { tz: { guess: () => 'UTC' } }
  );
});

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <IntlProvider locale="en">{children}</IntlProvider>
);

describe('QuickSnoozePanel', () => {
  const onSnoozeMock = jest.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('duration options', () => {
    it('renders all preset duration options', () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      expect(screen.getByText('How long should this alert be snoozed?')).toBeInTheDocument();
      expect(screen.getByTestId('quickSnoozeDurationOptions')).toBeInTheDocument();
      expect(screen.getByText('Indefinitely')).toBeInTheDocument();
      expect(screen.getByText('1h')).toBeInTheDocument();
      expect(screen.getByText('8h')).toBeInTheDocument();
      expect(screen.getByText('24h')).toBeInTheDocument();
      expect(screen.getByText('Custom')).toBeInTheDocument();
    });

    it('shows indefinitely message when Indefinitely is selected (default)', () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      expect(screen.getByTestId('quickSnoozeUnsnoozeTime')).toHaveTextContent(
        'Alert will be snoozed indefinitely'
      );
    });

    it('shows unsnooze date when a preset duration is selected', () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      fireEvent.click(screen.getByText('1h'));

      const expectedDate = moment(MOCKED_NOW).add(1, 'h').format(SNOOZE_DATE_DISPLAY_FORMAT);
      expect(screen.getByTestId('quickSnoozeUnsnoozeTime')).toHaveTextContent(
        `Alert will unsnooze on ${expectedDate}`
      );
    });
  });

  describe('custom duration mode', () => {
    it('shows custom mode tabs when Custom is selected', () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      fireEvent.click(screen.getByText('Custom'));

      expect(screen.getByTestId('buttonGroupModeOptions')).toBeInTheDocument();
      expect(screen.getByText('Duration')).toBeInTheDocument();
      expect(screen.getByText('Date & time')).toBeInTheDocument();
    });

    it('shows duration inputs by default in custom mode', () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      fireEvent.click(screen.getByText('Custom'));

      expect(screen.getByTestId('durationInputs')).toBeInTheDocument();
      expect(screen.getByTestId('durationValue')).toBeInTheDocument();
      expect(screen.getByTestId('durationUnit')).toBeInTheDocument();
    });

    it('shows datetime picker when Date & time mode is selected', () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      fireEvent.click(screen.getByText('Custom'));
      fireEvent.click(screen.getByText('Date & time'));

      expect(screen.getByTestId('dateTimeInputs')).toBeInTheDocument();
      expect(screen.queryByTestId('durationInputs')).not.toBeInTheDocument();
    });

    it('shows a validation error, hides the preview, and disables the button when duration value is less than 1', () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      fireEvent.click(screen.getByText('Custom'));

      const input = screen.getByTestId('durationValue');
      fireEvent.change(input, { target: { value: '-1' } });

      expect(
        screen.getByText('Duration must be a whole number of at least 1.')
      ).toBeInTheDocument();
      expect(screen.queryByTestId('quickSnoozeUnsnoozeTime')).not.toBeInTheDocument();
      expect(screen.getByTestId('quickSnoozeApplyButton')).toBeDisabled();
    });

    it('initializes dateTime to 1 hour from now when switching to Date & time mode', () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      fireEvent.click(screen.getByText('Custom'));
      fireEvent.click(screen.getByText('Date & time'));
      const expectedDate = moment(MOCKED_NOW).add(1, 'h').format(SNOOZE_DATE_DISPLAY_FORMAT);

      expect(
        screen.queryByText('Cannot snooze an alert for a past date or time.')
      ).not.toBeInTheDocument();
      expect(screen.getByTestId('quickSnoozeUnsnoozeTime')).toHaveTextContent(
        `Alert will unsnooze on ${expectedDate}`
      );
      expect(screen.getByTestId('quickSnoozeApplyButton')).not.toBeDisabled();
    });

    it('clears the date, hides the preview, and disables the button when the clear button is clicked', () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      fireEvent.click(screen.getByText('Custom'));
      fireEvent.click(screen.getByText('Date & time'));

      fireEvent.click(screen.getByTestId('dateTimeClear'));

      expect(screen.queryByTestId('quickSnoozeUnsnoozeTime')).not.toBeInTheDocument();
      expect(screen.getByTestId('quickSnoozeApplyButton')).toBeDisabled();
    });

    it('preserves existing dateTime when switching back to Date & time mode', () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      fireEvent.click(screen.getByText('Custom'));
      fireEvent.click(screen.getByText('Date & time'));

      const expectedDate = moment(MOCKED_NOW).add(1, 'h').format(SNOOZE_DATE_DISPLAY_FORMAT);
      // Verify the auto-initialized dateTime produced a valid preview
      expect(screen.getByTestId('quickSnoozeUnsnoozeTime')).toHaveTextContent(
        `Alert will unsnooze on ${expectedDate}`
      );

      // Switch away and back — dateTime should not be re-initialized to null
      fireEvent.click(screen.getByText('Duration'));
      fireEvent.click(screen.getByText('Date & time'));

      // Preview is still present, confirming the dateTime was preserved
      expect(screen.getByTestId('quickSnoozeUnsnoozeTime')).toHaveTextContent(
        `Alert will unsnooze on ${expectedDate}`
      );
    });

    it('hides custom inputs when switching back to a preset', () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      fireEvent.click(screen.getByText('Custom'));
      expect(screen.getByTestId('buttonGroupModeOptions')).toBeInTheDocument();

      fireEvent.click(screen.getByText('8h'));
      expect(screen.queryByTestId('buttonGroupModeOptions')).not.toBeInTheDocument();
    });
  });

  describe('snooze action', () => {
    it('calls onSnooze with null when Indefinitely is selected', async () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      fireEvent.click(screen.getByTestId('quickSnoozeApplyButton'));

      await waitFor(() => {
        expect(onSnoozeMock).toHaveBeenCalledTimes(1);
        expect(onSnoozeMock).toHaveBeenCalledWith(null);
      });
    });

    it('calls onSnooze with an ISO date string when a preset duration is selected', async () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      fireEvent.click(screen.getByText('8h'));
      fireEvent.click(screen.getByTestId('quickSnoozeApplyButton'));

      await waitFor(() => {
        expect(onSnoozeMock).toHaveBeenCalledTimes(1);
        const endDate: string = onSnoozeMock.mock.calls[0][0];
        expect(endDate).toBe(moment(MOCKED_NOW).add(8, 'h').toISOString());
      });
    });

    it('calls onSnooze with an ISO date string when a custom duration is selected', async () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} />, { wrapper });

      fireEvent.click(screen.getByText('Custom'));
      fireEvent.click(screen.getByText('Duration'));
      fireEvent.change(screen.getByTestId('durationValue'), { target: { value: '2' } });
      fireEvent.change(screen.getByTestId('durationUnit'), { target: { value: 'w' } });
      fireEvent.click(screen.getByTestId('quickSnoozeApplyButton'));

      await waitFor(() => {
        expect(onSnoozeMock).toHaveBeenCalledTimes(1);
        const endDate: string = onSnoozeMock.mock.calls[0][0];
        expect(endDate).toBe(moment(MOCKED_NOW).add(2, 'w').toISOString());
      });
    });

    it('shows loading state on the snooze button when isLoading is true', () => {
      render(<QuickSnoozePanel onSnooze={onSnoozeMock} isLoading />, { wrapper });

      expect(screen.getByTestId('quickSnoozeApplyButton')).toBeDisabled();
    });
  });
});
