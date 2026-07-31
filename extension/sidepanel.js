// EyeFlow Side Panel Script

const API_BASE_URL = 'https://3702197c-fc89-421c-abf4-6225b23beb16.preview.shogo.ai/api';

let currentTab = 'overview';
let refreshInterval = null;

document.addEventListener('DOMContentLoaded', async () => {
  // Initialize
  await loadOverview();
  setupEventListeners();
  
  // Auto-refresh every 30 seconds
  refreshInterval = setInterval(loadOverview, 30000);
});

function setupEventListeners() {
  // Tab navigation
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });
  
  // Capture button
  document.getElementById('captureBtn').addEventListener('click', captureScreenshot);
  
  // Timeline controls
  document.getElementById('timelineDate').valueAsDate = new Date();
  document.getElementById('refreshTimeline').addEventListener('click', loadTimeline);
}

function switchTab(tabName) {
  currentTab = tabName;
  
  // Update tab UI
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
  
  // Update content
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.getElementById(tabName).classList.add('active');
  
  // Load tab-specific data
  switch (tabName) {
    case 'overview':
      loadOverview();
      break;
    case 'timeline':
      loadTimeline();
      break;
    case 'screenshots':
      loadScreenshots();
      break;
    case 'insights':
      loadInsights();
      break;
  }
}

async function loadOverview() {
  try {
    const userId = await getUserId();
    
    // Fetch summary
    const summaryRes = await fetch(`${API_BASE_URL}/analytics/summary?userId=${userId}&days=1`);
    const summaryData = await summaryRes.json();
    
    // Fetch productivity
    const prodRes = await fetch(`${API_BASE_URL}/analytics/productivity?userId=${userId}&days=1`);
    const prodData = await prodRes.json();
    
    // Update stats
    document.getElementById('todayActivities').textContent = summaryData.summary?.totalActivities || 0;
    document.getElementById('todayScreenshots').textContent = summaryData.summary?.totalScreenshots || 0;
    
    const totalDuration = summaryData.summary?.totalDuration || 0;
    const hours = Math.floor(totalDuration / 3600);
    const minutes = Math.floor((totalDuration % 3600) / 60);
    document.getElementById('todayTime').textContent = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
    
    // Update top domains
    updateTopDomains(summaryData.topDomains || []);
    
    // Update category chart
    updateCategoryChart(summaryData.categories || []);
    
  } catch (error) {
    console.error('Failed to load overview:', error);
  }
}

function updateTopDomains(domains) {
  const container = document.getElementById('topDomains');
  
  if (domains.length === 0) {
    container.innerHTML = '<div class="domain-item"><span class="domain-name">No data yet</span></div>';
    return;
  }
  
  const maxDuration = Math.max(...domains.map(d => d.duration || 0));
  
  container.innerHTML = domains.slice(0, 5).map(domain => {
    const percentage = maxDuration > 0 ? ((domain.duration || 0) / maxDuration) * 100 : 0;
    const duration = formatDuration(domain.duration || 0);
    
    return `
      <div class="domain-item">
        <span class="domain-name">${escapeHtml(domain.domain || 'unknown')}</span>
        <div class="domain-bar">
          <div class="domain-fill" style="width: ${percentage}%"></div>
        </div>
        <span class="domain-time">${duration}</span>
      </div>
    `;
  }).join('');
}

function updateCategoryChart(categories) {
  const total = categories.reduce((sum, c) => sum + (c.duration || 0), 0);
  
  if (total === 0) return;
  
  const work = categories.find(c => c.category === 'work')?.duration || 0;
  const social = categories.find(c => c.category === 'social')?.duration || 0;
  const entertainment = categories.find(c => c.category === 'entertainment')?.duration || 0;
  const other = total - work - social - entertainment;
  
  const workDeg = (work / total) * 360;
  const socialDeg = workDeg + (social / total) * 360;
  const entDeg = socialDeg + (entertainment / total) * 360;
  
  const donut = document.querySelector('.donut-chart');
  if (donut) {
    donut.style.background = `conic-gradient(
      #00d4aa 0deg ${workDeg}deg,
      #ff6b6b ${workDeg}deg ${socialDeg}deg,
      #ffd93d ${socialDeg}deg ${entDeg}deg,
      #6c5ce7 ${entDeg}deg 360deg
    )`;
  }
}

