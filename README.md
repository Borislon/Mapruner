# Real-Time Location Tracking MVP

A real-time location tracking application that enables multiple users to see each other's locations on a shared map. Built with Firebase, Google Maps API, and vanilla JavaScript.

## Features

- **Real-time Location Tracking**: Continuous GPS tracking using W3C Geolocation API
- **Multi-user Support**: See all connected users on a shared map
- **Distance Calculations**: Calculate distances between users using Haversine formula
- **Mobile-First Design**: Fully responsive design optimized for mobile devices
- **Firebase Integration**: Anonymous authentication and Realtime Database for real-time updates
- **Google Maps Integration**: Interactive map with custom markers for each user
- **Session POIs (MVP)**: Share temporary points of interest that stay visible to everyone until the creator leaves

## Prerequisites

- Firebase project with:
  - Anonymous Authentication enabled
  - Realtime Database created
  - Security rules configured (see `firebase-security-rules.json`)
- Google Maps API key with:
  - Maps JavaScript API enabled
  - Geocoding API enabled (for map click feature)
  - Places API enabled (for search feature)
  - API key restrictions configured (HTTP referrers for HTTPS origins)

## Setup Instructions

### 1. Clone or Download the Project

```bash
git clone <repository-url>
cd misho
```

### 2. Configure Firebase

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or select an existing one
3. Enable **Anonymous Authentication**:
   - Go to Authentication > Sign-in method
   - Enable Anonymous authentication
4. Create **Realtime Database**:
   - Go to Realtime Database
   - Create database (start in test mode, then update rules)
   - Copy your database URL
5. Get Firebase configuration:
   - Go to Project Settings > General
   - Scroll to "Your apps" section
   - Copy the Firebase configuration object
6. **For Production Deployment** (Railway, custom domain, etc.):
   - Go to Authentication > Settings tab (not Sign-in method)
   - Scroll down to **Authorized domains** section
   - Click **Add domain** button
   - Enter ONLY the domain name (no `https://`, no trailing slash):
     - For Railway: `mapruner-production.up.railway.app` (your actual Railway domain)
     - For custom domain: `yourdomain.com`
   - Click **Add**
   - **Important**: Do NOT change `authDomain` in your config.js - keep it as `your-project.firebaseapp.com`
   - Wait 1-2 minutes for changes to propagate

### 3. Configure Google Maps & Places APIs

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Enable **Maps JavaScript API**, **Places API**, and **Geocoding API**
4. Create API key:
   - Go to APIs & Services > Credentials
   - Create API key
   - Restrict the key:
     - Application restrictions: HTTP referrers (Websites)
     - Add your domains:
       - For localhost testing: `http://localhost:*`
       - For Railway deployment: `https://your-app-name.up.railway.app/*` (replace with your actual Railway URL)
       - For custom domain: `https://yourdomain.com/*`
     - API restrictions: Restrict to **Maps JavaScript API**, **Places API**, and **Geocoding API**

### 4. Configure Application

1. Copy the configuration template:
   ```bash
   cp config/config.example.js config/config.js
   ```

2. Edit `config/config.js` and add your credentials:
   ```javascript
   const CONFIG = {
       firebase: {
           apiKey: "YOUR_FIREBASE_API_KEY",
           authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
           databaseURL: "https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com",
           projectId: "YOUR_PROJECT_ID",
           storageBucket: "YOUR_PROJECT_ID.appspot.com",
           messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
           appId: "YOUR_APP_ID"
       },
       googleMaps: {
           apiKey: "YOUR_GOOGLE_MAPS_API_KEY"
       }
   };
   ```

### 5. Set Up Firebase Security Rules

1. Go to Firebase Console > Realtime Database > Rules
2. Copy the rules from `firebase-security-rules.json`
3. Paste and publish the rules

### 6. Run the Application (Local Development)

Because Google Maps APIs restrict usage from direct file paths (`file://`), you must run a local web server to use the application features.

**Using Python (Recommended)**

If you have Python installed (check by running `python --version` in terminal):

1. Open a terminal/command prompt in the project folder.
2. Run the simple HTTP server:
   ```bash
   # Python 3
   python -m http.server 8000
   
   # Python 2
   python -m SimpleHTTPServer 8000
   ```
3. Open your browser and go to: `http://localhost:8000`

**If you don't have Python:**

