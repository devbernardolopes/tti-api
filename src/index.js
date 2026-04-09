const express = require('express');
const { BrowserPool } = require('./browserPool');
const { generateImage } = require('./imageGenerator');
const config = require('./config');

const app = express();
app.use(express.json());

const pool = new BrowserPool(config.POOL_SIZE);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.post('/generate', async (req, res) => {
  const { prompt, negativePrompt, seed, shape, guidanceScale } = req.body;

  if (!prompt) {
    return res.status(400).json({ error: 'prompt is required' });
  }

  const options = {
    prompt,
    negativePrompt: negativePrompt || '',
    seed: seed !== undefined ? seed : -1,
    shape: shape || 'square',
    guidanceScale: guidanceScale !== undefined ? guidanceScale : 7.0
  };

  try {
    const result = await Promise.race([
      generateImage(pool, options),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Generation timeout')), config.TIMEOUT_MS)
      )
    ]);
    res.json(result);
  } catch (err) {
    const errorType = err.name || 'Error';
    const statusCode = errorType === 'RateLimitError' ? 429 : 500;
    res.status(statusCode).json({ error: errorType, message: err.message });
  }
});

async function start() {
  try {
    await pool.initialize();
    app.listen(config.PORT, () => {
      console.log(`TTI API running on port ${config.PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

process.on('SIGTERM', async () => {
  console.log('Shutting down...');
  await pool.close();
  process.exit(0);
});

start();