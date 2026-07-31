// EyeFlow Background Service Worker
// Handles activity tracking, screenshot capture, and backend communication

// Configurable API base URL — defaults to localhost for dev, overridden in storage
let API_BASE_URL = 'http://localhost:3001/api';

// Initialize API URL from storage on startup
chrome.storage.local.get(['apiBaseUrl'], (result) => {
  if (result.apiBaseUrl) {
    API_BASE_URL = result.apiBaseUrl;
  }
});

// State management
let currentSession = null;
let currentActivity = null;
let activityStartTime = null;
let isTracking = true;
let captureInterval = null;
let activityBuffer = [];

// Initialize extension
chrome.runtime.onInstalled.addListener(async () => {
  console.log('EyeFlow installed');
  
  // Initialize settings
  await chrome.storage.local.set({
    isTracking: true,
    captureInterval: 30, // seconds
    apiBaseUrl: API_BASE_URL,
    userId: null,
    sessionId: null,
    stats: {
      totalActivities: 0,
      totalScreenshots: 0,
      totalTime: 0
    }
  });
  
  // Start initial session
  await startSession();
});

// Start a new session
async function startSession() {
  const settings = await chrome.storage.local.get(['userId']);
  
  if (!settings.userId) {
    // Auto-create user with generated ID
    const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    await chrome.storage.local.set({ userId });
  }
  
  const userId = settings.userId || await chrome.storage.local.get('userId').then(s => s.userId);
  
  try {
    const response = await fetch(`${API_BASE_URL}/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        title: `Session ${new Date().toLocaleString()}`
      })
    });
    
    const data = await response.json();
    currentSession = data.session;
    await chrome.storage.local.set({ sessionId: currentSession.id });
    
    console.log('Session started:', currentSession.id);
    
    // Start activity tracking
    startActivityTracking();
    
    // Start periodic screenshot capture
    startCaptureInterval();
  } catch (error) {
    console.error('Failed to start session:', error);
  }
}

// Start tracking user activity
function startActivityTracking() {
  // Track tab changes
  chrome.tabs.onActivated.addListener(handleTabChange);
  
  // Track tab updates
  chrome.tabs.onUpdated.addListener(handleTabUpdate);
  
  // Track window focus
  chrome.windows.onFocusChanged.addListener(handleWindowFocus);
  
  // Track navigation
  chrome.webNavigation.onCompleted.addListener(handleNavigation);
  
  // Track the current active tab
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      trackActivity(tabs[0]);
    }
  });
}

// Handle tab changes
async function handleTabChange(activeInfo) {
  const tab = await chrome.tabs.get(activeInfo.tabId);
  await trackActivity(tab);
}

// Handle tab updates
async function handleTabUpdate(tabId, changeInfo, tab) {
  if (changeInfo.status === 'complete' && tab.active) {
    await trackActivity(tab);
  }
}

// Handle window focus changes
async function handleWindowFocus(windowId) {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    // Window lost focus
    await endCurrentActivity();
  } else {
    // Window gained focus
    const tabs = await chrome.tabs.query({ active: true, windowId });
    if (tabs[0]) {
      await trackActivity(tabs[0]);
    }
  }
}

// Handle page navigation
async function handleNavigation(details) {
  if (details.frameId === 0) { // Main frame
    const tab = await chrome.tabs.get(details.tabId);
    if (tab.active) {
      await trackActivity(tab);
    }
  }
}

// Track a new activity
async function trackActivity(tab) {
  if (!isTracking || !tab?.url) return;
  
  // Skip chrome:// and extension URLs
  if (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
    return;
  }
  
  // End previous activity
  await endCurrentActivity();
  
  // Start new activity
  activityStartTime = Date.now();
  
  currentActivity = {
    url: tab.url,
    title: tab.title,
    domain: new URL(tab.url).hostname.replace('www.', ''),
    startTime: activityStartTime,
    clicks: 0,
    keystrokes: 0,
    scrollDepth: 0
  };
  
  // Inject content script if needed
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js']
    });
  } catch (e) {
    // Script might already be injected
  }
}

// End current activity
async function endCurrentActivity() {
  if (!currentActivity || !currentSession) return;
  
  const duration = Math.round((Date.now() - currentActivity.startTime) / 1000);
  
  if (duration < 2) {
    // Skip very short activities
    currentActivity = null;
    return;
  }
  
  const activityData = {
    userId: await getUserId(),
    sessionId: currentSession.id,
    url: currentActivity.url,
    title: currentActivity.title,
    domain: currentActivity.domain,
    duration,
    clicks: currentActivity.clicks,
    keystrokes: currentActivity.keystrokes,
    scrollDepth: currentActivity.scrollDepth
  };
  
  // Add to buffer
  activityBuffer.push(activityData);
  
  // Send if buffer is full
  if (activityBuffer.length >= 5) {
    await flushActivityBuffer();
  }
  
  // Update stats
  await updateStats(duration);
  
  currentActivity = null;
}

// Flush activity buffer to server
async function flushActivityBuffer() {
  if (activityBuffer.length === 0 || !currentSession) return;
  
  const userId = await getUserId();
  const activities = [...activityBuffer];
  activityBuffer = [];
  
  try {
    await fetch(`${API_BASE_URL}/activities/batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        sessionId: currentSession.id,
        activities
      })
    });
    
    console.log(`Flushed ${activities.length} activities`);
  } catch (error) {
    console.error('Failed to flush activities:', error);
    // Re-add to buffer on failure
    activityBuffer = [...activities, ...activityBuffer];
  }
}

