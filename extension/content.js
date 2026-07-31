// EyeFlow Content Script
// Tracks user interactions on web pages

(function() {
  'use strict';
  
  // Prevent multiple injections
  if (window.eyeFlowInjected) return;
  window.eyeFlowInjected = true;
  
  // Activity counters
  let clickCount = 0;
  let keystrokeCount = 0;
  let maxScrollDepth = 0;
  let lastActivityTime = Date.now();
  let activityTimeout = null;
  
  // Throttle function
  function throttle(func, limit) {
    let inThrottle;
    return function(...args) {
      if (!inThrottle) {
        func.apply(this, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  }
  
  // Track clicks
  document.addEventListener('click', (event) => {
    clickCount++;
    lastActivityTime = Date.now();
    
    // Capture click context
    const target = event.target;
    const clickData = {
      tag: target.tagName,
      id: target.id,
      className: target.className?.toString()?.slice(0, 100),
      text: target.textContent?.slice(0, 50),
      x: event.clientX,
      y: event.clientY
    };
    
    // Store recent clicks
    if (!window.eyeFlowClicks) {
      window.eyeFlowClicks = [];
    }
    window.eyeFlowClicks.push({
      timestamp: Date.now(),
      ...clickData
    });
    
    // Keep only last 50 clicks
    if (window.eyeFlowClicks.length > 50) {
      window.eyeFlowClicks.shift();
    }
    
    sendActivityUpdate();
  }, true);
  
  // Track keystrokes
  document.addEventListener('keydown', throttle((event) => {
    // Don't track modifier keys alone
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return;
    
    keystrokeCount++;
    lastActivityTime = Date.now();
    sendActivityUpdate();
  }, 100), true);
  
  // Track scroll depth
  const updateScrollDepth = throttle(() => {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
    
    if (scrollHeight > 0) {
      const scrollDepth = Math.min(scrollTop / scrollHeight, 1);
      maxScrollDepth = Math.max(maxScrollDepth, scrollDepth);
      sendActivityUpdate();
    }
  }, 500);
  
  window.addEventListener('scroll', updateScrollDepth, { passive: true });
  
  // Track form interactions
  document.addEventListener('focus', (event) => {
    if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
      window.eyeFlowFormInteractions = window.eyeFlowFormInteractions || [];
      window.eyeFlowFormInteractions.push({
        timestamp: Date.now(),
        type: 'focus',
        tag: event.target.tagName,
        name: event.target.name,
        id: event.target.id,
        inputType: event.target.type
      });
    }
  }, true);
  
  document.addEventListener('blur', (event) => {
    if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
      window.eyeFlowFormInteractions = window.eyeFlowFormInteractions || [];
      window.eyeFlowFormInteractions.push({
        timestamp: Date.now(),
        type: 'blur',
        tag: event.target.tagName,
        name: event.target.name,
        id: event.target.id,
        inputType: event.target.type,
        hasValue: !!event.target.value
      });
    }
  }, true);
  
  // Track media interactions
  document.addEventListener('play', (event) => {
    if (event.target.tagName === 'VIDEO' || event.target.tagName === 'AUDIO') {
      window.eyeFlowMediaEvents = window.eyeFlowMediaEvents || [];
      window.eyeFlowMediaEvents.push({
        timestamp: Date.now(),
        type: 'play',
        src: event.target.src?.slice(0, 100),
        duration: event.target.duration
      });
    }
  }, true);
  
  document.addEventListener('pause', (event) => {
    if (event.target.tagName === 'VIDEO' || event.target.tagName === 'AUDIO') {
      window.eyeFlowMediaEvents = window.eyeFlowMediaEvents || [];
      window.eyeFlowMediaEvents.push({
        timestamp: Date.now(),
        type: 'pause',
        src: event.target.src?.slice(0, 100),
        currentTime: event.target.currentTime
      });
    }
  }, true);
  
  // Track link clicks for navigation prediction
  document.addEventListener('mouseover', throttle((event) => {
    if (event.target.tagName === 'A' && event.target.href) {
      window.eyeFlowLinkHovers = window.eyeFlowLinkHovers || [];
      window.eyeFlowLinkHovers.push({
        timestamp: Date.now(),
        href: event.target.href,
        text: event.target.textContent?.slice(0, 50)
      });
      
      // Keep only last 20 hovers
      if (window.eyeFlowLinkHovers.length > 20) {
        window.eyeFlowLinkHovers.shift();
      }
    }
  }, 200), true);
  
  // Track visibility changes
  document.addEventListener('visibilitychange', () => {
    window.eyeFlowVisibilityChanges = window.eyeFlowVisibilityChanges || [];
    window.eyeFlowVisibilityChanges.push({
      timestamp: Date.now(),
      hidden: document.hidden
    });
  });
  
  // Send activity update to background
  function sendActivityUpdate() {
    if (activityTimeout) return;
    
    activityTimeout = setTimeout(() => {
      activityTimeout = null;
      
      chrome.runtime.sendMessage({
        type: 'ACTIVITY_UPDATE',
        clicks: clickCount,
        keystrokes: keystrokeCount,
        scrollDepth: maxScrollDepth,
        metadata: {
          formInteractions: (window.eyeFlowFormInteractions || []).slice(-10),
          mediaEvents: (window.eyeFlowMediaEvents || []).slice(-5),
          recentClicks: (window.eyeFlowClicks || []).slice(-10)
        }
      }).catch(() => {});
    }, 1000);
  }
  
  // Listen for messages from background
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.type) {
      case 'GET_VIEWPORT_SIZE':
        sendResponse({
          width: window.innerWidth,
          height: window.innerHeight
        });
        break;
        
      case 'GET_PAGE_INFO':
        sendResponse({
          title: document.title,
          url: window.location.href,
          domain: window.location.hostname,
          scrollHeight: document.documentElement.scrollHeight,
          viewportHeight: window.innerHeight,
          images: document.images.length,
          links: document.links.length,
          forms: document.forms.length
        });
        break;
        
      case 'GET_INTERACTION_DATA':
        sendResponse({
          clicks: clickCount,
          keystrokes: keystrokeCount,
          scrollDepth: maxScrollDepth,
          recentClicks: (window.eyeFlowClicks || []).slice(-20),
          formInteractions: (window.eyeFlowFormInteractions || []).slice(-20),
          mediaEvents: (window.eyeFlowMediaEvents || []).slice(-10),
          linkHovers: (window.eyeFlowLinkHovers || []).slice(-20)
        });
        break;
    }
  });
  
  // Track time on page
  let pageLoadTime = Date.now();
  
  window.addEventListener('beforeunload', () => {
    const timeOnPage = Math.round((Date.now() - pageLoadTime) / 1000);
    
    // Send final update
    chrome.runtime.sendMessage({
      type: 'ACTIVITY_UPDATE',
      clicks: clickCount,
      keystrokes: keystrokeCount,
      scrollDepth: maxScrollDepth,
      timeOnPage
    }).catch(() => {});
  });
  
  // Send initial page load
  sendActivityUpdate();
  
  console.log('EyeFlow content script loaded');
})();
