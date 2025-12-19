// Configuration Template
// Copy this file to config.js and fill in your actual API keys

const CONFIG = {
    // Firebase Configuration
    // Get these from Firebase Console > Project Settings > General > Your apps
    firebase: {
        apiKey: "AIzaSyCkrG04NHP1Sho8i49Ch4mbzm0mxPSZm7o",
        authDomain: "maps-c9dfe.firebaseapp.com",
        databaseURL: "https://maps-c9dfe-default-rtdb.europe-west1.firebasedatabase.app",
        projectId: "maps-c9dfe",
        storageBucket: "maps-c9dfe.firebasestorage.app",
        messagingSenderId: "488341852617",
        appId: "1:488341852617:web:5187b98de1e471b62d1818"
    },
    
    // Google Maps API Key
    // Get this from Google Cloud Console > APIs & Services > Credentials
    googleMaps: {
        apiKey: "AIzaSyAlDsveF-X8ICwKR0YuPuwffHLw-zBvvro"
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

