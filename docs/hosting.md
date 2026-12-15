# Hosting private rooms

[Play WILD](https://arthura0121.github.io/wild/) uses static files for every solo mode. The game and the room server are separate deployments. A room server is optional. No public server address or hosting credentials are built into the game.

## Run a room

1. Use Node 24 and clone the [repository](https://github.com/Arthura0121/wild).
2. In the checkout run `npm ci --omit=dev` and `npm run server`. The default bind address is `127.0.0.1:8080`. The HTTP response at the same port is a basic health check.
3. On that computer, open **Multiplayer**. Enter `ws://127.0.0.1:8080` and leave the room code blank. Select your animal and choose **Create private room**. To test in two local browser windows, use the local Vite client in the README. A browser may require local network access when connecting from a public page.
4. Press Escape or tap pause and choose **Copy invitation**. Anyone with the link can join while a member remains connected. Opening it displays the address for review. The invited player selects an animal and explicitly chooses **Join room**.
5. For friends on other computers use a reachable `wss://` URL in the game before creating a room. A loopback address always points at each player's own computer. Share the link privately and only connect to a host you trust.

### Environment

| Variable | Default | Effect |
| --- | --- | --- |
| HOST | 127.0.0.1 | Listen interface. Set to 0.0.0.0 inside a hosting container. |
| PORT | 8080 | HTTP and WebSocket port. Accept the port assigned by your provider. |
| ORIGINS | empty | Comma-separated browser origins allowed by the server. Set to `https://arthura0121.github.io` for the public client. A repository path is not part of an origin. |

Example for a reverse proxy on the same machine, with TLS and WebSocket upgrade forwarding handled by that proxy.

```sh
ORIGINS=https://arthura0121.github.io PORT=8080 npm run server
```

Keep the service in one process with one replica. Don't put access tokens or credentials in the server address. An origin filter limits use from other browser sites. It does not authenticate users. Put connection limits and abuse controls at the edge before offering open access.

## Where to run it

| Option | Setup | Limits |
| --- | --- | --- |
| Existing computer | Start the Node process above. For remote play use your existing secure reverse proxy with WSS support. | No new hosting account needed for a local test. The machine must stay awake. NAT, ISP routing, and certificate setup can prevent inbound connections. Electricity and bandwidth still apply. |
| Render free web service, where available | Select the repo, Node runtime and Free instance. Set the build command to `npm ci --omit=dev`, start command to `npm run server`, HOST to `0.0.0.0` and ORIGINS as above. Enter `wss://your-service.onrender.com` in Multiplayer. | Idle services can sleep after 15 minutes and take time to start. A cold start may need a second connection attempt. Workspace hours, bandwidth and build limits apply. Restarts clear rooms. Review spend limits before enabling any service. |
| Existing small VM | Run one supervised Node process behind your HTTPS proxy. Forward WebSocket upgrades to localhost. | You maintain updates, certificates and availability. Compute, egress and public IP charges vary. |

Check the provider's [free service limits](https://render.com/docs/free) and [WebSocket instructions](https://render.com/docs/websocket) before provisioning. No service is provisioned by the repository or the Pages workflow.

## Why WebSockets

WebRTC data channels could remove most central traffic for small direct sessions. Peers still need signaling and ICE negotiation. Some combinations of networks require a TURN relay. A mesh also increases the upload each player needs as the group grows. See [MDN's protocol overview](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Protocols).

The included Node WebSocket process keeps a room registry and fans out snapshots every 80 ms. A single WSS endpoint works with ordinary reverse proxies and avoids a separate signaling path. The tradeoffs are server bandwidth, extra latency and a shared point of failure. The client interpolates remote poses and continues locally after a disconnect.

The server owns room membership, opaque 128-bit codes, the world seed and shared time reference. A room holds eight players. There is no room directory. The last disconnect deletes the room. Message size, numeric bounds, update rate, idle connections and basic displacement are checked. The server trusts clients for movement within those limits. Wildlife, gathered food and discovery progress are local. This version supports shared exploration, without synchronized hunting, combat, persistent accounts, chat or anti-cheat guarantees.
