import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
const token = () => randomBytes(16).toString("hex");
export function serve(port = 8080, host = "127.0.0.1", origins = "") {
  const rooms = new Map(),
    allowed = origins.split(",").filter(Boolean);
  const http = createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("WILD room server online\n");
  });
  const sockets = new WebSocketServer({
    server: http,
    maxPayload: 1024,
    perMessageDeflate: false,
    verifyClient: ({ origin }) => !allowed.length || allowed.includes(origin),
  });
  sockets.on("connection", (socket) => {
    if (sockets.clients.size > 256) return socket.close(1013, "Server full");
    const id = token(),
      close = () => socket.close(1008, "Invalid request");
    let room,
      kind,
      code,
      budget = 45,
      start = Date.now(),
      last = 0;
    socket.alive = true;
    socket.on("pong", () => (socket.alive = true));
    const timer = setTimeout(() => {
      if (!room) close();
    }, 5000);
    socket.on("message", (data, binary) => {
      const now = Date.now();
      if (now - start > 1000) {
        start = now;
        budget = 45;
      }
      if (binary || --budget < 0) return close();
      let msg;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return close();
      }
      if (!msg || typeof msg !== "object") return close();
      if (!room) {
        if (
          !["cat", "hound", "falcon"].includes(msg.kind) ||
          msg.type !== "join"
        )
          return close();
        kind = msg.kind;
        if (msg.room === "") {
          code = token();
          rooms.set(code, {
            seed: Math.floor(Math.random() * 999999),
            members: new Map(),
            states: new Map(),
            since: now,
          });
        } else if (typeof msg.room === "string" && rooms.has(msg.room))
          code = msg.room;
        else return socket.close(1008, "Room expired or unknown");
        if (rooms.get(code).members.size >= 8)
          return socket.close(1013, "Room full");
        room = rooms.get(code);
        room.members.set(id, socket);
        socket.send(
          JSON.stringify({
            type: "joined",
            id,
            room: code,
            seed: room.seed,
            seconds: (now - room.since) / 1000,
          }),
        );
        return;
      }
      const { x, y, z, yaw, speed } = msg;
      if (
        msg.type !== "move" ||
        ![x, y, z, yaw, speed].every(
          (v) => Number.isFinite(v) && Math.abs(v) < 1e6,
        ) ||
        y < -3 ||
        y > 130 ||
        speed < 0 ||
        speed > 20
      )
        return close();
      const prev = room.states.get(id);
      if (
        prev &&
        Math.hypot(x - prev.x, y - prev.y, z - prev.z) >
          6 + 0.025 * (now - last)
      )
        return;
      last = now;
      room.states.set(id, { id, kind, x, y, z, yaw, speed });
    });
    socket.on("close", () => {
      clearTimeout(timer);
      if (room) {
        room.members.delete(id);
        room.states.delete(id);
        if (!room.members.size) rooms.delete(code);
      }
    });
    socket.on("error", () => socket.terminate());
  });
  const broadcast = setInterval(() => {
    for (const room of rooms.values()) {
      const payload = JSON.stringify({
        type: "frame",
        players: Array.from(room.states.values()),
        seconds: (Date.now() - room.since) / 1000,
      });
      for (const socket of room.members.values())
        if (
          socket.readyState === WebSocket.OPEN &&
          socket.bufferedAmount < 65536
        )
          socket.send(payload);
    }
  }, 80);
  const ping = setInterval(() => {
    for (const socket of sockets.clients) {
      if (!socket.alive) socket.terminate();
      else {
        socket.alive = false;
        socket.ping();
      }
    }
  }, 25000);
  http.listen(port, host);
  return {
    http,
    rooms,
    close() {
      clearInterval(broadcast);
      clearInterval(ping);
      for (const s of sockets.clients) s.terminate();
      sockets.close();
      http.close();
    },
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const server = serve(
    Number(process.env.PORT || 8080),
    process.env.HOST || "127.0.0.1",
    process.env.ORIGINS || "",
  );
  server.http.on("listening", () =>
    console.log("Room server listening", server.http.address()),
  );
}
