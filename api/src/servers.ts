import type { Server } from "node:http";
import { networkInterfaces } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import { type Express, type RequestHandler, Router } from "express";
import { redis } from "./redis.js";

// One server at a time can be switched off, to show the load balancer working around it.
export const serverName = process.env.SERVER_NAME ?? "api";

const PORT = 3000;
const NAMES = ["api-1", "api-2", "api-3"];
const STOPPED = "stopped-server";
const HANDLED = "handled";
const ADDRESSES = "addresses";
const CHECK_MS = 250;

export const servers = Router();

servers.get("/servers", async (_req, res) => {
  res.json({ stopped: await redis.get(STOPPED) });
});

servers.post("/servers/:name/:action", async (req, res) => {
  const { name, action } = req.params;
  if (!NAMES.includes(name) || (action !== "stop" && action !== "start")) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  if (action === "stop") {
    // NX keeps the other two running.
    await redis.set(STOPPED, name, { NX: true });
  } else if ((await redis.get(STOPPED)) === name) {
    await redis.del(STOPPED);
  }
  await sleep(CHECK_MS * 2); // long enough for that server to notice
  res.json({ stopped: await redis.get(STOPPED) });
});

export const countRequests: RequestHandler = (_req, _res, next) => {
  redis.hIncrBy(HANDLED, serverName, 1).catch((err: Error) => console.error("Could not count:", err.message));
  next();
};

export async function serverTotals() {
  const [handled, addresses, stopped] = await Promise.all([
    redis.hGetAll(HANDLED),
    redis.hGetAll(ADDRESSES),
    redis.get(STOPPED),
  ]);
  return {
    handled: Object.fromEntries(Object.entries(handled).map(([name, count]) => [name, Number(count)])),
    addresses,
    stopped,
  };
}

// Really stops listening when switched off, so the load balancer's connections are refused.
// Requests already being handled still get their answer.
export async function followSwitch(app: Express): Promise<void> {
  const own = Object.values(networkInterfaces()).flat().find((net) => net?.family === "IPv4" && !net.internal);
  await redis.hSet(ADDRESSES, serverName, `${own?.address}:${PORT}`);

  let server: Server | null = null;
  for (;;) {
    try {
      const stopped = (await redis.get(STOPPED)) === serverName;
      if (stopped && server) {
        server.close();
        server = null;
        console.log(`${serverName} stopped`);
      } else if (!stopped && !server) {
        server = app.listen(PORT, () => console.log(`${serverName} listening`));
      }
    } catch (err) {
      console.error("Could not read the switch:", (err as Error).message);
    }
    await sleep(CHECK_MS);
  }
}
