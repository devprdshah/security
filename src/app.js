const path = require("path");
const express = require("express");
const bodyParser = require("body-parser");
const session = require("express-session");
const passport = require("passport");

const { configurePassport } = require("./config/passport");
const routes = require("./routes");

const ROOT_DIR = path.join(__dirname, "..");

function createApp() {
    const app = express();

    app.use(express.static(path.join(ROOT_DIR, "public")));
    app.set("view engine", "ejs");
    app.set("views", path.join(ROOT_DIR, "views"));
    app.use(bodyParser.urlencoded({ extended: true }));

    app.use(session({
        secret: process.env.SECRET,
        resave: false,
        saveUninitialized: false
    }));

    app.use(passport.initialize());
    app.use(passport.session());

    configurePassport(passport);

    app.use(routes);

    return app;
}

module.exports = createApp;
