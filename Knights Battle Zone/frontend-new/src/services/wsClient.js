import { Client } from "@stomp/stompjs";

function buildBrokerUrl() {
  if (typeof window === "undefined") {
    return "ws://localhost:8080/api/ws";
  }
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/api/ws`;
}

class StompWsManager {
  constructor() {
    this.client = null;
    this.connected = false;
    this.subscriptions = new Map(); // subId -> { destination, callback, stompSub }
    this.connectionListeners = new Set();
    this.nextId = 1;

    if (typeof window !== "undefined") {
      window.addEventListener("kbz:auth-cleared", () => {
        this.disconnect();
      });
      window.addEventListener("kbz:auth-updated", () => {
        if (this.subscriptions.size > 0 && localStorage.getItem("kbz_token")) {
          this.ensureConnected();
        }
      });
    }
  }

  isConnected() {
    return this.connected && Boolean(this.client?.connected);
  }

  onConnectionChange(listener) {
    this.connectionListeners.add(listener);
    listener(this.isConnected());
    return () => {
      this.connectionListeners.delete(listener);
    };
  }

  notifyConnectionListeners() {
    const state = this.isConnected();
    this.connectionListeners.forEach((listener) => {
      try {
        listener(state);
      } catch {
        // ignore listener errors
      }
    });
  }

  ensureConnected() {
    const token = localStorage.getItem("kbz_token");
    if (!token) {
      return;
    }

    if (this.client && (this.client.active || this.client.connected)) {
      return;
    }

    const client = new Client({
      brokerURL: buildBrokerUrl(),
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      beforeConnect: () => {
        const latestToken = localStorage.getItem("kbz_token");
        if (!latestToken) {
          client.deactivate();
          return;
        }
        client.connectHeaders = {
          Authorization: `Bearer ${latestToken}`,
        };
      },
      onConnect: () => {
        this.connected = true;
        this.resubscribeAll();
        this.notifyConnectionListeners();
      },
      onDisconnect: () => {
        this.connected = false;
        this.clearActiveHandles();
        this.notifyConnectionListeners();
      },
      onWebSocketClose: () => {
        this.connected = false;
        this.clearActiveHandles();
        this.notifyConnectionListeners();
      },
      onStompError: () => {
        this.connected = false;
        this.notifyConnectionListeners();
      },
    });

    this.client = client;
    client.activate();
  }

  clearActiveHandles() {
    this.subscriptions.forEach((entry) => {
      entry.stompSub = null;
    });
  }

  resubscribeAll() {
    if (!this.client || !this.client.connected) {
      return;
    }
    this.subscriptions.forEach((entry) => {
      if (!entry.stompSub) {
        entry.stompSub = this.createStompSub(entry.destination, entry.callback);
      }
    });
  }

  createStompSub(destination, callback) {
    if (!this.client || !this.client.connected) {
      return null;
    }
    return this.client.subscribe(destination, (frame) => {
      let payload = frame.body;
      try {
        payload = frame.body ? JSON.parse(frame.body) : null;
      } catch {
        // non-JSON text frame
      }
      callback(payload, frame);
    });
  }

  subscribe(destination, callback) {
    const subId = `sub-${this.nextId++}`;
    const entry = { destination, callback, stompSub: null };
    this.subscriptions.set(subId, entry);

    if (this.isConnected()) {
      entry.stompSub = this.createStompSub(destination, callback);
    } else {
      this.ensureConnected();
    }

    return () => {
      const existing = this.subscriptions.get(subId);
      if (existing?.stompSub) {
        try {
          existing.stompSub.unsubscribe();
        } catch {
          // ignore unsubscribe errors on closed socket
        }
      }
      this.subscriptions.delete(subId);
      if (this.subscriptions.size === 0) {
        this.disconnect();
      }
    };
  }

  publish(destination, body) {
    if (!this.isConnected()) {
      return false;
    }
    this.client.publish({
      destination,
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
    return true;
  }

  disconnect() {
    this.connected = false;
    this.clearActiveHandles();
    if (this.client) {
      const current = this.client;
      this.client = null;
      try {
        current.deactivate();
      } catch {
        // ignore deactivate errors
      }
    }
    this.notifyConnectionListeners();
  }
}

export const wsClient = new StompWsManager();
