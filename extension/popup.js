// EyeFlow Popup Script

document.addEventListener('DOMContentLoaded', async () => {
  // Load initial state
  await updateUI();
  
  // Set up event listeners
  document.getElementById('captureBtn').addEventListener('click', captureScreenshot);
  document.getElementById('toggleBtn').addEventListener('click', toggleTracking);
  document.getElementById('openSidePanel').addEventListener('click', openSidePanel);
  
  // Listen for storage changes
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.stats) {
      updateStats(changes.stats.newValue);
    }
    if (changes.isTracking) {
      updateTrackingUI(changes.isTracking.newValue);
    }
  });
  
  // Update UI periodically
  setInterval(updateCurrentActivity, 1000);
});

// Update the entire UI
async function updateUI() {
  const status = await sendMessage({ type: 'GET_STATUS' });
  const { stats, isTracking } = await chrome.storage.local.get(['stats', 'isTracking']);
  
  updateTrackingUI(isTracking !== false);
  updateStats(stats);
  
  if (status) {
    document.getElementById('sessionId').textContent = status.sessionId?.slice(0, 8) || '--';
  }
}

// Update tracking UI
function updateTrackingUI(isTracking) {
  const indicator = document.getElementById('statusIndicator');
  const statusText = document.getElementById('statusText');
  const toggleBtn = document.getElementById('toggleBtn');
  const toggleText = document.getElementById('toggleText');
  
  if (isTracking) {
    indicator.classList.remove('paused');
    statusText.textContent = 'Active';
    toggleBtn.classList.remove('paused');
    toggleText.textContent = 'Pause';
  } else {
    indicator.classList.add('paused');
    statusText.textContent = 'Paused';
    toggleBtn.classList.add('paused');
    toggleText.textContent = 'Resume';
  }
}

// Update stats display
function updateStats(stats) {
  if (!stats) return;
  
  document.getElementById('activityCount').textContent = stats.totalActivities || 0;
  document.getElementById('screenshotCount').textContent = stats.totalScreenshots || 0;
  
  const totalTime = stats.totalTime || 0;
  const hours = Math.floor(totalTime / 3600);
  const minutes = Math.floor((totalTime % 3600) / 60);
  
  let timeStr = '';
  if (hours > 0) timeStr += `${hours}h `;
  timeStr += `${minutes}m`;
  
  document.getElementById('totalTime').textContent = timeStr.trim() || '0m';
}

// Update current activity
async function updateCurrentActivity() {
  const status = await sendMessage({ type: 'GET_STATUS' });
  
  if (status?.currentActivity) {
    const { url, title, duration } = status.currentActivity;
    document.getElementById('currentUrl').textContent = title || url || 'Unknown';
    document.getElementById('currentDuration').textContent = formatDuration(duration);
  } else {
    document.getElementById('currentUrl').textContent = 'No active tab';
    document.getElementById('currentDuration').textContent = '--';
  }
}

// Capture screenshot
async function captureScreenshot() {
  const btn = document.getElementById('captureBtn');
  btn.disabled = true;
  btn.innerHTML = `
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" class="spin">
      <path d="M21 12a9 9 0 11-6.219-8.56"/>
    </svg>
    Capturing...
  `;
  
  await sendMessage({ type: 'CAPTURE_SCREENSHOT' });
  
  // Update screenshot count
  const { stats } = await chrome.storage.local.get('stats');
  await chrome.storage.local.set({
    stats: {
      ...stats,
      totalScreenshots: (stats.totalScreenshots || 0) + 1
    }
  });
  
  btn.disabled = false;
  btn.innerHTML = `
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
      <circle cx="12" cy="13" r="4"/>
    </svg>
    Capture Screenshot
  `;
}

// Toggle tracking
async function toggleTracking() {
  const { isTracking } = await chrome.storage.local.get('isTracking');
  const newTracking = isTracking === false;
  
  await sendMessage({
    type: 'TOGGLE_TRACKING',
    isTracking: newTracking
  });
  
  await chrome.storage.local.set({ isTracking: newTracking });
}

// Open side panel
async function openSidePanel() {
  await chrome.sidePanel.open({ windowId: chrome.windows.WINDOW_ID_CURRENT });
  window.close();
}

// Format duration
function formatDuration(seconds) {
  if (!seconds) return '--';
  
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  
  if (mins > 0) {
    return `${mins}m ${secs}s`;
  }
  return `${secs}s`;
}

// Send message to background script
function sendMessage(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response) => {
      resolve(response);
    });
  });
}
