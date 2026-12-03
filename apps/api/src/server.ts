import { buildApp } from "./app.js";

const app = buildApp();
const port = Number(process.env.API_PORT ?? 4000);

await app.listen({ port, host: "0.0.0.0" });

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}
