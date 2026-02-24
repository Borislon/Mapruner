// W3C Geolocation API Module

let watchId = null;
let lastUpdateTime = 0;
let minUpdateInterval = getDefaultInterval();

function getDefaultInterval() {
    const presets = CONFIG && CONFIG.rateLimit && CONFIG.rateLimit.presets;
    const presetKey = CONFIG && CONFIG.rateLimit && CONFIG.rateLimit.defaultPreset;
    if (presets && presetKey && presets[presetKey]) {
        return presets[presetKey].minUpdateInterval || 2000;
    }
    return 2000;
}

function setMinUpdateInterval(interval) {
    if (typeof interval === 'number' && interval > 0) {
        minUpdateInterval = interval;
    }
}

function getMinUpdateInterval() {
    return minUpdateInterval;
}

/**
 * Request location permission and get current position
 * Uses a two-stage approach: first tries fast/cached, then high accuracy
 * @param {Function} successCallback - Callback with position data
 * @param {Function} errorCallback - Callback with error
 * @returns {Promise<Object>} Position object
 */
function getCurrentPosition(successCallback, errorCallback) {
    if (!navigator.geolocation) {
        const error = new Error('Geolocation is not supported by this browser');
        if (errorCallback) errorCallback(error);
        return Promise.reject(error);
    }
    
    return new Promise((resolve, reject) => {
        // First try: fast/cached position (low accuracy, allows cached)
        const fastOptions = {
            enableHighAccuracy: false,
            timeout: 5000,
            maximumAge: 60000 // Accept positions up to 1 minute old
        };
        
        // Second try: high accuracy with longer timeout
        const accurateOptions = {
            enableHighAccuracy: true,
            timeout: 30000, // 30 seconds for high accuracy
            maximumAge: 10000
        };
        
        // Try fast first, then accurate
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const location = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    accuracy: position.coords.accuracy,
                    timestamp: position.timestamp
                };
                
                if (successCallback) successCallback(location);
                resolve(location);
            },
            (fastError) => {
                // Fast method failed, try accurate method with longer timeout
                
                navigator.geolocation.getCurrentPosition(
                    (position) => {
                        const location = {
                            lat: position.coords.latitude,
                            lng: position.coords.longitude,
                            accuracy: position.coords.accuracy,
                            timestamp: position.timestamp
                        };
                        
                        if (successCallback) successCallback(location);
                        resolve(location);
                    },
                    (error) => {
                        const errorMessage = getGeolocationErrorMessage(error);
                        if (errorCallback) errorCallback(error, errorMessage);
                        reject(error);
                    },
                    accurateOptions
                );
            },
            fastOptions
        );
    });
}

/**
 * Start watching position with throttling
 * @param {Function} successCallback - Callback with position data
 * @param {Function} errorCallback - Callback with error
 * @returns {number} Watch ID
 */
function watchPosition(successCallback, errorCallback) {
    if (!navigator.geolocation) {
        const error = new Error('Geolocation is not supported by this browser');
        if (errorCallback) errorCallback(error, 'Geolocation not supported');
        return null;
    }
    
    const options = {
        enableHighAccuracy: true,
        timeout: 30000, // Increased to 30 seconds to prevent timeout errors
        maximumAge: 15000 // Accept cached position up to 15 seconds old
    };
    
    watchId = navigator.geolocation.watchPosition(
        (position) => {
            const now = Date.now();
            
            // Throttle updates
            if (now - lastUpdateTime < minUpdateInterval) {
                return;
            }
            
            lastUpdateTime = now;
            
            const location = {
                lat: position.coords.latitude,
                lng: position.coords.longitude,
                accuracy: position.coords.accuracy,
                timestamp: position.timestamp
            };
            
            // Validate coordinates
            if (isValidCoordinates(location.lat, location.lng)) {
                if (successCallback) successCallback(location);
            } else {
                const error = new Error('Invalid coordinates received');
                if (errorCallback) errorCallback(error, 'Invalid coordinates');
            }
        },
        (error) => {
            const errorMessage = getGeolocationErrorMessage(error);
            if (errorCallback) errorCallback(error, errorMessage);
        },
        options
    );
    
    return watchId;
}

/**
 * Stop watching position
 */
function clearWatch() {
    if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
        lastUpdateTime = 0;
    }
}

/**
 * Validate coordinates
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @returns {boolean} True if valid
 */
function isValidCoordinates(lat, lng) {
    return typeof lat === 'number' && 
           typeof lng === 'number' &&
           !isNaN(lat) && !isNaN(lng) &&
           lat >= -90 && lat <= 90 &&
           lng >= -180 && lng <= 180;
}

/**
 * Get user-friendly error message from Geolocation error
 * @param {Object} error - Geolocation error object
 * @returns {string} Error message
 */
function getGeolocationErrorMessage(error) {
    switch (error.code) {
        case error.PERMISSION_DENIED:
            return 'Location permission denied. Please enable location access in your browser settings.';
        case error.POSITION_UNAVAILABLE:
            return 'Location information unavailable. Please check your GPS/Wi-Fi settings.';
        case error.TIMEOUT:
            return 'Location request timed out. Please try again.';
        default:
            return 'An unknown error occurred while getting your location.';
    }
}

/**
 * Check if geolocation is supported
 * @returns {boolean} True if supported
 */
function isGeolocationSupported() {
    return 'geolocation' in navigator;
}

/**
 * Check geolocation permission state using Permissions API
 * @returns {Promise<string>} Promise resolving to 'granted', 'denied', or 'prompt'
 */
async function checkPermissionState() {
    if (!navigator.permissions || !navigator.permissions.query) {
        // Permissions API not available, return 'prompt' as default
        return Promise.resolve('prompt');
    }
    
    try {
        const result = await navigator.permissions.query({ name: 'geolocation' });
        return result.state;
    } catch (error) {
        // Permissions API query failed, return 'prompt' as default
        return 'prompt';
    }
}

// Export to global scope
window.Geolocation = {
    getCurrentPosition,
    watchPosition,
    clearWatch,
    isValidCoordinates,
    isGeolocationSupported,
    getGeolocationErrorMessage,
    setMinUpdateInterval,
    getMinUpdateInterval,
    checkPermissionState
};

