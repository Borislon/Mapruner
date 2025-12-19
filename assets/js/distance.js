// Distance Calculation Module - Haversine Formula

/**
 * Convert degrees to radians
 * @param {number} degrees - Angle in degrees
 * @returns {number} Angle in radians
 */
function toRadians(degrees) {
    return degrees * (Math.PI / 180);
}

/**
 * Calculate the great-circle distance between two points on Earth using Haversine formula
 * @param {number} lat1 - Latitude of first point in degrees
 * @param {number} lon1 - Longitude of first point in degrees
 * @param {number} lat2 - Latitude of second point in degrees
 * @param {number} lon2 - Longitude of second point in degrees
 * @returns {number} Distance in kilometers
 */
function haversineDistance(lat1, lon1, lat2, lon2) {
    // Validate inputs
    if (typeof lat1 !== 'number' || typeof lon1 !== 'number' || 
        typeof lat2 !== 'number' || typeof lon2 !== 'number') {
        return null;
    }
    
    // Check for invalid coordinates
    if (isNaN(lat1) || isNaN(lon1) || isNaN(lat2) || isNaN(lon2)) {
        return null;
    }
    
    // Check for same location
    if (lat1 === lat2 && lon1 === lon2) {
        return 0;
    }
    
    const R = 6371; // Earth's radius in kilometers
    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    
    return distance;
}

/**
 * Format distance for display
 * @param {number} distanceKm - Distance in kilometers
 * @returns {Object} Formatted distance with value and unit
 */
function formatDistance(distanceKm) {
    if (distanceKm === null || distanceKm === undefined || isNaN(distanceKm)) {
        return { value: '---', unit: '' };
    }
    
    if (distanceKm < 1) {
        // Show in meters if less than 1km
        const meters = Math.round(distanceKm * 1000);
        return { value: meters.toString(), unit: 'm' };
    } else if (distanceKm < 10) {
        // Show 2 decimal places for distances less than 10km
        return { value: distanceKm.toFixed(2), unit: 'km' };
    } else {
        // Show 1 decimal place for longer distances
        return { value: distanceKm.toFixed(1), unit: 'km' };
    }
}

// Export functions to global scope
window.DistanceCalculator = {
    haversineDistance,
    formatDistance,
    toRadians
};

