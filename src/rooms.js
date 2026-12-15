export function connect(address, code, kind, onLost) {
  const url = new URL(address);
  if (
    !["wss:", "ws:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw Error(
      "Enter a WebSocket URL without credentials or query parameters.",
    );
  if (
    location.protocol === "https:" &&
    url.protocol !== "wss:" &&
    !["localhost", "127.0.0.1"].includes(url.hostname)
  )
    throw Error("Use a secure wss:// server on this site.");
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url),
      peers = new Map();
    let id = "",
      closed = false,
      last = 0;
    const timer = setTimeout(() => {
      reject(Error("Connection timed out. Check the server address."));
      socket.close();
    }, 20000);
    socket.onopen = () =>
      socket.send(JSON.stringify({ type: "join", room: code, kind }));
    const client = {
      peers,
      send(p) {
        if (performance.now() - last > 65 && socket.readyState === 1) {
          socket.send(
            JSON.stringify({
              type: "move",
              x: p.x,
              y: p.y,
              z: p.z,
              yaw: p.yaw,
              speed: Math.hypot(p.vx, p.vz),
            }),
          );
          last = performance.now();
        }
      },
      close() {
        closed = true;
        socket.close();
      },
    };
    socket.onmessage = (e) => {
      try {
        if (typeof e.data !== "string" || e.data.length > 8192) throw Error();
        const m = JSON.parse(e.data);
        if (!Number.isFinite(m.seconds) || m.seconds < 0 || m.seconds > 1e9)
          throw Error();
        client.seconds = m.seconds;
        if (
          !id &&
          m.type === "joined" &&
          /^[0-9a-f]{32}$/.test(m.room) &&
          typeof m.id === "string" &&
          Number.isSafeInteger(m.seed) &&
          m.seed >= 0 &&
          m.seed <= 999999
        ) {
          clearTimeout(timer);
          id = m.id;
          const link = new URL(location.href);
          link.search = "";
          link.hash = new URLSearchParams({ room: m.room, server: url.href });
          client.invite = link.href;
          client.seed = m.seed;
          resolve(client);
        } else if (
          id &&
          m.type === "frame" &&
          Array.isArray(m.players) &&
          m.players.length <= 8
        ) {
          peers.clear();
          for (const a of m.players)
            if (
              a.id !== id &&
              typeof a.id === "string" &&
              ["cat", "hound", "falcon"].includes(a.kind) &&
              [a.x, a.y, a.z, a.speed, a.yaw].every(
                (n) => Number.isFinite(n) && Math.abs(n) < 1e6,
              )
            )
              peers.set(a.id, a);
        } else throw Error();
      } catch {
        socket.close();
      }
    };
    socket.onclose = (e) => {
      clearTimeout(timer);
      peers.clear();
      if (!id)
        reject(
          Error(
            e.reason ||
              "No room server reached. Check the address and try again.",
          ),
        );
      else if (!closed) onLost();
    };
  });
}
