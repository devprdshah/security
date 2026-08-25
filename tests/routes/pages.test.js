jest.mock("../../src/models/user", () => {
    let sequence = 0;

    function MockUser(doc) {
        Object.assign(this, doc);
        // mongoose documents always carry an id, which passport serializes.
        this.id = "new-user-" + (sequence += 1);
    }

    MockUser.register = jest.fn();
    MockUser.createStrategy = jest.fn();
    MockUser.findById = jest.fn();
    MockUser.findOrCreate = jest.fn();

    return MockUser;
});

const request = require("supertest");

const User = require("../../src/models/user");
const createApp = require("../../src/app");
const MockLocalStrategy = require("../helpers/mockLocalStrategy");

const AUTHENTICATED_USER = { id: "user-1", username: "dev" };

// The local strategy is registered on the passport singleton once, and each test
// decides how it should behave.
let localVerify = () => AUTHENTICATED_USER;
User.createStrategy.mockReturnValue(new MockLocalStrategy((req) => localVerify(req)));

const app = createApp();

beforeEach(() => {
    localVerify = () => AUTHENTICATED_USER;
    User.register.mockReset();
    User.findById.mockReset();
    User.findById.mockImplementation((id, cb) => cb(null, AUTHENTICATED_USER));
});

describe("public pages", () => {
    it.each([
        ["/", "Don't keep your secrets"],
        ["/login", "<h1>Login</h1>"],
        ["/register", "<h1>Register</h1>"]
    ])("renders %s", async (path, heading) => {
        const response = await request(app).get(path);

        expect(response.status).toBe(200);
        expect(response.text).toContain(heading);
    });
});

describe("GET /secrets", () => {
    it("redirects anonymous visitors to the login page", async () => {
        const response = await request(app).get("/secrets");

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe("/login");
    });

    it("renders the secrets page for an authenticated session", async () => {
        const agent = request.agent(app);

        await agent.post("/login").type("form").send({
            username: "dev",
            password: "password123"
        });

        const response = await agent.get("/secrets");

        expect(response.status).toBe(200);
        expect(response.text).toContain("You've Discovered My Secret!");
    });
});

describe("GET /logout", () => {
    it("clears the session and redirects home", async () => {
        const agent = request.agent(app);

        await agent.post("/login").type("form").send({
            username: "dev",
            password: "password123"
        });

        const logout = await agent.get("/logout");
        expect(logout.status).toBe(302);
        expect(logout.headers.location).toBe("/");

        const secrets = await agent.get("/secrets");
        expect(secrets.headers.location).toBe("/login");
    });
});

describe("POST /register", () => {
    it("registers the user and redirects to the secrets page", async () => {
        User.register.mockImplementation((doc, password, cb) => cb(null, AUTHENTICATED_USER));

        const response = await request(app).post("/register").type("form").send({
            username: "dev",
            password: "password123"
        });

        expect(User.register).toHaveBeenCalledWith(
            { username: "dev" },
            "password123",
            expect.any(Function)
        );
        expect(response.status).toBe(302);
        expect(response.headers.location).toBe("/secrets");
    });

    it("redirects back to the register page when registration fails", async () => {
        User.register.mockImplementation((doc, password, cb) => cb(new Error("taken")));

        const response = await request(app).post("/register").type("form").send({
            username: "dev",
            password: "password123"
        });

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe("/register");
    });
});

describe("POST /login", () => {
    it("redirects to the secrets page on valid credentials", async () => {
        const response = await request(app).post("/login").type("form").send({
            username: "dev",
            password: "password123"
        });

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe("/secrets");
    });

    it("responds with unauthorized when the strategy rejects the credentials", async () => {
        localVerify = () => null;

        const response = await request(app).post("/login").type("form").send({
            username: "dev",
            password: "wrong"
        });

        expect(response.status).toBe(401);
    });
});

describe("oauth entry points", () => {
    it.each([
        ["/auth/google", "accounts.google.com"],
        ["/auth/facebook", "facebook.com"]
    ])("redirects %s to the provider", async (path, host) => {
        const response = await request(app).get(path);

        expect(response.status).toBe(302);
        expect(response.headers.location).toContain(host);
    });
});