- You can install [Python](https://www.python.org/downloads/)
- Or use any other local server tool (e.g., VS Code "Live Server" extension, Node.js `http-server`)

### 7. Deploy

#### Option A: Firebase Hosting (Recommended)

1. Install Firebase CLI:
   ```bash
   npm install -g firebase-tools
   ```

2. Login to Firebase:
   ```bash
   firebase login
   ```

3. Initialize Firebase Hosting:
   ```bash
   firebase init hosting
   ```

4. Configure hosting:
   - Public directory: `.` (root)
   - Single-page app: No
   - Set up automatic builds: No

5. Deploy:
   ```bash
   firebase deploy --only hosting
   ```

#### Option B: Railway Deployment

1. Create a Railway account at [railway.app](https://railway.app)
2. Create a new project
3. Connect your GitHub repository or deploy from local files
4. Railway will automatically detect the `package.json` and use the `serve` package
5. **Important**: After deployment, configure both Google Maps and Firebase:

   **Google Maps API Configuration:**
   - Go to [Google Cloud Console](https://console.cloud.google.com/) > APIs & Services > Credentials
   - Edit your API key
   - Under "Application restrictions" > "HTTP referrers", add:
     - `https://your-app-name.up.railway.app/*` (your Railway URL)
     - `https://*.up.railway.app/*` (if you want to allow all Railway subdomains)
   - Save changes

   **Firebase Configuration:**
   - Go to [Firebase Console](https://console.firebase.google.com/) > Your Project
   - Go to **Authentication** > **Settings** > **Authorized domains**
   - Click **Add domain**
   - Add your Railway domain: `your-app-name.up.railway.app` (without `https://`)
   - Click **Add**
   - This allows Firebase Anonymous Authentication to work from your Railway URL

6. Your app will be available at `https://your-app-name.up.railway.app`

#### Option C: Any HTTPS Hosting

Upload all files to your HTTPS hosting provider. The app requires HTTPS (except for localhost) due to Geolocation API requirements.

## File Structure

```
/
├── index.html                 # Main HTML file
├── assets/
│   ├── css/
│   │   └── styles.css        # Mobile-first CSS styles
│   └── js/
│       ├── app.js            # Main application logic
│       ├── auth.js           # Firebase Anonymous Auth
│       ├── database.js       # Firebase Realtime Database
│       ├── distance.js       # Haversine distance calculations
│       ├── firebase-config.js # Firebase configuration
│       ├── geolocation.js    # W3C Geolocation API
│       └── maps.js           # Google Maps integration
├── config/
│   ├── config.example.js     # Configuration template
│   └── config.js             # Your configuration (create this)
├── firebase-security-rules.json # Firebase security rules
└── README.md                  # This file
```

## Usage

1. Open `index.html` in a browser (or deploy to HTTPS)
2. Grant location permissions when prompted
3. Click "Start Tracking" to begin sharing your location
4. Other users will appear on the map as they connect
5. Distances to other users are calculated and displayed automatically
6. Use the **Session Points of Interest** form (sidebar) to:
   - Name a meetup spot or waypoint
   - Optionally search via Google Places Autocomplete (uses minimal quota; only triggered while typing)
   - Share the coordinates (defaults to your current location)
   - View/remove POIs; entries disappear automatically when their creator leaves the session

> **Note:** Shared POIs live only in-memory + Firebase for the current session. They are cleaned up when the creator disconnects so the free tier is used sparingly.

## Google Places usage (MVP)

- The app loads the Places library solely for Autocomplete and one-shot Place Details when a user searches for a point of interest.
- All requests send a minimal `fields` mask (`name`, `geometry`, `formatted_address`) and reuse a session token to keep the free daily quota low.
- If Places is disabled or quota is exceeded, users can still type coordinates manually; the UI falls back gracefully.

## Security Features

- **Anonymous Authentication**: Each user gets a unique anonymous session
- **Rate Limiting**: Client-side throttling prevents excessive Firebase writes
- **Security Rules**: Firebase rules enforce authentication and rate limits
- **API Key Restrictions**: Google Maps API key restricted to specific domains

## Browser Support

- Chrome/Edge (recommended)
- Firefox
- Safari (iOS and macOS)
- Mobile browsers (iOS Safari, Chrome Mobile)

**Note**: Geolocation API requires HTTPS (except localhost)

## Troubleshooting

### Map doesn't load
- Check Google Maps API key is correct
- Verify API key restrictions allow your domain
- Check browser console for errors

### Location not updating
- Grant location permissions in browser settings
- Check if HTTPS is enabled (required for Geolocation API)
- Verify Firebase configuration is correct

### Users not appearing
- Check Firebase Realtime Database rules
- Verify Anonymous Authentication is enabled
- Check browser console for Firebase errors

### Firebase errors

**Authentication errors (`auth/requests-from-referer-are-blocked`):**
- Go to Firebase Console → Authentication → Settings → Authorized domains
- Add your Railway domain: `mapruner-production.up.railway.app` (without `https://`)
- Wait 1-2 minutes for changes to propagate
- Clear browser cache and try again

**Permission denied errors:**
- Ensure Anonymous Authentication is enabled in Firebase Console
- Verify your Railway domain is in Authorized domains (see above)
- Check that Firebase security rules are published correctly
- Verify Firebase configuration in `config/config.js` matches your project

**General Firebase issues:**
- Check Firebase Console for service status
- Ensure Realtime Database is created and rules are published
- Verify `authDomain` in config.js is your Firebase project domain (e.g., `maps-c9dfe.firebaseapp.com`), NOT your Railway domain

## Development

The app uses vanilla JavaScript with no build tools required. All modules are loaded via script tags and ES6 modules.

### Key Technologies

- **Firebase SDK v10.7.1**: Authentication and Realtime Database
- **Google Maps JavaScript API**: Map rendering and markers
- **W3C Geolocation API**: Location tracking
- **Vanilla JavaScript**: No frameworks or build tools

## License

[Add your license here]

## Support

For issues or questions, please [create an issue](link-to-issues) or contact [your contact info].
