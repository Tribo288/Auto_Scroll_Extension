const speedInput = document.getElementById("speed");
const speedValue = document.getElementById("speedValue");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");

function sendMessageToTab(action, speed = 120) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]?.id) {
      chrome.tabs.sendMessage(tabs[0].id, { action, speed });
    }
  });
}

// Kéo thanh trượt cập nhật tốc độ trực tiếp ngay cả khi đang cuộn
speedInput.addEventListener("input", () => {
  const newSpeed = Number(speedInput.value);
  speedValue.textContent = newSpeed;
  sendMessageToTab("UPDATE_SPEED", newSpeed);
});

startBtn.addEventListener("click", () => {
  sendMessageToTab("START", Number(speedInput.value));
});

stopBtn.addEventListener("click", () => {
  sendMessageToTab("STOP");
});
