import { FastifyInstance } from "fastify";
import { WebSocket } from "ws";
import { wsManager } from "./websocket.manager";

interface WebSocketMessage {
  type: string;
  data?: unknown;
}

export function setupWebSocketHandler(app: FastifyInstance): void {
  // Get the underlying server
  const server = app.server;

  // Create WebSocket server
  const wss = new (require("ws").Server)({
    server,
    path: "/ws",
  });

  wss.on("connection", async (ws: WebSocket, request: any) => {
    try {
      // Extract token from query string
      const url = new URL(request.url, `http://${request.headers.host}`);
      const token = url.searchParams.get("token");

      if (!token) {
        ws.close(4001, "Authentication required");
        return;
      }

      // Verify token
      let payload: any;
      try {
        payload = app.jwt.verify(token);
      } catch {
        ws.close(4001, "Invalid token");
        return;
      }

      const userId = payload.userId;
      if (!userId) {
        ws.close(4001, "Invalid token payload");
        return;
      }

      // Add to connection manager
      wsManager.addConnection(userId, ws as any);

      // Send connection confirmation
      ws.send(
        JSON.stringify({
          type: "connected",
          data: { userId },
        })
      );

      // Handle incoming messages
      ws.on("message", (data: Buffer) => {
        handleMessage(userId, ws, data);
      });
    } catch (error) {
      console.error("[WS] Connection error:", error);
      ws.close(4000, "Connection failed");
    }
  });

  console.log("[WS] WebSocket server initialized on /ws");
}

function handleMessage(userId: string, ws: WebSocket, data: Buffer): void {
  try {
    const message: WebSocketMessage = JSON.parse(data.toString());

    switch (message.type) {
      case "ping":
        ws.send(JSON.stringify({ type: "pong" }));
        break;

      case "typing":
        handleTyping(userId, message.data as { conversationId: string });
        break;

      case "stop_typing":
        handleStopTyping(userId, message.data as { conversationId: string });
        break;

      default:
        console.log(`[WS] Unknown message type: ${message.type}`);
    }
  } catch (error) {
    console.error("[WS] Message parse error:", error);
  }
}

async function handleTyping(
  userId: string,
  data: { conversationId: string }
): Promise<void> {
  // Get other participant and notify them
  const { messageService } = await import("./message.service");
  const otherParticipant = await messageService.getOtherParticipant(
    data.conversationId,
    userId
  );

  if (otherParticipant) {
    wsManager.sendToUser(otherParticipant, {
      type: "user_typing",
      data: {
        conversationId: data.conversationId,
        userId,
      },
    });
  }
}

async function handleStopTyping(
  userId: string,
  data: { conversationId: string }
): Promise<void> {
  const { messageService } = await import("./message.service");
  const otherParticipant = await messageService.getOtherParticipant(
    data.conversationId,
    userId
  );

  if (otherParticipant) {
    wsManager.sendToUser(otherParticipant, {
      type: "user_stopped_typing",
      data: {
        conversationId: data.conversationId,
        userId,
      },
    });
  }
}
