import { deepStrictEqual, ok, rejects } from "node:assert/strict";
import { once } from "node:events";
import { registerHooks } from "node:module";
import { createServer } from "node:net";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { notifyAccountChange, sendEmail } from "../../src/lib/email.ts";
import { testEnvironment } from "../env.ts";

test("a failed after() call does not interrupt sign-in method linking", async (t) => {
  // Native Node needs the extension. Ensure the import succeeds before testing after().
  const hooks = registerHooks({
    resolve: (specifier, context, next) =>
      next(specifier === "next/server" ? "next/server.js" : specifier, context),
  });
  t.after(() => hooks.deregister());
  await import("next/server");

  t.mock.property(process, "env", {
    ...testEnvironment(process.env),
    EMAIL_FROM: "sender@example.com",
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: "1025",
  });
  const { mock } = t.mock.method(process.stderr, "write", () => true);

  // Calling after() outside a request throws.
  await notifyAccountChange(
    { email: "reader@example.com", id: "reader" },
    { provider: "GitHub", type: "link" },
  );
  deepStrictEqual(
    mock.calls.map((call) => call.arguments[0]),
    ["Could not schedule an account security notification.\n"],
  );
});

test("SMTP rejection stays private and the sender tries the recipient only once", async (t) => {
  const to = "reader@example.com";
  const recipients: string[] = [];
  await using server = createServer((socket) => {
    const commands = createInterface({ crlfDelay: Infinity, input: socket });
    commands.on("line", (line) => {
      if (line.startsWith("RCPT TO:")) {
        recipients.push(line);
        socket.end(`550 private-marker ${to}\r\n`);
      } else if (line.startsWith("EHLO ") || line.startsWith("MAIL FROM:")) {
        socket.write("250 OK\r\n");
      } else {
        socket.end("500 Unexpected command\r\n");
      }
    });
    socket.write("220 localhost ESMTP\r\n");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  ok(address && typeof address === "object");
  t.mock.property(process, "env", {
    ...testEnvironment(process.env),
    EMAIL_FROM: "sender@example.com",
    SMTP_HOST: address.address,
    SMTP_PORT: String(address.port),
  });

  await rejects(
    sendEmail({ subject: "Delivery check", text: "Test message", to }),
    (error: unknown) =>
      error instanceof Error &&
      error.message === "Could not confirm SMTP acceptance." &&
      error.cause === undefined,
  );
  deepStrictEqual(recipients, [`RCPT TO:<${to}>`]);
});
