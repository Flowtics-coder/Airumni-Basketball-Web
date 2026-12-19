import { useEffect, useState } from 'react';

/**
 * Timestamp-accurate Match Clock & Shot Clock Hook (`useMatchTimer.js`)
 *
 * CRITICAL:
 * Remaining clock time is ALWAYS computed from `Date.now() - startedAt + elapsedMsAtPause`,
 * never via decrementing state inside `setInterval`. This guarantees zero drift when
 * a mobile phone screen locks or the browser tab moves to the background.
 */
export function formatClockMs(ms) {
  const clamped = Math.max(0, ms);
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;

  if (mins === 0 && clamped < 60000 && clamped > 0) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `00:${String(secs).padStart(2, '0')}.${tenths}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function useMatchTimer(timerConfig, timerState) {
  const [nowTs, setNowTs] = useState(() => Date.now());

  const isRunning = Boolean(timerState?.isRunning);
  const isShotRunning = Boolean(timerState?.isShotClockRunning);

  useEffect(() => {
    const handleVisibility = () => setNowTs(Date.now());
    document.addEventListener('visibilitychange', handleVisibility);

    if (!isRunning && !isShotRunning) {
      setNowTs(Date.now());
      return () => document.removeEventListener('visibilitychange', handleVisibility);
    }

    const id = setInterval(() => {
      setNowTs(Date.now());
    }, 100);

    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isRunning, isShotRunning, timerState?.startedAt, timerState?.shotClockStartedAt]);

  const periodDurationMs = Number(timerConfig?.periodDurationSec || 600) * 1000;
  const baseElapsed = Number(timerState?.elapsedMsAtPause || 0);
  const liveDelta =
    isRunning && timerState?.startedAt
      ? Math.max(0, nowTs - new Date(timerState.startedAt).getTime())
      : 0;
  const elapsedMs = baseElapsed + liveDelta;
  const remainingMs = Math.max(0, periodDurationMs - elapsedMs);

  const shotDurationMs = timerConfig?.shotClockSec
    ? Number(timerConfig.shotClockSec) * 1000
    : null;
  const shotBase = Number(timerState?.shotClockElapsedMsAtPause || 0);
  const shotDelta =
    isShotRunning && timerState?.shotClockStartedAt
      ? Math.max(0, nowTs - new Date(timerState.shotClockStartedAt).getTime())
      : 0;
  const shotRemainingMs =
    shotDurationMs !== null ? Math.max(0, shotDurationMs - (shotBase + shotDelta)) : null;

  return {
    elapsedMs,
    remainingMs,
    formattedClock: formatClockMs(remainingMs),
    isPeriodExpired: remainingMs <= 0 && Boolean(timerConfig?.isTimed),
    shotRemainingMs,
    formattedShotClock:
      shotRemainingMs !== null ? Math.ceil(shotRemainingMs / 1000).toString() : null,
    isShotExpired: shotRemainingMs !== null && shotRemainingMs <= 0,
  };
}
