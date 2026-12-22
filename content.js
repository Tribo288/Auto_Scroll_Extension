let scrollAnimationId = null;
let isScrolling = false;
let scrollLevel = "natural";
let currentSpeedPxPerSec = 120;
let lastTimestamp = null;
let pixelAccumulator = 0;
let activeScrollTarget = window;
let pauseUntil = 0;
let nextPauseAt = 0;
let nextSpeedChangeAt = 0;

const SCROLL_PROFILES = {
  slow: {
    speedMin: 35,
    speedMax: 75,
    pauseMin: 350,
    pauseMax: 1300,
    scrollMin: 900,
    scrollMax: 2600
  },
  natural: {
    speedMin: 75,
    speedMax: 180,
    pauseMin: 180,
    pauseMax: 900,
    scrollMin: 700,
    scrollMax: 2400
  },
  fast: {
    speedMin: 180,
    speedMax: 340,
    pauseMin: 100,
    pauseMax: 650,
    scrollMin: 650,
    scrollMax: 2100
  }
};

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function getProfile() {
  return SCROLL_PROFILES[scrollLevel] || SCROLL_PROFILES.natural;
}

function randomizeSpeed() {
  const profile = getProfile();
  currentSpeedPxPerSec = randomBetween(profile.speedMin, profile.speedMax);
}

function schedulePause(timestamp) {
  const profile = getProfile();
  pauseUntil = timestamp + randomBetween(profile.pauseMin, profile.pauseMax);
  nextPauseAt = pauseUntil + randomBetween(profile.scrollMin, profile.scrollMax);
  randomizeSpeed();
}

function getScrollPosition(target) {
  return target === window ? window.scrollY : target.scrollTop;
}

function getMaxScroll(target) {
  if (target === window) {
    const root = document.scrollingElement || document.documentElement;
    return Math.max(0, root.scrollHeight - window.innerHeight);
  }

  return Math.max(0, target.scrollHeight - target.clientHeight);
}

function scrollToTop(target) {
  if (target === window) {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  } else {
    target.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }
}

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

  if (timestamp < pauseUntil) {
    lastTimestamp = timestamp;
    scrollAnimationId = requestAnimationFrame(autoScroll);
    return;
  }

  if (timestamp >= nextPauseAt) {
    schedulePause(timestamp);
    lastTimestamp = timestamp;
    scrollAnimationId = requestAnimationFrame(autoScroll);
    return;
  }

  if (timestamp >= nextSpeedChangeAt) {
    randomizeSpeed();
    nextSpeedChangeAt = timestamp + randomBetween(350, 850);
  }

  if (lastTimestamp === null) {
    lastTimestamp = timestamp;
  }

  const deltaTime = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
  lastTimestamp = timestamp;

  pixelAccumulator += currentSpeedPxPerSec * deltaTime;
  const moveY = Math.trunc(pixelAccumulator);

  if (moveY >= 1) {
    performScroll(activeScrollTarget, moveY);
    pixelAccumulator -= moveY;

    if (getScrollPosition(activeScrollTarget) >= getMaxScroll(activeScrollTarget) - 2) {
      scrollToTop(activeScrollTarget);
      schedulePause(timestamp);
    }
  }

  scrollAnimationId = requestAnimationFrame(autoScroll);
}

function startScrolling(level) {
  if (SCROLL_PROFILES[level]) {
    scrollLevel = level;
  }
  if (isScrolling) return;

  activeScrollTarget = findScrollTarget();
  isScrolling = true;
  lastTimestamp = null;
  pixelAccumulator = 0;
  pauseUntil = 0;
  nextPauseAt = performance.now() + randomBetween(700, 2400);
  nextSpeedChangeAt = 0;
  randomizeSpeed();
  scrollAnimationId = requestAnimationFrame(autoScroll);
}

function stopScrolling() {
  isScrolling = false;
  lastTimestamp = null;
  pixelAccumulator = 0;
  pauseUntil = 0;
  nextPauseAt = 0;
  nextSpeedChangeAt = 0;
  if (scrollAnimationId) {
    cancelAnimationFrame(scrollAnimationId);
    scrollAnimationId = null;
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "START") {
    startScrolling(message.scrollLevel);
  } else if (message.action === "STOP") {
    stopScrolling();
  } else if (message.action === "UPDATE_LEVEL" && SCROLL_PROFILES[message.scrollLevel]) {
    scrollLevel = message.scrollLevel;
    randomizeSpeed();
  }
  sendResponse({ ok: true });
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
      startScrolling(scrollLevel);
    }
  }
});
