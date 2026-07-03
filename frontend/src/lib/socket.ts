import { io, Socket } from 'socket.io-client';

import { STORAGE_KEYS } from '@/lib/constants';
import API_CONFIG from './api-config';

const SOCKET_URL = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace('/api', '')
  : window.location.origin;

let socket: Socket | null = null;

export const getSocket = (): Socket => {
  if (!socket) {
    const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    socket = io(SOCKET_URL, {
      auth: {
        token: token
      },
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => {
      console.log('Connected to real-time server');
    });

    socket.on('disconnect', () => {
      console.log('Disconnected from real-time server');
    });

    socket.on('connect_error', (err) => {
      console.error('Socket connection error:', err.message);
    });
  }
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
