export function disposableDatabaseUrl() {
  const value = process.env.FXBOT_TEST_DATABASE_URL;
  if (!value) throw new Error("Set FXBOT_TEST_DATABASE_URL to a disposable loopback database named fxbot_test.");

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("FXBOT_TEST_DATABASE_URL must be a PostgreSQL URL to a disposable loopback database named fxbot_test.");
  }

  const host = url.hostname.toLowerCase();
  const database = decodeURIComponent(url.pathname.slice(1));
  if (!(
    ["postgres:", "postgresql:"].includes(url.protocol) &&
    ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host) &&
    database === "fxbot_test"
  ))
    throw new Error("FXBOT_TEST_DATABASE_URL must point to localhost, 127.0.0.1, or ::1 and the database must be named fxbot_test.");

  return url.toString();
}
