const config = require('./config');
const { randomInt, randomCacheBust } = require('./utils');
const { AuthenticationError, RateLimitError, ConnectionError } = require('./errors');

const RESOLUTIONS = {
  portrait: '512x768',
  square: '768x768',
  landscape: '768x512'
};

async function generateImage(pool, options) {
  const {
    prompt,
    negativePrompt = '',
    seed = -1,
    shape = 'square',
    guidanceScale = 7.0
  } = options;

  const resolution = RESOLUTIONS[shape] || RESOLUTIONS.square;
  const contextItem = await pool.acquire();
  const { context, userKey } = contextItem;

  try {
    const page = await context.newPage();
    
    try {
      const generateUrl = `${config.BASE_URL}/generate?userKey=${userKey}&requestId=aiImageCompletion${randomInt(0, 2**30)}&__cacheBust=${randomCacheBust()}`;
      
      const body = {
        generatorName: "ai-image-generator",
        channel: "ai-text-to-image-generator",
        subChannel: "public",
        prompt: prompt,
        negativePrompt: negativePrompt,
        seed: seed,
        resolution: resolution,
        guidanceScale: guidanceScale
      };

      const response = await page.evaluate(async ({ url, body }) => {
        const controller = new AbortController();
        window.abortFetch = () => controller.abort();

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal
        });

        return await res.json();
      }, { url: generateUrl, body });

      if (!response.imageId) {
        if (response.error && response.error.includes('too_many_requests')) {
          throw new RateLimitError('Rate limit exceeded');
        }
        throw new AuthenticationError('Failed to generate image: ' + JSON.stringify(response));
      }

      const imageBase64 = await downloadImage(page, response.imageId);

      return {
        image: imageBase64,
        imageId: response.imageId,
        width: response.width,
        height: response.height,
        seed: response.seed,
        fileExtension: response.fileExtension
      };
    } finally {
      await page.close();
    }
  } finally {
    pool.release(contextItem);
  }
}

async function downloadImage(page, imageId) {
  const url = `${config.BASE_URL}/downloadTemporaryImage?imageId=${imageId}`;

  const result = await page.evaluate(async (downloadUrl) => {
    const response = await fetch(downloadUrl);
    if (!response.ok) {
      return { ok: false, status: response.status };
    }

    const blob = await response.blob();

    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(reader.result.split(',')[1]);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    return { ok: true, data: base64 };
  }, url);

  if (!result.ok) {
    throw new ConnectionError(`Failed to download image: ${result.status}`);
  }

  return result.data;
}

module.exports = { generateImage };