/**
 * Minimal stand-in for the strategy returned by `User.createStrategy()`, so the
 * routes can be exercised through the real passport middleware chain without a
 * database.
 */
class MockLocalStrategy {
    constructor(verify) {
        this.name = "local";
        this.verify = verify;
    }

    authenticate(req) {
        const user = this.verify(req);

        if (user) {
            this.success(user);
        } else {
            this.fail({ message: "Invalid credentials" }, 401);
        }
    }
}

module.exports = MockLocalStrategy;
