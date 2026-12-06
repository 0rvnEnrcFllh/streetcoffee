import { useEffect, useState } from 'react';
import type { OutletSettings } from '../shared/types';

interface ClosingWarningState {
  show: boolean;
  minutesUntilClose: number | null;
  dismiss: () => void;
}

export function useClosingWarning(settings: OutletSettings): ClosingWarningState {
  const [show, setShow] = useState(false);
  const [minutesUntilClose, setMinutesUntilClose] = useState<number | null>(null);
  const [dismissedUntil, setDismissedUntil] = useState<number>(0);

  useEffect(() => {
    if (!settings.isOpen || !settings.openHours) {
      setShow(false);
      setMinutesUntilClose(null);
      return;
    }

    // Parse openHours format "HH:MM-HH:MM" or "HH:MM - HH:MM"
    const match = settings.openHours.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
    if (!match) {
      setShow(false);
      setMinutesUntilClose(null);
      return;
    }

    const closeHour = parseInt(match[3], 10);
    const closeMinute = parseInt(match[4], 10);

    const now = new Date();
    const closeTime = new Date();
    closeTime.setHours(closeHour, closeMinute, 0, 0);

    // If close time is earlier than now, assume next day (shouldn't happen for same-day)
    if (closeTime <= now) {
      closeTime.setDate(closeTime.getDate() + 1);
    }

    const diffMs = closeTime.getTime() - now.getTime();
    const diffMinutes = Math.floor(diffMs / 60000);

    setMinutesUntilClose(diffMinutes);

    // Show warning when within 30 minutes of closing
    const shouldShow = diffMinutes > 0 && diffMinutes <= 30 && Date.now() > dismissedUntil;
    setShow(shouldShow);

    // Check every minute
    const interval = setInterval(() => {
      const now2 = new Date();
      const closeTime2 = new Date();
      closeTime2.setHours(closeHour, closeMinute, 0, 0);
      if (closeTime2 <= now2) closeTime2.setDate(closeTime2.getDate() + 1);

      const diffMs2 = closeTime2.getTime() - now2.getTime();
      const diffMinutes2 = Math.floor(diffMs2 / 60000);
      setMinutesUntilClose(diffMinutes2);

      const shouldShow2 = diffMinutes2 > 0 && diffMinutes2 <= 30 && Date.now() > dismissedUntil;
      setShow(shouldShow2);
    }, 60000);

    return () => clearInterval(interval);
  }, [settings.isOpen, settings.openHours, dismissedUntil]);

  const dismiss = () => {
    // Dismiss for 5 minutes
    setDismissedUntil(Date.now() + 5 * 60 * 1000);
    setShow(false);
  };

  return { show, minutesUntilClose, dismiss };
}