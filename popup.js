const scrollLevelInput = document.getElementById("scrollLevel");
const timerDisplay = document.getElementById("timerDisplay");
const minusMinuteBtn = document.getElementById("minusMinuteBtn");
const plusMinuteBtn = document.getElementById("plusMinuteBtn");
const timerToggleBtn = document.getElementById("timerToggleBtn");
const timerResetBtn = document.getElementById("timerResetBtn");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");

let timerState = null;

function formatTimer(seconds) {
  const safeSeconds = Math.max(0, Math.ceil(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const secs = safeSeconds % 60;
  return [hours, minutes, secs].map((part) => String(part).padStart(2, "0")).join(":");
}

function sendMessageToTab(action, scrollLevel = "natural") {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tabId = tabs[0]?.id;
    if (!tabId) return;

    const message = { action, scrollLevel };
    chrome.tabs.sendMessage(tabId, message, () => {
      if (!chrome.runtime.lastError) return;

      chrome.scripting.executeScript({
        target: { tabId },
        files: ["content.js"]
      }, () => {
        if (chrome.runtime.lastError) {
          console.error("Không thể nạp content script:", chrome.runtime.lastError);
          return;
        }
        chrome.tabs.sendMessage(tabId, message);
      });
    });
  });
}

function sendTimerMessage(action, seconds = 0) {
  chrome.runtime.sendMessage({ action, seconds }, (result) => {
    if (chrome.runtime.lastError) {
      console.error("Không thể cập nhật đồng hồ:", chrome.runtime.lastError);
      return;
    }
    if (result) {
      timerState = result;
      updateTimerUI();
    }
  });
}

function getRemainingSeconds() {
  if (!timerState) return 0;
  if (!timerState.isRunning) return timerState.remainingSeconds;
  return Math.max(0, Math.ceil((timerState.endTime - Date.now()) / 1000));
}

function updateTimerUI() {
  if (!timerState) return;

  timerDisplay.textContent = formatTimer(getRemainingSeconds());
  timerToggleBtn.textContent = timerState.isRunning ? "Ⅱ TẠM DỪNG" : "▶ BẮT ĐẦU";
  const adjustDisabled = timerState.isRunning;
  minusMinuteBtn.disabled = adjustDisabled;
  plusMinuteBtn.disabled = adjustDisabled;
}

scrollLevelInput.addEventListener("change", () => {
  const scrollLevel = scrollLevelInput.value;
  chrome.storage.local.set({ scrollLevel });
  sendMessageToTab("UPDATE_LEVEL", scrollLevel);
});

chrome.storage.local.get("scrollLevel", (result) => {
  if (chrome.runtime.lastError) {
    console.error("Không thể đọc mức cuộn:", chrome.runtime.lastError);
    return;
  }

  if (["slow", "natural", "fast"].includes(result.scrollLevel)) {
    scrollLevelInput.value = result.scrollLevel;
  }
});

minusMinuteBtn.addEventListener("click", () => sendTimerMessage("ADJUST_TIMER", -60));
plusMinuteBtn.addEventListener("click", () => sendTimerMessage("ADJUST_TIMER", 60));

timerToggleBtn.addEventListener("click", () => {
  sendTimerMessage(timerState?.isRunning ? "PAUSE_TIMER" : "START_TIMER");
});

timerResetBtn.addEventListener("click", () => sendTimerMessage("RESET_TIMER"));

sendTimerMessage("GET_TIMER_STATE");
setInterval(() => {
  if (timerState?.isRunning) {
    updateTimerUI();
  }
}, 250);

startBtn.addEventListener("click", () => {
  sendMessageToTab("START", scrollLevelInput.value);
});

stopBtn.addEventListener("click", () => {
  sendMessageToTab("STOP");
});
