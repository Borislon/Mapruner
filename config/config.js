// Configuration Template
// Copy this file to config.js and fill in your actual API keys

const CONFIG = {
    // Firebase Configuration
    // Get these from Firebase Console > Project Settings > General > Your apps
    firebase: {
        apiKey: "AIzaSyBN2WTPIv1uwssyFwQNvG38dN4Wg929DGU",
        authDomain: "maprunner-4be36.firebaseapp.com",
        databaseURL: "https://maprunner-4be36-default-rtdb.europe-west1.firebasedatabase.app",
        projectId: "maprunner-4be36",
        storageBucket: "maprunner-4be36.firebasestorage.app",
        messagingSenderId: "420289980804",
        appId: "1:420289980804:web:cf5053924f36163480d5d1",
        measurementId: "G-E3PTW6PGM9"
    },
    
    // Google Maps API Key
    // Get this from Google Cloud Console > APIs & Services > Credentials
    googleMaps: {
        apiKey: "AIzaSyC1fHMoqOPuxR2Kt5aXfJE2_tYso1VpFpo"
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

