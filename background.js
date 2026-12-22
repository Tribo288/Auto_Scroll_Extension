const TIMER_ALARM = "countdownTimer";
const DEFAULT_TIMER_SECONDS = 600;
const MAX_TIMER_SECONDS = 3600;

async function getTimerState() {
  const result = await chrome.storage.local.get("timerState");
  const state = result.timerState || {
    durationSeconds: DEFAULT_TIMER_SECONDS,
    remainingSeconds: DEFAULT_TIMER_SECONDS,
    endTime: null,
    isRunning: false
  };

  if (!state.isRunning && state.remainingSeconds <= 0) {
    state.durationSeconds = DEFAULT_TIMER_SECONDS;
    state.remainingSeconds = DEFAULT_TIMER_SECONDS;
    await saveTimerState(state);
  }

  if (state.durationSeconds === 300 && !state.isRunning) {
    state.durationSeconds = DEFAULT_TIMER_SECONDS;
    state.remainingSeconds = DEFAULT_TIMER_SECONDS;
    await saveTimerState(state);
  }

  return state;
}

async function saveTimerState(state) {
  await chrome.storage.local.set({ timerState: state });
  return state;
}

async function clearTimerAlarm() {
  await chrome.alarms.clear(TIMER_ALARM);
}

async function playCompletionSound() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [chrome.runtime.getURL("offscreen.html")]
  });

  if (contexts.length === 0) {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["AUDIO_PLAYBACK"],
      justification: "Phát âm thanh khi đồng hồ đếm ngược kết thúc"
    });
  }

  const result = await chrome.runtime.sendMessage({ action: "PLAY_COMPLETION_SOUND" });
  if (!result?.ok) {
    throw new Error(result?.error || "Offscreen document không phát được âm thanh");
  }
}

async function completeTimer() {
  const state = await getTimerState();
  state.remainingSeconds = 0;
  state.endTime = null;
  state.isRunning = false;
  await saveTimerState(state);

  chrome.notifications.create("auto-scroll-notification", {
    type: "basic",
    iconUrl: "icons/icon-128.png",
    title: "Auto Scroller",
    message: "Đã hết thời gian đã đặt!"
  }, () => {
    if (chrome.runtime.lastError) {
      console.error("Không thể tạo thông báo:", chrome.runtime.lastError);
    }
  });

  try {
    await playCompletionSound();
  } catch (error) {
    console.error("Không thể phát âm thanh kết thúc:", error);
  }
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === TIMER_ALARM) {
    completeTimer().catch((error) => {
      console.error("Không thể hoàn tất đồng hồ:", error);
    });
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "PLAY_COMPLETION_SOUND") {
    return false;
  }

  handleTimerMessage(message).then(sendResponse).catch((error) => {
    console.error("Không thể xử lý đồng hồ:", error);
    sendResponse({ error: error.message });
  });
  return true;
});

async function handleTimerMessage(message) {
  let state = await getTimerState();

  if (message.action === "GET_TIMER_STATE") {
    if (state.isRunning && state.endTime <= Date.now()) {
      await completeTimer();
      state = await getTimerState();
    }
    return state;
  }

  if (message.action === "ADJUST_TIMER") {
    if (state.isRunning) return state;
    const adjusted = state.durationSeconds + message.seconds;
    state.durationSeconds = Math.min(MAX_TIMER_SECONDS, Math.max(10, adjusted));
    state.remainingSeconds = state.durationSeconds;
    return saveTimerState(state);
  }

  if (message.action === "START_TIMER") {
    if (state.isRunning) return state;
    if (state.remainingSeconds <= 0) {
      state.remainingSeconds = state.durationSeconds;
    }
    state.endTime = Date.now() + state.remainingSeconds * 1000;
    state.isRunning = true;
    await saveTimerState(state);
    await chrome.alarms.create(TIMER_ALARM, { when: state.endTime });
    return state;
  }

  if (message.action === "PAUSE_TIMER") {
    if (!state.isRunning) return state;
    state.remainingSeconds = Math.max(0, Math.ceil((state.endTime - Date.now()) / 1000));
    state.endTime = null;
    state.isRunning = false;
    await clearTimerAlarm();
    return saveTimerState(state);
  }

  if (message.action === "RESET_TIMER") {
    await clearTimerAlarm();
    state.durationSeconds = DEFAULT_TIMER_SECONDS;
    state.remainingSeconds = DEFAULT_TIMER_SECONDS;
    state.endTime = null;
    state.isRunning = false;
    return saveTimerState(state);
  }

  return state;
}
