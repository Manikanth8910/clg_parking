const express = require("express");
const app = express();
const bodyParser = require("body-parser");
const cors = require("cors");
const { createProxyMiddleware } = require("http-proxy-middleware");

// Middleware
app.use(bodyParser.json());
app.use(cors());

// Example route
app.get("/api/hello", (req, res) => {
  res.json({ message: "Hello from the backend!" });
});

// Proxy other routes to the backend logic
app.use(
  "/api",
  createProxyMiddleware({
    target: "http://localhost:6202", // Replace with your backend logic
    changeOrigin: true,
  })
);

module.exports = app;