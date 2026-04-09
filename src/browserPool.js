const { chromium } = require('playwright');
const config = require('./config');
const { generateUserAgent, randomCacheBust } = require('./utils');
const { AuthenticationError, RateLimitError } = require('./errors');

class BrowserPool {
  constructor(size = config.POOL_SIZE) {
    this.size = size;
    this.browser = null;
    this.contexts = [];
    this.index = 0;
    this.initialized = false;
  }

  async initialize() {
    if (this.initialized) return;

    console.log('Launching browser...');
    this.browser = await chromium.launch({
      headless: true,
      args: ['--single-process', '--no-sandbox', '--disable-setuid-sandbox']
    });

    console.log(`Creating ${this.size} browser contexts...`);
    for (let i = 0; i < this.size; i++) {
      const context = await this.browser.newContext({
        userAgent: generateUserAgent()
      });
      
      const userKey = await this._fetchUserKey(context);
      this.contexts.push({ context, userKey, inUse: false });
    }

    this.initialized = true;
    console.log('Browser pool initialized');
  }

  async _fetchUserKey(context) {
    const page = await context.newPage();
    
    try {
      await page.goto(
        `${config.BASE_URL}/verifyUser?thread=0&__cacheBust=${randomCacheBust()}`
      );
      
      const content = await page.content();
      const keyEntry = content.find('"userKey":"');
      
      if (keyEntry === -1) {
        if (content.includes('too_many_requests')) {
          throw new RateLimitError('Rate limit exceeded during initialization');
        }
        throw new AuthenticationError('Failed to retrieve user key');
      }
      
      const startIndex = keyEntry + 10;
      const endIndex = content.indexOf('"', startIndex);
      const key = content.substring(startIndex, endIndex);
      
      return key;
    } finally {
      await page.close();
    }
  }

  async acquire() {
    if (!this.initialized) {
      await this.initialize();
    }

    const startIndex = this.index;
    while (true) {
      if (!this.contexts[this.index].inUse) {
        const ctx = this.contexts[this.index];
        ctx.inUse = true;
        this.index = (this.index + 1) % this.size;
        return ctx;
      }
      this.index = (this.index + 1) % this.size;
      
      if (this.index === startIndex) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
  }

  release(contextItem) {
    contextItem.inUse = false;
  }

  async close() {
    for (const ctx of this.contexts) {
      await ctx.context.close();
    }
    this.contexts = [];
    
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
    
    this.initialized = false;
    console.log('Browser pool closed');
  }
}

module.exports = { BrowserPool };