function createOAuthVerifier(User, idField) {
    return function verifyOAuthUser(accessToken, refreshToken, profile, done) {
        User.findOrCreate({ [idField]: profile.id }, done);
    };
}

function createLocalAuthRedirect(passport) {
    return function authenticateLocalAndRedirect(req, res) {
        passport.authenticate("local")(req, res, function () {
            redirectToSecrets(req, res);
        });
    };
}

function redirectToSecrets(req, res) {
    res.redirect("/secrets");
}

module.exports = {
    createLocalAuthRedirect,
    createOAuthVerifier,
    redirectToSecrets
};
