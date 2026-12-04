/* Live Updates Service */
import { io, type Socket } from "socket.io-client";

import { apiBaseUrl } from "../api/config";
import { renew } from "../api/client";
import { accessToken, onTokenChange } from "../api/tokens";
import type { Realm } from "../api/types";

/**
 * Live updates from the API over Socket.IO.
 *  - A signed-in realm (listenLive) hears its own events: staff hear new and
 *    moving orders, returns, messages and reviews; a shopper hears their own
 *    orders and returns. It signs in with the realm's access token.
 *  - The storefront (listenShop) needs no sign-in: it only hears which part
 *    of the shop changed, then reads it again through the public API.
 * WebSocket only, so it works across the API's PM2 processes without
 * sticky sessions.
 */

type Handlers = Record<string, (payload: never) => void>;

const connect = (auth?: (cb: (data: object) => void) => void) =>
  io(apiBaseUrl || undefined, { path: "/socket.io", transports: ["websocket"], ...(auth ? { auth } : {}) });

const listen = (socket: Socket, handlers: Handlers) => {
  for (const [event, handler] of Object.entries(handlers)) socket.on(event, handler as (payload: unknown) => void);
};

/**
 * Listen for events in one realm while signed in. Returns a function that
 * stops listening and closes the socket.
 *
 * The token is checked when the socket connects. If it expired while the
 * socket was down, the API refuses it and Socket.IO stops retrying; the
 * socket is then dropped and the token renewed, and the renewed token opens
 * a new one. A token refused twice is left alone until the next sign-in.
 */
export function listenLive(realm: Realm, handlers: Handlers) {
  let socket: Socket | null = null;
  let refused: string | null = null;

  const open = () => {
    const token = accessToken(realm);
    if (socket || !token || token === refused) return;
    // Read on every connect and reconnect, so a renewed token is the one used.
    const next = connect((cb) => cb({ token: accessToken(realm) }));
    socket = next;
    listen(next, handlers);
    next.on("connect", () => {
      refused = null;
    });
    next.on("connect_error", () => {
      // Still active means a network blip that Socket.IO retries itself; inactive means the API refused the token.
      if (next.active || socket !== next) return;
      refused = accessToken(realm);
      close();
      // A renewed token fires onTokenChange below, which opens a new socket.
      void renew(realm);
    });
  };

  const close = () => {
    socket?.close();
    socket = null;
  };

  open();
  // Signing in opens it; signing out (or a refused refresh) closes it.
  const off = onTokenChange((changed, token) => {
    if (changed !== realm) return;
    if (token) open();
    else close();
  });

  return () => {
    off();
    close();
  };
}

/** Listen for storefront events (shop:changed). Anyone can, signed in or not. */
export function listenShop(handlers: Handlers) {
  const socket = connect();
  listen(socket, handlers);
  return () => {
    socket.close();
  };
}
