# TTI API

Text-to-Image generation API using Perchance AI with Playwright.

## Requirements

- Node.js 18+
- Playwright (chromium browser)

## Local Development

```bash
# Install dependencies
npm install

# Install Playwright browsers
npx playwright install chromium

# Start the server
npm start
```

## API Endpoint

```
POST /generate
```

### Request Body

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| prompt | string | Yes | - | Image description |
| negativePrompt | string | No | "" | Things to avoid |
| seed | integer | No | -1 | Random seed |
| shape | string | No | "square" | portrait, square, or landscape |
| guidanceScale | number | No | 7.0 | Prompt accuracy (1-30) |

### Response

```json
{
  "image": "base64_encoded_image...",
  "imageId": "abc123",
  "width": 768,
  "height": 512,
  "seed": 12345,
  "fileExtension": "png"
}
```

### Example

```bash
curl -X POST http://localhost:8080/generate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "A sunset over mountains",
    "shape": "landscape"
  }'
```

## Deployment to Leapcell

1. Push this code to a GitHub repository
2. Go to [Leapcell Dashboard](https://leapcell.io/dashboard)
3. Create a new Service:
   - Runtime: Node.js 18.x or 20.x
   - Build Command: `npm install && npx playwright install chromium`
   - Start Command: `node src/index.js`
   - Port: 8080
4. Deploy and get your URL

## Configuration

Edit `src/config.js`:

```javascript
module.exports = {
  PORT: process.env.PORT || 8080,
  TIMEOUT_MS: 30000,      // Generation timeout
  POOL_SIZE: 8,           // Browser context pool size
  BASE_URL: "https://image-generation.perchance.org/api"
};
```