const GoogleStrategy = require("passport-google-oauth20").Strategy;
const FacebookStrategy = require("passport-facebook").Strategy;

const User = require("../models/user");

function serializeUser(user, done) {
    done(null, user.id);
}

function deserializeUser(id, done) {
    User.findById(id, function (err, user) {
        done(err, user);
    });
}

function verifyGoogle(accessToken, refreshToken, profile, cb) {
    User.findOrCreate({ googleId: profile.id }, function (err, user) {
        return cb(err, user);
    });
}

function verifyFacebook(accessToken, refreshToken, profile, cb) {
    User.findOrCreate({ facebookId: profile.id }, function (err, user) {
        return cb(err, user);
    });
}

function configurePassport(passport) {
    passport.use(User.createStrategy());

    passport.serializeUser(serializeUser);
    passport.deserializeUser(deserializeUser);

    passport.use(new GoogleStrategy({
        clientID: process.env.CLIENT_ID,
        clientSecret: process.env.CLIENT_SECRET,
        callbackURL: "http://localhost:3000/auth/google/secrets",
        userProfileURL: "https://www.googleapis.com/oauth2/v3/userinfo"
    }, verifyGoogle));

    passport.use(new FacebookStrategy({
        clientID: process.env.APP_ID,
        clientSecret: process.env.APP_SECRET,
        callbackURL: "http://localhost:3000/auth/facebook/secrets"
    }, verifyFacebook));
}

module.exports = {
    configurePassport,
    serializeUser,
    deserializeUser,
    verifyGoogle,
    verifyFacebook
};
