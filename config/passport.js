const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const prisma = require('../lib/prisma');

const clientID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();

/** Absolute callback URL avoids wrong host/port when the API sits behind the Vite proxy. */
function googleCallbackURL() {
    const explicit = (process.env.GOOGLE_CALLBACK_URL || '').trim();
    if (explicit) {
        console.log(`ℹ️  Using explicit GOOGLE_CALLBACK_URL: ${explicit}`);
        return explicit;
    }
    const client = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
    const fallBack = `${client}/api/auth/google/callback`;
    console.log(`ℹ️  Using fallback GOOGLE_CALLBACK_URL: ${fallBack}`);
    return fallBack;
}

const googleOAuthEnabled = Boolean(clientID && clientSecret);
const callbackURL = googleCallbackURL();

if (googleOAuthEnabled) {
    console.log(`🚀 Google OAuth Strategy Initialized with Callback: ${callbackURL}`);
    passport.use(
        new GoogleStrategy(
            {
                clientID,
                clientSecret,
                callbackURL,
                proxy: true
            },
            async (accessToken, refreshToken, profile, done) => {
                try {
                    const email = profile.emails?.[0]?.value;
                    if (!email) {
                        return done(null, false, { message: 'Google did not return an email for this account.' });
                    }
                    const googleId = profile.id;
                    const name = profile.displayName;
                    const avatar = profile.photos?.[0]?.value;

                    let user = await prisma.user.findUnique({
                        where: { googleId }
                    });

                    if (user) {
                        return done(null, user);
                    }

                    user = await prisma.user.findUnique({
                        where: { email }
                    });

                    if (user) {
                        user = await prisma.user.update({
                            where: { email },
                            data: {
                                googleId,
                                avatar: user.avatar || avatar,
                                name: user.name || name
                            }
                        });
                        return done(null, user);
                    }

                    user = await prisma.user.create({
                        data: {
                            email,
                            googleId,
                            name,
                            avatar,
                            role: 'user'
                        }
                    });

                    return done(null, user);
                } catch (err) {
                    return done(err, null);
                }
            }
        )
    );
} else {
    console.warn(
        '⚠️  Google OAuth is disabled: set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in BackEnd/.env'
    );
}

passport.googleOAuthEnabled = googleOAuthEnabled;

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
    try {
        const user = await prisma.user.findUnique({ where: { id } });
        done(null, user);
    } catch (err) {
        done(err, null);
    }
});

module.exports = passport;
