# Google Maps API Setup for Local Development

## Adding Localhost to API Key Restrictions

Google Cloud Console **does not accept** wildcard ports like `http://localhost:*`. You must add each localhost URL separately.

### Step-by-Step Instructions

1. **Go to Google Cloud Console:**
   - Visit: https://console.cloud.google.com/apis/credentials
   - Make sure you're in the correct project

2. **Find Your API Key:**
   - Look for the API key that matches the one in your `config/config.js`
   - Click on the API key name to edit it

3. **Add HTTP Referrer Restrictions:**
   - Under "Application restrictions", select **"HTTP referrers (Websites)"**
   - Click **"Add an item"** for each URL you need:

   **For local development, add:**
   ```
   http://localhost:8000/*
   http://127.0.0.1:8000/*
   ```

   **If the server uses a different port (check terminal output), add that too:**
   ```
   http://localhost:50680/*  (example - use your actual port)
   http://127.0.0.1:50680/*  (example - use your actual port)
   ```

   **Note:** The `serve` package automatically picks an available port if 8000 is in use. Check your terminal output to see which port is actually being used.

4. **For Production (when hosting is back):**
   Add your hosted domain:
   ```
   https://your-app-name.up.railway.app/*
   https://yourdomain.com/*
   ```

5. **Save Changes:**
   - Click **"Save"** at the bottom
   - Wait 1-2 minutes for changes to propagate

### Important Notes

- ❌ **Don't use:** `http://localhost:*` (wildcard not supported)
- ✅ **Do use:** `http://localhost:8000/*` (specific port)
- ✅ **Also add:** `http://127.0.0.1:8000/*` (alternative localhost format)
- Each port must be added separately
- The `/*` at the end is required to allow all paths

### Verify It's Working

1. Open your app: `http://localhost:8000`
2. Open browser console (F12)
3. Check for Google Maps errors
4. If you see "RefererNotAllowedMapError", the restrictions haven't propagated yet (wait 1-2 minutes and refresh)

### Common Issues

**"Invalid website domain" error:**
- Make sure you're using the exact format: `http://localhost:8000/*`
- Don't include `https://` for localhost
- Don't use wildcards in the port number

**Still getting errors after adding:**
- Wait 1-2 minutes for changes to propagate
- Clear browser cache and refresh
- Check that you're using the correct API key in `config/config.js`
- Verify the API key restrictions are set to "HTTP referrers" not "IP addresses"