// Start periodic screenshot capture
function startCaptureInterval() {
  chrome.storage.local.get(['captureInterval'], (result) => {
    const interval = (result.captureInterval || 30) * 1000;
    
    captureInterval = setInterval(async () => {
      if (isTracking) {
        await captureScreenshot();
      }
    }, interval);
  });
}

// Capture screenshot of current tab
async function captureScreenshot() {
  if (!currentSession) return;
  
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab || tab.url?.startsWith('chrome://')) return;
    
    // Capture visible area
    const dataUrl = await chrome.tabs.captureVisibleTab(null, {
      format: 'png',
      quality: 80
    });
    
    // Convert to base64
    const base64 = dataUrl.split(',')[1];
    
    // Get viewport dimensions
    const { width, height } = await chrome.tabs.sendMessage(tab.id, {
      type: 'GET_VIEWPORT_SIZE'
    }).catch(() => ({ width: 1920, height: 1080 }));
    
    const userId = await getUserId();
    
    // Send to server
    const response = await fetch(`${API_BASE_URL}/screenshots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        sessionId: currentSession.id,
        imageUrl: `data:image/png;base64,${base64}`,
        width,
        height,
        description: tab.title,
        tags: [tab.domain || new URL(tab.url).hostname]
      })
    });
    
    if (response.ok) {
      await updateStats(0, 1);
      console.log('Screenshot captured');
    }
  } catch (error) {
    console.error('Failed to capture screenshot:', error);
  }
}

// Get user ID from storage
async function getUserId() {
  const { userId } = await chrome.storage.local.get('userId');
  return userId;
}

// Update local stats
async function updateStats(duration = 0, screenshots = 0) {
  const { stats } = await chrome.storage.local.get('stats');
  
  await chrome.storage.local.set({
    stats: {
      totalActivities: stats.totalActivities + 1,
      totalScreenshots: stats.totalScreenshots + screenshots,
      totalTime: stats.totalTime + duration
    }
  });
}

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'ACTIVITY_UPDATE':
      if (currentActivity) {
        currentActivity.clicks = message.clicks || currentActivity.clicks;
        currentActivity.keystrokes = message.keystrokes || currentActivity.keystrokes;
        currentActivity.scrollDepth = Math.max(currentActivity.scrollDepth, message.scrollDepth || 0);
      }
      sendResponse({ ok: true });
      break;
      
    case 'CAPTURE_SCREENSHOT':
      captureScreenshot().then(() => sendResponse({ ok: true }));
      return true; // Keep message channel open
      
    case 'GET_STATUS':
      sendResponse({
        isTracking,
        sessionId: currentSession?.id,
        currentActivity: currentActivity ? {
          url: currentActivity.url,
          title: currentActivity.title,
          duration: Math.round((Date.now() - currentActivity.startTime) / 1000)
        } : null
      });
      break;
      
    case 'UPDATE_API_URL':
      API_BASE_URL = message.apiBaseUrl;
      chrome.storage.local.set({ apiBaseUrl: message.apiBaseUrl });
      sendResponse({ ok: true, apiBaseUrl: API_BASE_URL });
      break;

    case 'GET_API_URL':
      sendResponse({ apiBaseUrl: API_BASE_URL });
      break;

    case 'ANALYZE_SCREENSHOT':
      analyzeScreenshot(message.imageBase64, message.url, message.title)
        .then(result => sendResponse({ ok: true, result }))
        .catch(err => sendResponse({ ok: false, error: err.message }));
      return true;

    case 'TOGGLE_TRACKING':
      isTracking = message.isTracking;
      chrome.storage.local.set({ isTracking });
      
      if (isTracking) {
        startActivityTracking();
        startCaptureInterval();
      } else {
        chrome.tabs.onActivated.removeListener(handleTabChange);
        chrome.tabs.onUpdated.removeListener(handleTabUpdate);
        chrome.windows.onFocusChanged.removeListener(handleWindowFocus);
        
        if (captureInterval) {
          clearInterval(captureInterval);
        }
      }
      
      sendResponse({ isTracking });
      break;
      
    case 'END_SESSION':
      endCurrentActivity().then(() => flushActivityBuffer());
      sendResponse({ ok: true });
      break;
  }
});

// Handle alarm for periodic sync
chrome.alarms.create('syncActivities', { periodInMinutes: 1 });

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'syncActivities') {
    await flushActivityBuffer();
  }
});

// Keyboard shortcut for screenshot
chrome.commands.onCommand.addListener((command) => {
  if (command === 'capture-screenshot') {
    captureScreenshot();
  } else if (command === '_execute_side_panel') {
    chrome.sidePanel.open({ windowId: chrome.windows.WINDOW_ID_CURRENT });
  }
});

// Cleanup on extension unload
chrome.runtime.onSuspend.addListener(() => {
  if (captureInterval) {
    clearInterval(captureInterval);
  }
  endCurrentActivity();
  flushActivityBuffer();
});

// Analyze screenshot using backend vision API
async function analyzeScreenshot(imageBase64, url, title) {
  try {
    const response = await fetch(`${API_BASE_URL}/vision/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageUrl: `data:image/png;base64,${imageBase64}`,
        url,
        title,
        context: {
          domain: url ? new URL(url).hostname : null,
          previousActivities: activityBuffer.slice(-5)
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Vision API returned ${response.status}`);
    }

    const result = await response.json();
    return result;
  } catch (error) {
    console.error('Screenshot analysis failed:', error);
    // Return basic metadata analysis as fallback
    return {
      description: `Screenshot of: ${title || url || 'Unknown page'}`,
      category: categorizeUrl(url || ''),
      tags: extractTags(url || '', title || ''),
      isProductive: isProductiveUrl(url || '')
    };
  }
}

// Client-side fallback categorization
function categorizeUrl(url) {
  const work = ['github.com', 'gitlab.com', 'jira.', 'linear.app', 'notion.so', 'docs.google.com', 'slack.com']
  const social = ['twitter.com', 'x.com', 'facebook.com', 'instagram.com', 'reddit.com', 'linkedin.com']
  const entertainment = ['youtube.com', 'netflix.com', 'twitch.tv', 'spotify.com']
  const shopping = ['amazon.com', 'ebay.com', 'walmart.com']

  const lower = url.toLowerCase()
  if (work.some(d => lower.includes(d))) return 'work'
  if (social.some(d => lower.includes(d))) return 'social'
  if (entertainment.some(d => lower.includes(d))) return 'entertainment'
  if (shopping.some(d => lower.includes(d))) return 'shopping'
  return 'other'
}

function isProductiveUrl(url) {
  const productive = ['github.com', 'stackoverflow.com', 'docs.google.com', 'notion.so', 'jira.', 'linear.app', 'arxiv.org']
  return productive.some(d => url.toLowerCase().includes(d))
}

function extractTags(url, title) {
  const tags = []
  const domain = new URL(url).hostname.replace('www.', '')
  tags.push(domain)
  if (title) {
    const words = title.split(/\s+/).filter(w => w.length > 3).slice(0, 3)
    tags.push(...words)
  }
  return tags
}

// Export for testing
export {
  startSession,
  trackActivity,
  captureScreenshot,
  flushActivityBuffer,
  analyzeScreenshot
};
