const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

let io;

function initSocket(server) {
  io = new Server(server, {
    cors: {
      origin: '*', // Adjust this for production to match your frontend URL
      methods: ['GET', 'POST']
    }
  });

  // JWT Authentication Middleware for Socket.io
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication error: Token missing'));
    }

    jwt.verify(token, process.env.JWT_SECRET || 'your_super_secret_key_change_in_production', (err, decoded) => {
      if (err) {
        return next(new Error('Authentication error: Invalid token'));
      }
      
      // Attach user info to socket
      socket.user = decoded;
      
      // Join a role-based room (e.g., 'security', 'faculty', 'admin')
      if (decoded.role) {
        socket.join(decoded.role);
      }
      
      // Join a specific user ID room (e.g., 'user_123')
      if (decoded.id) {
        socket.join(`user_${decoded.id}`);
      }
      
      next();
    });
  });

  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id} (User: ${socket.user.id}, Role: ${socket.user.role})`);

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
}

function getIo() {
  if (!io) {
    throw new Error('Socket.io not initialized!');
  }
  return io;
}

module.exports = { initSocket, getIo };
