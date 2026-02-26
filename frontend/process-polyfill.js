// process-polyfill.js - Must be imported first in index.js
(function() {
  // Ensure global object exists
  if (typeof global === 'undefined') {
    if (typeof window !== 'undefined') {
      window.global = window;
    } else if (typeof self !== 'undefined') {
      self.global = self;
    } else {
      globalThis.global = globalThis;
    }
  }

  // Create process mock if it doesn't exist
  if (typeof global.process === 'undefined') {
    global.process = {
      version: 'v18.0.0',
      versions: {
        node: '18.0.0',
        v8: '9.0.0',
        uv: '1.0.0'
      },
      env: {},
      platform: 'android',
      arch: 'arm64',
      cwd: function() { return '/'; },
      nextTick: function(callback) {
        setTimeout(callback, 0);
      }
    };
  } else {
    // Ensure required properties exist
    if (!global.process.version) {
      global.process.version = 'v18.0.0';
    }
    if (!global.process.versions) {
      global.process.versions = { node: '18.0.0' };
    }
  }

  // Protect against slice calls on undefined version
  if (global.process.version && typeof global.process.version.slice !== 'function') {
    global.process.version.slice = function() {
      // Return a safe string slice result
      const str = String(this);
      const start = arguments[0] || 0;
      const end = arguments[1] || str.length;
      return str.substring(start, end);
    };
  }

  // Also polyfill process on window/globalThis if needed
  if (typeof window !== 'undefined' && typeof window.process === 'undefined') {
    window.process = global.process;
  }
  
  // Log that polyfill was loaded
  console.log('Process polyfill loaded - process.version:', global.process.version);
  
  // Ensure process.version.slice is always available
  if (global.process.version && !global.process.version.slice) {
    global.process.version.slice = function(start, end) {
      const str = String(this);
      return str.slice ? str.slice(start, end) : str.substring(start, end);
    };
  }

  // Ensure Buffer is available globally
  if (typeof global.Buffer === 'undefined') {
    try {
      global.Buffer = require('buffer').Buffer;
      console.log('Buffer polyfill loaded');
    } catch (error) {
      console.warn('Buffer polyfill failed to load:', error.message);
      // Fallback: create minimal Buffer-like object
      global.Buffer = {
        isBuffer: function(obj) { return false; },
        from: function(data) { return data; },
        alloc: function(size) { return new Array(size); }
      };
    }
  }

  // Ensure Buffer is available on window/globalThis
  if (typeof window !== 'undefined' && typeof window.Buffer === 'undefined') {
    window.Buffer = global.Buffer;
  }
})();