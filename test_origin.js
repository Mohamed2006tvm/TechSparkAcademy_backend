
const { URL } = require('url');

function originFromUrl(urlString) {
    if (!urlString || typeof urlString !== 'string') return null;
    try {
        return new URL(urlString.replace(/\/$/, '')).origin;
    } catch {
        return null;
    }
}

function wwwApexVariants(origin) {
    const set = new Set([origin]);
    try {
        const u = new URL(origin);
        const host = u.hostname;
        if (host === 'localhost' || host === '127.0.0.1') return [...set];
        if (host.startsWith('www.')) {
            set.add(`${u.protocol}//${host.slice(4)}`);
        } else {
            set.add(`${u.protocol}//www.${host}`);
        }
    } catch {
        /* ignore */
    }
    return [...set];
}

const CLIENT_URL = 'https://www.techsparkacademy.in/';
const clientOrigin = originFromUrl(CLIENT_URL);
const variants = wwwApexVariants(clientOrigin);

console.log('CLIENT_URL:', CLIENT_URL);
console.log('clientOrigin:', clientOrigin);
console.log('variants:', variants);

const originFromBrowser = 'https://www.techsparkacademy.in';
console.log('Browser Origin:', originFromBrowser);
console.log('Is included?', variants.includes(originFromBrowser));
