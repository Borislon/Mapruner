// Configuration Template
// Copy this file to config.js and fill in your actual API keys

const CONFIG = {
    // Firebase Configuration
    // Get these from Firebase Console > Project Settings > General > Your apps
    firebase: {
        apiKey: "YOUR_FIREBASE_API_KEY",
        authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
        databaseURL: "https://YOUR_PROJECT_ID-default-rtdb.europe-west1.firebasedatabase.app",
        projectId: "YOUR_PROJECT_ID",
        storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
        messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
        appId: "YOUR_APP_ID",
        measurementId: "YOUR_MEASUREMENT_ID"
    },
    
    // Google Maps API Key
    // Get this from Google Cloud Console > APIs & Services > Credentials
    googleMaps: {
        apiKey: "YOUR_GOOGLE_MAPS_API_KEY"
    },
    
    // Rate Limiting Configuration
    rateLimit: {
        defaultPreset: 'medium',
        presets: {
            fast: {
                label: 'Fast (1-2s)',
                maxUpdatesPerSecond: 1,
                minUpdateInterval: 1000
            },
            medium: {
                label: 'Medium (3-5s)',
                maxUpdatesPerSecond: 0.5,
                minUpdateInterval: 2000
            }
        }
    }
};

