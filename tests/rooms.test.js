import { test } from "node:test";
import { once } from "node:events";
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { serve } from "../server/index.js";
test(
  "Room server relays movement only to invited peers and rejects unknown rooms",
  { timeout: 5000 },
  async (t) => {
    const server = serve(0);
    t.after(() => server.close());
    await once(server.http, "listening");
    async function join(room = "", kind = "cat") {
      const ws = new WebSocket("ws://127.0.0.1:" + server.http.address().port);
      await once(ws, "open");
      ws.send(JSON.stringify({ type: "join", room, kind }));
      return ws;
    }
    const read = async (ws) => JSON.parse((await once(ws, "message"))[0]);
    const a = await join(),
      hello = await read(a);
    const b = await join(hello.room, "hound");
    assert.equal((await read(b)).seed, hello.seed);
    const c = await join();
    assert.notEqual((await read(c)).room, hello.room);
    b.send(
      JSON.stringify({ type: "move", x: 2, y: 1, z: 5, yaw: 1, speed: 3 }),
    );
    let frame = await read(a);
    if (!frame.players.length) frame = await read(a);
    assert.equal(frame.players[0].kind, "hound");
    assert.equal(frame.players[0].z, 5);
    assert.deepEqual((await read(c)).players, []);
    const bad = await join("wrong");
    assert.equal((await once(bad, "close"))[0], 1008);
    b.send("null");
    assert.equal((await once(b, "close"))[0], 1008);
    a.close();
    await once(a, "close");
    await new Promise((r) => setTimeout(r, 30));
    assert.ok(!server.rooms.has(hello.room));
  },
);
