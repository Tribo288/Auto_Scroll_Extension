chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action !== "PLAY_COMPLETION_SOUND") return;

  const audio = new Audio(chrome.runtime.getURL("universfield-positive-notification-351299.mp3"));
  audio.volume = 1;
  audio.play().then(() => {
    sendResponse({ ok: true });
  }).catch((error) => {
    sendResponse({ ok: false, error: error.message });
  });

  return true;
});
