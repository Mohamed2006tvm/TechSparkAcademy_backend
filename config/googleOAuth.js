const env = require('./env');

/**
 * Redirect URI sent to Google — must match an entry in Google Cloud Console
 * "Authorized redirect URIs" exactly (including scheme and path, no trailing slash).
 *
 * Production: set GOOGLE_CALLBACK_URL to the public URL that reaches this API route,
 * e.g. https://api.yourdomain.com/api/auth/google/callback
 * or https://www.yourdomain.com/api/auth/google/callback if the frontend proxies /api.
 * If unset, falls back to CLIENT_URL + /api/auth/google/callback.
 */
function resolvedGoogleCallbackUrl() {
    const explicit = (env.GOOGLE_CALLBACK_URL || '').trim();
    if (explicit) {
        return explicit.replace(/\/$/, '');
    }
    const client = env.CLIENT_URL.replace(/\/$/, '');
    return `${client}/api/auth/google/callback`;
}

module.exports = { resolvedGoogleCallbackUrl };
