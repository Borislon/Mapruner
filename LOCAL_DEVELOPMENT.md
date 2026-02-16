# Local Development Guide

This guide helps you work on the app locally while hosting is down, and easily switch back to hosted mode when it's back up.

## Quick Start

1. **Start the local development server:**

   **Option 1 (Recommended):**
   ```bash
   node scripts/start-local.js
   ```

   **Option 2:**
   ```bash
   npm run dev
   ```
   
   **Option 3 (If npm scripts are blocked):**
   ```bash
   npx serve -s -l 8000 .
   ```

   **Option 4 (Using Python - if installed):**
   ```bash
   python -m http.server 8000
   ```

2. **Open your browser:**
   - Navigate to the URL shown in the terminal (usually `http://localhost:8000`)
   - **Note:** If port 8000 is in use, the server will automatically use a different port (e.g., `http://localhost:50680`)
   - Check the terminal output to see the actual port number

3. **Check the browser console:**
   - You should see: `🌍 Running in local mode`
   - And: `💻 Local development mode active`

## Environment Configuration

The app uses an environment configuration system to easily switch between local and hosted modes.

### Current Configuration

Edit `config/environment.js` to change the environment:

```javascript
const ENVIRONMENT = 'local'; // Change to 'hosted' when hosting is back up
```

### Switching Back to Hosted Mode

When your hosting is back up:

1. **Edit `config/environment.js`:**
   ```javascript
   const ENVIRONMENT = 'hosted';
   ```

2. **Update the hosted URL:**
   ```javascript
   hosted: {
       baseUrl: 'https://your-actual-hosted-url.com', // Update this!
       isLocal: false,
       debug: false
   }
   ```

3. **Deploy or restart your server**

## Checking for Errors

### Browser Console

1. Open your browser's Developer Tools (F12)
2. Go to the Console tab
3. Look for any red error messages
4. Check for warnings (yellow messages)

### Common Issues

- **Config Error**: Make sure `config/config.js` exists and has valid API keys
- **Firebase Error**: Check that Firebase credentials are correct
- **Maps Error**: Verify Google Maps API key is valid and allows localhost

### Google Maps "Something went wrong" Error

If you see "This page didn't load Google Maps correctly":

1. **Run the diagnostic test:**
   - Open `http://localhost:8000/test-maps.html` in your browser
   - This will test your API key and show specific errors

2. **Check API Key Restrictions:**
   - Go to [Google Cloud Console > APIs & Services > Credentials](https://console.cloud.google.com/apis/credentials)
   - Edit your API key
   - Under "Application restrictions" > "HTTP referrers", add:
     - `http://localhost:8000/*`
     - `http://127.0.0.1:8000/*` (alternative localhost format)
     - **IMPORTANT:** If your server is running on a different port (check terminal output), add that port too:
       - Example: `http://localhost:50680/*` (use your actual port number)
   
   **Note:** 
   - Google Cloud Console doesn't accept `http://localhost:*` with wildcard port. You must add each port separately.
   - The `serve` package may use a different port if 8000 is in use. Always check your terminal output for the actual port.

3. **Enable Required APIs:**
   - [Maps JavaScript API](https://console.cloud.google.com/apis/library/maps-javascript-backend.googleapis.com)
   - [Places API](https://console.cloud.google.com/apis/library/places-backend.googleapis.com)
   - [Geocoding API](https://console.cloud.google.com/apis/library/geocoding-backend.googleapis.com)

4. **Check Browser Console (F12):**
   - Look for specific error messages
   - Common errors:
     - `RefererNotAllowedMapError` - API key restrictions issue
     - `ApiTargetBlockedMapError` - API not enabled
     - `InvalidKeyMapError` - API key is invalid

5. **Verify Billing:**
   - Google Maps requires billing to be enabled (free tier available)
   - Go to [Google Cloud Console > Billing](https://console.cloud.google.com/billing)

## Development Scripts

- `npm run dev` - Start local development server on port 8000
- `npm start` - Start production server (builds config first)
- `npm run build:config` - Build config from environment variables

## Testing Checklist

While working locally, test:

- [ ] App loads without errors
- [ ] Firebase connection works
- [ ] Google Maps loads correctly
- [ ] Geolocation permissions work
- [ ] User authentication works
- [ ] Game creation/joining works
- [ ] Real-time updates work

## Troubleshooting

### PowerShell Execution Policy Error

If you see "running scripts is disabled on this system" error:

1. **Use node directly (Recommended):**
   ```bash
   node scripts/start-local.js
   ```

2. **Or use npx directly:**
   ```bash
   npx serve -s -l 8000 .
   ```

3. **Or use Python (if installed):**
   ```bash
   python -m http.server 8000
   ```

### Port Already in Use

If port 8000 is already in use:
- The server will automatically use a different port (check terminal output)
- **Important:** You must add that port to your Google Maps API key restrictions
- Or free port 8000 by finding the process: `netstat -ano | findstr :8000`
- Then kill it: `taskkill /PID <process_id> /F`
- Restart the server to use port 8000

## Notes

- The local server uses the `serve` package (installed automatically via npx)
- Port 8000 is used by default (configurable)
- All Firebase and Google Maps features should work the same as hosted
- Make sure your API keys allow `http://localhost:8000` in their restrictions
