require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const passport = require("passport");
const passportLocalMongoose = require("passport-local-mongoose").default;
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const FacebookStrategy = require("passport-facebook").Strategy;

const isProduction = process.env.NODE_ENV === "production";
const port = Number(process.env.PORT) || 3000;
const baseUrl = process.env.BASE_URL || `http://localhost:${port}`;
const mongoUrl = process.env.MONGODB_URI || "mongodb://localhost:27017/userDB";

if (!process.env.SESSION_SECRET) {
    console.error("SESSION_SECRET is not set. Refusing to start with a default session secret.");
    process.exit(1);
}

const app = express();

if (isProduction) {
    app.set("trust proxy", 1);
}

app.use(helmet());
app.use(express.static("public"));
app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: false, limit: "10kb" }));

app.use(session({
    name: "sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProduction,
        maxAge: 1000 * 60 * 60 * 24
    }
}));

app.use(passport.initialize());
app.use(passport.session());

mongoose.set("sanitizeFilter", true);
mongoose.connect(mongoUrl).catch(function (err) {
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
});

const userSchema = new mongoose.Schema({
    email: String,
    googleId: String,
    facebookId: String
});

userSchema.plugin(passportLocalMongoose, { limitAttempts: true, maxAttempts: 10 });

const User = new mongoose.model("User", userSchema);

passport.use(User.createStrategy());

passport.serializeUser(function (user, done) {
    done(null, user.id);
});

passport.deserializeUser(async function (id, done) {
    try {
        done(null, await User.findById(id));
    } catch (err) {
        done(err);
    }
});

// Links an OAuth identity to a user account, creating one on first login.
async function findOrCreateOauthUser(idField, providerId) {
    const existing = await User.findOne({ [idField]: providerId });
    if (existing) {
        return existing;
    }
    return User.create({ [idField]: providerId, username: `${idField}:${providerId}` });
}

function oauthVerify(idField) {
    return function (accessToken, refreshToken, profile, cb) {
        findOrCreateOauthUser(idField, profile.id).then(function (user) {
            cb(null, user);
        }, cb);
    };
}

const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const facebookEnabled = Boolean(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET);

if (googleEnabled) {
    passport.use(new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: `${baseUrl}/auth/google/secrets`,
        userProfileURL: "https://www.googleapis.com/oauth2/v3/userinfo"
    }, oauthVerify("googleId")));
}

if (facebookEnabled) {
    passport.use(new FacebookStrategy({
        clientID: process.env.FACEBOOK_APP_ID,
        clientSecret: process.env.FACEBOOK_APP_SECRET,
        callbackURL: `${baseUrl}/auth/facebook/secrets`
    }, oauthVerify("facebookId")));
}

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-7",
    legacyHeaders: false
});

function ensureAuthenticated(req, res, next) {
    if (req.isAuthenticated()) {
        return next();
    }
    res.redirect("/login");
}

// Rejects non-string or out-of-range credentials so that request bodies cannot
// smuggle query operators into the user lookup.
function validateCredentials(redirectTo) {
    return function (req, res, next) {
        const { username, password } = req.body;
        const valid = typeof username === "string" &&
            typeof password === "string" &&
            username.length > 0 && username.length <= 254 &&
            password.length >= 8 && password.length <= 128;
        if (!valid) {
            return res.redirect(redirectTo);
        }
        next();
    };
}

function strategyRoute(enabled, handler) {
    return function (req, res, next) {
        if (!enabled) {
            return res.redirect("/login");
        }
        handler(req, res, next);
    };
}

app.get("/", function (req, res) {
    res.render("home");
});

app.get("/auth/google", strategyRoute(googleEnabled,
    passport.authenticate("google", { scope: ["profile"] })));

app.get("/auth/google/secrets", strategyRoute(googleEnabled,
    passport.authenticate("google", { failureRedirect: "/login" })),
    function (req, res) {
        res.redirect("/secrets");
    });

app.get("/auth/facebook", strategyRoute(facebookEnabled,
    passport.authenticate("facebook")));

app.get("/auth/facebook/secrets", strategyRoute(facebookEnabled,
    passport.authenticate("facebook", { failureRedirect: "/login" })),
    function (req, res) {
        res.redirect("/secrets");
    });

app.get("/login", function (req, res) {
    res.render("login");
});

app.get("/register", function (req, res) {
    res.render("register");
});

app.get("/secrets", ensureAuthenticated, function (req, res) {
    res.render("secrets");
});

app.post("/logout", function (req, res, next) {
    req.logout(function (err) {
        if (err) {
            return next(err);
        }
        req.session.destroy(function () {
            res.clearCookie("sid");
            res.redirect("/");
        });
    });
});

app.post("/register", authLimiter, validateCredentials("/register"), async function (req, res, next) {
    try {
        const user = await User.register({ username: req.body.username }, req.body.password);
        req.login(user, function (err) {
            if (err) {
                return next(err);
            }
            res.redirect("/secrets");
        });
    } catch (err) {
        res.redirect("/register");
    }
});

app.post("/login", authLimiter, validateCredentials("/login"),
    passport.authenticate("local", { failureRedirect: "/login" }),
    function (req, res) {
        res.redirect("/secrets");
    });

app.use(function (err, req, res, next) {
    console.error(err);
    res.status(500).send("Something went wrong.");
});

app.listen(port, function () {
    console.log(`Server started on port ${port}.`);
});
