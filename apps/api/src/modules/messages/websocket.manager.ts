import { WebSocket } from "ws";

interface WebSocketMessage {
  type: string;
  data: unknown;
}

interface AuthenticatedWebSocket extends WebSocket {
  userId?: string;
  isAlive?: boolean;
}

class WebSocketManager {
  private connections: Map<string, Set<AuthenticatedWebSocket>> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;

  constructor() {
    // Start heartbeat check every 30 seconds
    this.heartbeatInterval = setInterval(() => {
      this.checkHeartbeats();
    }, 30000);
  }

  addConnection(userId: string, ws: AuthenticatedWebSocket): void {
    ws.userId = userId;
    ws.isAlive = true;

    if (!this.connections.has(userId)) {
      this.connections.set(userId, new Set());
    }
    this.connections.get(userId)!.add(ws);

    console.log(
      `[WS] User ${userId} connected (${
        this.connections.get(userId)!.size
      } connections)`
    );

    // Setup pong handler for heartbeat
    ws.on("pong", () => {
      ws.isAlive = true;
    });

    // Handle close
    ws.on("close", () => {
      this.removeConnection(userId, ws);
    });

    // Handle errors
    ws.on("error", (error) => {
      console.error(`[WS] Error for user ${userId}:`, error.message);
      this.removeConnection(userId, ws);
    });
  }

  removeConnection(userId: string, ws: AuthenticatedWebSocket): void {
    const userConnections = this.connections.get(userId);
    if (userConnections) {
      userConnections.delete(ws);
      if (userConnections.size === 0) {
        this.connections.delete(userId);
      }
      console.log(
        `[WS] User ${userId} disconnected (${userConnections.size} remaining)`
      );
    }
  }

  sendToUser(userId: string, message: WebSocketMessage): boolean {
    const userConnections = this.connections.get(userId);
    if (!userConnections || userConnections.size === 0) {
      return false;
    }

    const messageStr = JSON.stringify(message);
    let sent = false;

    for (const ws of userConnections) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(messageStr);
        sent = true;
      }
    }

    return sent;
  }

  broadcast(message: WebSocketMessage, excludeUserId?: string): void {
    const messageStr = JSON.stringify(message);

    for (const [userId, connections] of this.connections) {
      if (excludeUserId && userId === excludeUserId) continue;

      for (const ws of connections) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(messageStr);
        }
      }
    }
  }

  isUserOnline(userId: string): boolean {
    const connections = this.connections.get(userId);
    return !!connections && connections.size > 0;
  }

  getOnlineUsers(): string[] {
    return Array.from(this.connections.keys());
  }

  getConnectionCount(): number {
    let count = 0;
    for (const connections of this.connections.values()) {
      count += connections.size;
    }
    return count;
  }

  private checkHeartbeats(): void {
    for (const [userId, connections] of this.connections) {
      for (const ws of connections) {
        if (ws.isAlive === false) {
          ws.terminate();
          this.removeConnection(userId, ws);
          continue;
        }
        ws.isAlive = false;
        ws.ping();
      }
    }
  }

  shutdown(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    for (const connections of this.connections.values()) {
      for (const ws of connections) {
        ws.close();
      }
    }
    this.connections.clear();
  }
}

export const wsManager = new WebSocketManager();
