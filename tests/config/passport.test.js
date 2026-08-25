jest.mock("../../src/models/user", () => ({
    findById: jest.fn(),
    findOrCreate: jest.fn(),
    createStrategy: jest.fn()
}));

const User = require("../../src/models/user");
const {
    configurePassport,
    serializeUser,
    deserializeUser,
    verifyGoogle,
    verifyFacebook
} = require("../../src/config/passport");

beforeEach(() => {
    jest.clearAllMocks();
});

describe("serializeUser", () => {
    it("stores only the user id in the session", () => {
        const done = jest.fn();

        serializeUser({ id: "user-1", username: "dev" }, done);

        expect(done).toHaveBeenCalledWith(null, "user-1");
    });
});

describe("deserializeUser", () => {
    it("looks the user up by id and returns it", () => {
        const user = { id: "user-1" };
        User.findById.mockImplementation((id, cb) => cb(null, user));
        const done = jest.fn();

        deserializeUser("user-1", done);

        expect(User.findById).toHaveBeenCalledWith("user-1", expect.any(Function));
        expect(done).toHaveBeenCalledWith(null, user);
    });

    it("propagates lookup errors", () => {
        const error = new Error("db down");
        User.findById.mockImplementation((id, cb) => cb(error, null));
        const done = jest.fn();

        deserializeUser("user-1", done);

        expect(done).toHaveBeenCalledWith(error, null);
    });
});

describe.each([
    ["verifyGoogle", verifyGoogle, "googleId"],
    ["verifyFacebook", verifyFacebook, "facebookId"]
])("%s", (name, verify, idField) => {
    it("finds or creates the user keyed by the provider id", () => {
        const user = { id: "user-1" };
        User.findOrCreate.mockImplementation((query, cb) => cb(null, user));
        const cb = jest.fn();

        verify("access", "refresh", { id: "provider-42" }, cb);

        expect(User.findOrCreate).toHaveBeenCalledWith(
            { [idField]: "provider-42" },
            expect.any(Function)
        );
        expect(cb).toHaveBeenCalledWith(null, user);
    });

    it("propagates findOrCreate errors", () => {
        const error = new Error("db down");
        User.findOrCreate.mockImplementation((query, cb) => cb(error, undefined));
        const cb = jest.fn();

        verify("access", "refresh", { id: "provider-42" }, cb);

        expect(cb).toHaveBeenCalledWith(error, undefined);
    });
});

describe("configurePassport", () => {
    it("registers the local, google and facebook strategies and the session hooks", () => {
        const localStrategy = { name: "local" };
        User.createStrategy.mockReturnValue(localStrategy);
        const passport = {
            use: jest.fn(),
            serializeUser: jest.fn(),
            deserializeUser: jest.fn()
        };

        configurePassport(passport);

        const registered = passport.use.mock.calls.map(([strategy]) => strategy);
        expect(registered[0]).toBe(localStrategy);
        expect(registered.map((strategy) => strategy.name)).toEqual([
            "local",
            "google",
            "facebook"
        ]);
        expect(passport.serializeUser).toHaveBeenCalledWith(serializeUser);
        expect(passport.deserializeUser).toHaveBeenCalledWith(deserializeUser);
    });
});
