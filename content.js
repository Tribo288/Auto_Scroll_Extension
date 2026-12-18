let scrollAnimationId = null;
let isScrolling = false;
let speedPxPerSec = 120;
let lastTimestamp = null;
let pixelAccumulator = 0;
let activeScrollTarget = window;

// Ưu tiên cuộn trực tiếp trên window (YouTube, Facebook, báo chí...)
// Chỉ tìm khung cuộn riêng nếu window thực sự KHÔNG cuộn được
function findScrollTarget() {
  const root = document.scrollingElement || document.documentElement;
  if (root.scrollHeight > window.innerHeight + 5) {
    return window;
  }

  let bestEl = window;
  let maxArea = 0;
  const elements = document.querySelectorAll("div, main, section, article");

  for (const el of elements) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    const canScroll =
      (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") &&
      el.scrollHeight > el.clientHeight + 5;

    if (canScroll) {
      const area = el.clientWidth * el.clientHeight;
      if (area > maxArea) {
        maxArea = area;
        bestEl = el;
      }
    }
  }

  return bestEl;
}

function performScroll(target, moveY) {
  // Dùng behavior: "instant" để bypass CSS scroll-behavior: smooth trên YT/FB
  if (target === window) {
    window.scrollBy({ top: moveY, left: 0, behavior: "instant" });
  } else {
    target.scrollBy({ top: moveY, left: 0, behavior: "instant" });
  }
}

function autoScroll(timestamp) {
  if (!isScrolling) return;

  if (lastTimestamp === null) {
    lastTimestamp = timestamp;
  }

  const deltaTime = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
  lastTimestamp = timestamp;

  pixelAccumulator += speedPxPerSec * deltaTime;
  const moveY = Math.trunc(pixelAccumulator);

  if (moveY >= 1) {
    performScroll(activeScrollTarget, moveY);
    pixelAccumulator -= moveY;
  }

  scrollAnimationId = requestAnimationFrame(autoScroll);
}

function startScrolling(speed) {
  if (typeof speed === "number") {
    speedPxPerSec = speed;
  }
  if (isScrolling) return;

  activeScrollTarget = findScrollTarget();
  isScrolling = true;
  lastTimestamp = null;
  pixelAccumulator = 0;
  scrollAnimationId = requestAnimationFrame(autoScroll);
}

function stopScrolling() {
  isScrolling = false;
  lastTimestamp = null;
  pixelAccumulator = 0;
  if (scrollAnimationId) {
    cancelAnimationFrame(scrollAnimationId);
    scrollAnimationId = null;
  }
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "START") {
    startScrolling(message.speed);
  } else if (message.action === "STOP") {
    stopScrolling();
  } else if (message.action === "UPDATE_SPEED") {
    speedPxPerSec = message.speed;
  }
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && isScrolling) {
    stopScrolling();
  }
  if (e.altKey && e.key.toLowerCase() === "s") {
    e.preventDefault();
    if (isScrolling) {
      stopScrolling();
    } else {
      startScrolling(speedPxPerSec);
    }
  }
});