async function loadTimeline() {
  try {
    const userId = await getUserId();
    const date = document.getElementById('timelineDate').value;
    
    const res = await fetch(`${API_BASE_URL}/users/${userId}/sessions?limit=5`);
    const data = await res.json();
    
    const container = document.getElementById('activityTimeline');
    
    if (!data.sessions || data.sessions.length === 0) {
      container.innerHTML = `
        <div class="timeline-empty">
          <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
          <p>No activities recorded yet</p>
        </div>
      `;
      return;
    }
    
    // Fetch activities for each session
    let allActivities = [];
    for (const session of data.sessions.slice(0, 3)) {
      const sessionRes = await fetch(`${API_BASE_URL}/sessions/${session.id}`);
      const sessionData = await sessionRes.json();
      if (sessionData.session?.activities) {
        allActivities = [...allActivities, ...sessionData.session.activities];
      }
    }
    
    // Sort by creation time
    allActivities.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    // Filter by date if specified
    if (date) {
      const filterDate = new Date(date).toDateString();
      allActivities = allActivities.filter(a => 
        new Date(a.createdAt).toDateString() === filterDate
      );
    }
    
    // Render timeline
    container.innerHTML = allActivities.slice(0, 20).map(activity => `
      <div class="timeline-item">
        <div class="timeline-time">${formatTime(activity.createdAt)}</div>
        <div class="timeline-title">${escapeHtml(activity.title || 'Untitled Page')}</div>
        <div class="timeline-url">${escapeHtml(activity.domain || activity.url)}</div>
        <div class="timeline-duration">${activity.duration ? formatDuration(activity.duration) : '--'}</div>
      </div>
    `).join('') || '<div class="timeline-empty"><p>No activities for this date</p></div>';
    
  } catch (error) {
    console.error('Failed to load timeline:', error);
  }
}

async function loadScreenshots() {
  try {
    const userId = await getUserId();
    
    const res = await fetch(`${API_BASE_URL}/users/${userId}/sessions?limit=1`);
    const data = await res.json();
    
    if (!data.sessions || data.sessions.length === 0) {
      return;
    }
    
    const sessionRes = await fetch(`${API_BASE_URL}/sessions/${data.sessions[0].id}/screenshots?limit=20`);
    const sessionData = await sessionRes.json();
    
    const container = document.getElementById('screenshotGrid');
    
    if (!sessionData.screenshots || sessionData.screenshots.length === 0) {
      container.innerHTML = `
        <div class="screenshot-empty">
          <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
            <circle cx="8.5" cy="8.5" r="1.5"/>
            <polyline points="21 15 16 10 5 21"/>
          </svg>
          <p>No screenshots captured yet</p>
        </div>
      `;
      return;
    }
    
    container.innerHTML = sessionData.screenshots.map(screenshot => `
      <div class="screenshot-item">
        <img src="${screenshot.thumbnailUrl || screenshot.imageUrl}" alt="Screenshot" loading="lazy">
        <div class="screenshot-overlay">
          <div>${escapeHtml(screenshot.description || 'Screenshot')}</div>
          <div>${formatTime(screenshot.createdAt)}</div>
        </div>
      </div>
    `).join('');
    
  } catch (error) {
    console.error('Failed to load screenshots:', error);
  }
}

async function loadInsights() {
  try {
    const userId = await getUserId();
    
    const res = await fetch(`${API_BASE_URL}/insights?userId=${userId}`);
    const data = await res.json();
    
    const container = document.getElementById('insightsList');
    
    if (!data.insights || data.insights.length === 0) {
      container.innerHTML = `
        <div class="insight-card">
          <div class="insight-header">
            <span class="insight-type productivity">Productivity</span>
            <span class="insight-time">Getting Started</span>
          </div>
          <h4 class="insight-title">Welcome to EyeFlow</h4>
          <p class="insight-content">Start browsing to receive AI-powered insights about your activity patterns. EyeFlow will analyze your browsing behavior and provide personalized recommendations.</p>
        </div>
      `;
      return;
    }
    
    container.innerHTML = data.insights.map(insight => `
      <div class="insight-card">
        <div class="insight-header">
          <span class="insight-type ${insight.type}">${insight.type}</span>
          <span class="insight-time">${formatTime(insight.createdAt)}</span>
        </div>
        <h4 class="insight-title">${escapeHtml(insight.title)}</h4>
        <p class="insight-content">${escapeHtml(insight.content)}</p>
      </div>
    `).join('');
    
  } catch (error) {
    console.error('Failed to load insights:', error);
  }
}

async function captureScreenshot() {
  const btn = document.getElementById('captureBtn');
  btn.disabled = true;
  
  chrome.runtime.sendMessage({ type: 'CAPTURE_SCREENSHOT' }, () => {
    btn.disabled = false;
    
    // Refresh screenshots if on that tab
    if (currentTab === 'screenshots') {
      loadScreenshots();
    }
  });
}

async function getUserId() {
  const { userId } = await chrome.storage.local.get('userId');
  return userId;
}

function formatDuration(seconds) {
  if (!seconds) return '--';
  
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  
  if (mins >= 60) {
    const hours = Math.floor(mins / 60);
    const remainMins = mins % 60;
    return `${hours}h ${remainMins}m`;
  }
  
  if (mins > 0) {
    return `${mins}m ${secs}s`;
  }
  return `${secs}s`;
}

function formatTime(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now - date;
  
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  
  return date.toLocaleDateString();
}

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
