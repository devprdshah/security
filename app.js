require('dotenv').config();
const mongoose = require("mongoose");

const createApp = require("./src/app");

const PORT = process.env.PORT || 3000;
const MONGO_URL = process.env.MONGO_URL || "mongodb://localhost:27017/userDB";

mongoose.connect(MONGO_URL);

const app = createApp();

app.listen(PORT, function () {
    console.log("Server started on port " + PORT + ".");
});
