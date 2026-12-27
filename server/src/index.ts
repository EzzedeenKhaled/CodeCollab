// Creates the HTTP server
import { createServer } from "node:http";
// Reads the cookies of a request
import cookieParser from "cookie-parser";
// Lets the website call the API from another address
import cors from "cors";
// The web framework
import express from "express";
// Tests the database connection
import { connectDatabase } from "@/config/database";
// Settings from the .env file
import { env } from "@/config/env";
// Turns errors into JSON replies
import { errorHandler } from "@/middleware/error-handler";
// Routes for register, login, logout and passwords
import authRoutes from "@/routes/auth.routes";
// Routes for invitations
import invitationsRoutes from "@/routes/invitations.routes";
// Routes for rooms
import roomsRoutes from "@/routes/rooms.routes";
// Routes for the user profile
import usersRoutes from "@/routes/users.routes";
// Starts the live (Socket.IO) part
import { initSocket } from "@/socket";
// Helps to build file paths
import path from "node:path";
// Turns a file URL into a normal path
import { fileURLToPath } from "node:url";

// Create the Express app
const app = express();

// Allow only our website, and allow it to send cookies
app.use(cors({ origin: env.clientUrls, credentials: true }));
// Read JSON bodies up to 300 KB into req.body
app.use(express.json({ limit: "300kb" }));
// Read cookies into req.cookies
app.use(cookieParser());

// Simple address to check that the server is alive
app.get("/api/health", (_req, res) => {
  // Reply that everything is fine
  res.json({ status: "ok" });
});

// Send /api/auth requests to the auth routes
app.use("/api/auth", authRoutes);
// Send /api/users requests to the user routes
app.use("/api/users", usersRoutes);
// Send /api/rooms requests to the room routes
app.use("/api/rooms", roomsRoutes);
// Send /api/invitations requests to the invitation routes
app.use("/api/invitations", invitationsRoutes);

// On the live server, Express also serves the website
if (env.isProduction) {
  // Full path of the built website
  const clientDist = fileURLToPath(
    // The path starts from the built server file (server/dist)
    new URL("../../client/dist", import.meta.url),
  );
  // Serve its files (JS, CSS, images)
  app.use(express.static(clientDist));
  // Any other request that no route answered
  app.use((req, res, next) => {
    // Skip it if it is not a page visit
    if (req.method !== "GET" || req.path.startsWith("/api")) return next();
    // Send index.html, and React shows the right page
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

// Must come last, so it catches errors from everything above
app.use(errorHandler);

// Create the HTTP server around the app
const server = createServer(app);
// Add Socket.IO to the same server
initSocket(server);

// Start listening for requests
server.listen(env.port, async () => {
  // Check the database connection
  await connectDatabase();
  // Show the address in the terminal
  console.log(`Server running on http://localhost:${env.port}`);
});
