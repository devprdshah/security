require('dotenv').config();
const express = require("express");
const bodyParser = require("body-parser");
const ejs = require("ejs");
const mongoose = require("mongoose");
const session = require("express-session");
const passport = require("passport");
const passportLocalMongoose = require("passport-local-mongoose");
const { framework } = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const findOrCreate = require("mongoose-findorcreate");
const { kStringMaxLength } = require("buffer");

const FacebookStrategy = require("passport-facebook").Strategy;




const app = express();

app.use(express.static("public"));
app.set('view engine', 'ejs');
app.use(bodyParser.urlencoded({ extended: true }));

const missingEnv = ["SECRET", "CLIENT_ID", "CLIENT_SECRET", "APP_ID", "APP_SECRET"].filter(function (name) {
    return !process.env[name];
});

if (missingEnv.length > 0) {
    console.error("Missing required environment variables: " + missingEnv.join(", "));
    process.exit(1);
}

app.use(session({
    secret: process.env.SECRET,
    resave: false,
    saveUninitialized: false
}));

app.use(passport.initialize());
app.use(passport.session());



const userSchema = new mongoose.Schema({
    email: String,
    password: String,
    googleId: String,
    facebookId: String

});


userSchema.plugin(passportLocalMongoose);
userSchema.plugin(findOrCreate);


const User = new mongoose.model("User", userSchema);


passport.use(User.createStrategy());


passport.serializeUser(function (user, done) {
    done(null, user.id);
});

passport.deserializeUser(function (id, done) {
    User.findById(id)
        .then(function (user) {
            done(null, user);
        })
        .catch(done);
});


//strategy for google

passport.use(new GoogleStrategy({
    clientID: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
    callbackURL: "http://localhost:3000/auth/google/secrets",
    userProfileURL: "https://www.googleapis.com/oauth2/v3/userinfo"

},
    function (accessToken, refreshToken, profile, cb) {
        User.findOrCreate({ googleId: profile.id }, function (err, user) {
            if (err) {
                return cb(err);
            }
            return cb(null, user);
        });
    }
));



//strategy for facebook


passport.use(new FacebookStrategy({
    clientID: process.env.APP_ID,
    clientSecret: process.env.APP_SECRET,
    callbackURL: "http://localhost:3000/auth/facebook/secrets"
},
    function (accessToken, refreshToken, profile, cb) {
        User.findOrCreate({ facebookId: profile.id }, function (err, user) {
            if (err) {
                return cb(err);
            }
            return cb(null, user);
        });
    }
));





app.get("/", function (req, res) {
    res.render("home");

});


//rouths of google auth

app.get("/auth/google",
    passport.authenticate("google", { scope: ["profile"] }));

app.get("/auth/google/secrets",
    passport.authenticate("google", { failureRedirect: "/login" }),
    function (req, res) {
        // Successful authentication, redirect secrets.
        res.redirect("/secrets");
    });



//routs of facebook

app.get("/auth/facebook",
    passport.authenticate("facebook"));

app.get("/auth/facebook/secrets",
    passport.authenticate("facebook", { failureRedirect: "/login" }),
    function (req, res) {
        // Successful authentication, redirect home.
        res.redirect("/secrets");
    });



app.get("/login", function (req, res) {
    res.render("login");

});

app.get("/register", function (req, res) {
    res.render("register");

});

app.get("/secrets", function (req, res) {
    if (req.isAuthenticated()) {
        res.render("secrets");
    } else {
        res.redirect("/login");
    }

});


app.get("/logout", function (req, res, next) {

    req.logout(function (err) {
        if (err) {
            return next(err);
        }
        res.redirect("/");
    });

});



app.post("/register", function (req, res, next) {

    User.register({ username: req.body.username }, req.body.password, function (err, user) {
        if (err) {
            console.error("Registration failed:", err);
            return res.redirect("/register");
        }

        req.login(user, function (loginErr) {
            if (loginErr) {
                return next(loginErr);
            }
            res.redirect("/secrets");
        });
    });

});


app.post("/login", function (req, res, next) {

    passport.authenticate("local", function (err, user) {
        if (err) {
            return next(err);
        }

        if (!user) {
            return res.redirect("/login");
        }

        req.login(user, function (loginErr) {
            if (loginErr) {
                return next(loginErr);
            }
            res.redirect("/secrets");
        });
    })(req, res, next);

});






app.use(function (req, res) {
    res.status(404).send("Not found.");
});

app.use(function (err, req, res, next) {
    console.error("Unhandled request error:", err);

    if (res.headersSent) {
        return next(err);
    }

    res.status(500).send("Something went wrong. Please try again.");
});

process.on("unhandledRejection", function (reason) {
    console.error("Unhandled promise rejection:", reason);
});

mongoose.connect("mongodb://localhost:27017/userDB")
    .then(function () {
        app.listen(3000, function () {
            console.log("Server started on port 3000.");
        });
    })
    .catch(function (err) {
        console.error("Failed to connect to MongoDB:", err);
        process.exit(1);
    });