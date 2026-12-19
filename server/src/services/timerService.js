/**
 * Timestamp-based Match Timer Controller
 *
 * CRITICAL DESIGN:
 * Remaining clock time is ALWAYS computed from `Date.now() - startedAt + elapsedMsAtPause`,
 * never via server/client `setInterval` decrementing counters. This prevents time drift
 * when mobile screens lock or browser tabs are backgrounded.
 */
export function applyTimerAction(doc, payload) {
  const { action, shotClockSec, elapsedMs } = payload;
  const now = new Date();
  const state = doc.timerState || {
    currentPeriod: 1,
    isRunning: false,
    startedAt: null,
    elapsedMsAtPause: 0,
    overtimeCount: 0,
    shotClockStartedAt: null,
    shotClockElapsedMsAtPause: 0,
    isShotClockRunning: false,
  };

  if (action === 'start') {
    if (!state.isRunning) {
      state.isRunning = true;
      state.startedAt = now;
    }
    if (doc.timerConfig?.shotClockSec && !state.isShotClockRunning) {
      state.isShotClockRunning = true;
      state.shotClockStartedAt = now;
    }
    if (doc.status === 'scheduled') {
      doc.status = 'live';
    }
  } else if (action === 'pause') {
    if (state.isRunning && state.startedAt) {
      const delta = Math.max(0, now.getTime() - new Date(state.startedAt).getTime());
      state.elapsedMsAtPause = Number(state.elapsedMsAtPause || 0) + delta;
    }
    state.isRunning = false;
    state.startedAt = null;

    if (state.isShotClockRunning && state.shotClockStartedAt) {
      const sDelta = Math.max(0, now.getTime() - new Date(state.shotClockStartedAt).getTime());
      state.shotClockElapsedMsAtPause = Number(state.shotClockElapsedMsAtPause || 0) + sDelta;
    }
    state.isShotClockRunning = false;
    state.shotClockStartedAt = null;
  } else if (action === 'reset_period') {
    state.isRunning = false;
    state.startedAt = null;
    state.elapsedMsAtPause = 0;
    state.isShotClockRunning = false;
    state.shotClockStartedAt = null;
    state.shotClockElapsedMsAtPause = 0;
  } else if (action === 'next_period') {
    const maxPeriods = Number(doc.timerConfig?.periods || 1);
    state.isRunning = false;
    state.startedAt = null;
    state.elapsedMsAtPause = 0;
    state.isShotClockRunning = false;
    state.shotClockStartedAt = null;
    state.shotClockElapsedMsAtPause = 0;
    if (state.currentPeriod < maxPeriods) {
      state.currentPeriod += 1;
    }
  } else if (action === 'start_ot') {
    state.overtimeCount = Number(state.overtimeCount || 0) + 1;
    state.currentPeriod = Number(doc.timerConfig?.periods || 1) + state.overtimeCount;
    state.isRunning = false;
    state.startedAt = null;
    state.elapsedMsAtPause = 0;
    state.isShotClockRunning = false;
    state.shotClockStartedAt = null;
    state.shotClockElapsedMsAtPause = 0;
  } else if (action === 'reset_shot_clock') {
    if (shotClockSec !== undefined && doc.timerConfig) {
      doc.timerConfig.shotClockSec = shotClockSec;
    }
    state.shotClockElapsedMsAtPause = 0;
    if (state.isRunning) {
      state.isShotClockRunning = true;
      state.shotClockStartedAt = now;
    } else {
      state.isShotClockRunning = false;
      state.shotClockStartedAt = null;
    }
  } else if (action === 'set_elapsed_ms') {
    state.elapsedMsAtPause = Math.max(0, Number(elapsedMs || 0));
    if (state.isRunning) {
      state.startedAt = now;
    }
  }

  doc.timerState = state;
  return doc;
}
