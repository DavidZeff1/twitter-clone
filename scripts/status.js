#!/usr/bin/env node

const http = require("http");
const net = require("net");

const services = [
  { name: "PostgreSQL", host: "localhost", port: 5432 },
  { name: "Redis", host: "localhost", port: 6379 },
  { name: "Kafka", host: "localhost", port: 9092 },
  { name: "Elasticsearch", host: "localhost", port: 9200 },
  { name: "MinIO", host: "localhost", port: 9000 },
  { name: "Kafka UI", host: "localhost", port: 8080 },
  { name: "API Server", host: "localhost", port: 3001, http: true },
];

async function checkPort(host, port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(2000);

    socket.on("connect", () => {
      socket.destroy();
      resolve(true);
    });

    socket.on("timeout", () => {
      socket.destroy();
      resolve(false);
    });

    socket.on("error", () => {
      resolve(false);
    });

    socket.connect(port, host);
  });
}

async function checkHttp(host, port, path = "/health") {
  return new Promise((resolve) => {
    const req = http.get(
      `http://${host}:${port}${path}`,
      { timeout: 2000 },
      (res) => {
        resolve(res.statusCode === 200);
      }
    );

    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function main() {
  console.log("\n🐦 Twitter Clone - Service Status\n");
  console.log("━".repeat(45));

  for (const service of services) {
    const isUp = service.http
      ? await checkHttp(service.host, service.port)
      : await checkPort(service.host, service.port);

    const status = isUp ? "✅ UP" : "❌ DOWN";
    const portInfo = `${service.host}:${service.port}`;
    console.log(`${status.padEnd(10)} ${service.name.padEnd(20)} ${portInfo}`);
  }

  console.log("━".repeat(45));
  console.log("\nCommands:");
  console.log("  pnpm docker:up     - Start infrastructure");
  console.log("  pnpm dev:all       - Start all services");
  console.log("  pnpm docker:logs   - View Docker logs\n");
}

main().catch(console.error);
