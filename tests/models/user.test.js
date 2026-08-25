const User = require("../../src/models/user");

describe("User model", () => {
    it("exposes the declared schema fields", () => {
        const paths = Object.keys(User.schema.paths);

        expect(paths).toEqual(expect.arrayContaining([
            "email",
            "password",
            "googleId",
            "facebookId"
        ]));
    });

    it("registers the passport-local-mongoose plugin", () => {
        expect(typeof User.register).toBe("function");
        expect(typeof User.authenticate).toBe("function");
        expect(typeof User.createStrategy).toBe("function");
        expect(typeof User.serializeUser).toBe("function");
    });

    it("registers the findOrCreate plugin", () => {
        expect(typeof User.findOrCreate).toBe("function");
    });

    it("adds the username and hash fields used for local authentication", () => {
        const paths = Object.keys(User.schema.paths);

        expect(paths).toEqual(expect.arrayContaining(["username", "hash", "salt"]));
    });

    it("is registered once under the User model name", () => {
        expect(User.modelName).toBe("User");
        expect(require("../../src/models/user")).toBe(User);
    });
});
