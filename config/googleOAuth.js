const env = require('./env');

/**
 * Static redirect URI (startup logs, explicit deployments).
 * When GOOGLE_CALLBACK_URL is unset, uses CLIENT_URL + path (no request context).
 */
function resolvedGoogleCallbackUrl() {
    const explicit = (env.GOOGLE_CALLBACK_URL || '').trim();
    if (explicit) {
        return explicit.replace(/\/$/, '');
    }
    const client = env.CLIENT_URL.replace(/\/$/, '');
    return `${client}/api/auth/google/callback`;
}

/** Public origin for the incoming request (Vercel: x-forwarded-*). */
function publicOriginFromRequest(req) {
    if (!req || !req.get) return null;
    let proto = req.get('x-forwarded-proto');
    if (proto) proto = proto.split(',')[0].trim();
    if (!proto) proto = req.protocol === 'https' ? 'https' : 'http';

    let host = req.get('x-forwarded-host');
    if (host) host = host.split(',')[0].trim();
    if (!host) host = req.get('host');
    if (!host) return null;

    return `${proto}://${host}`;
}

/**
 * redirect_uri Google receives — must match Google Cloud Console exactly.
 *
 * - If GOOGLE_CALLBACK_URL is set → use it (single canonical URI).
 * - Else → derive from this request's host so it matches where the user opened
 *   /api/auth/google (e.g. api.custom.com vs www vs *.vercel.app). Register each
 *   host you use under Authorized redirect URIs, or set GOOGLE_CALLBACK_URL once.
 */
function googleCallbackUrlForRequest(req) {
    const explicit = (env.GOOGLE_CALLBACK_URL || '').trim();
    if (explicit) {
        return explicit.replace(/\/$/, '');
    }
    const origin = publicOriginFromRequest(req);
    if (origin) {
        return `${origin}/api/auth/google/callback`;
    }
    return resolvedGoogleCallbackUrl();
}

module.exports = {
    resolvedGoogleCallbackUrl,
    googleCallbackUrlForRequest,
    publicOriginFromRequest
};
