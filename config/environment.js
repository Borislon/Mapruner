// Environment Configuration
// Switch between 'local' and 'hosted' modes easily
// When hosting is back up, change ENVIRONMENT to 'hosted'

const ENVIRONMENT = 'hosted'; // Set to 'local' for local development

const ENV_CONFIG = {
    local: {
        // Local development settings
        baseUrl: 'http://localhost:8000',
        isLocal: true,
        debug: true
    },
    hosted: {
        // Production/hosted settings
        // Automatically detects the current URL (works with Railway or any hosting)
        baseUrl: typeof window !== 'undefined' ? window.location.origin : 'https://your-app-name.up.railway.app',
        isLocal: false,
        debug: false
    }
};

// Get current environment config
const CURRENT_ENV = ENV_CONFIG[ENVIRONMENT] || ENV_CONFIG.local;

// Export to global scope
if (typeof window !== 'undefined') {
    window.ENV = CURRENT_ENV;
    window.ENVIRONMENT = ENVIRONMENT;
}
