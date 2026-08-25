jest.mock("../../src/models/user", () => {
    function MockUser(doc) {
        Object.assign(this, doc);
        this.id = "new-user";
    }

    MockUser.register = jest.fn();
    MockUser.createStrategy = jest.fn(() => ({ name: "local", authenticate() { this.fail(); } }));
    MockUser.findById = jest.fn((id, cb) => cb(null, { id }));
    MockUser.findOrCreate = jest.fn();

    return MockUser;
});

const request = require("supertest");
const passport = require("passport");

const createApp = require("../../src/app");

/**
 * Replaces a provider strategy with one that immediately succeeds or fails, so
 * the callback routes can be exercised without talking to the provider.
 */
class StubOAuthStrategy {
    constructor(name, user) {
        this.name = name;
        this.user = user;
    }

    authenticate() {
        if (this.user) {
            this.success(this.user);
        } else {
            this.fail({ message: "denied" }, 401);
        }
    }
}

const app = createApp();

function stubProvider(name, user) {
    passport.unuse(name);
    passport.use(new StubOAuthStrategy(name, user));
}

describe.each([
    ["google", "/auth/google/secrets"],
    ["facebook", "/auth/facebook/secrets"]
])("%s callback", (provider, callbackPath) => {
    it("redirects to the secrets page after a successful authentication", async () => {
        stubProvider(provider, { id: "user-1" });

        const response = await request(app).get(callbackPath);

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe("/secrets");
    });

    it("redirects to the login page when the provider rejects the user", async () => {
        stubProvider(provider, null);

        const response = await request(app).get(callbackPath);

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe("/login");
    });
});
