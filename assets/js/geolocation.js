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
        const options = {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        };
        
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
            options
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
        timeout: 10000,
        maximumAge: 5000 // Accept cached position up to 5 seconds old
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

// Export to global scope
window.Geolocation = {
    getCurrentPosition,
    watchPosition,
    clearWatch,
    isValidCoordinates,
    isGeolocationSupported,
    getGeolocationErrorMessage,
    setMinUpdateInterval,
    getMinUpdateInterval
};

