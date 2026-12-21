import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const COMPOSE_FILE = fileURLToPath(
  new URL("../../docker-compose.yml", import.meta.url),
);
const SERVICE = "pixelpact";
const READY_TIMEOUT_SECONDS = "60";

let projects = 0;

/** Runs `docker` with {@link args}.
 * @param {string[]} args
 * @param {NodeJS.ProcessEnv} env
 * @returns {Promise<{stdout: string, stderr: string, code: number}>}
 */
export function docker(args, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn("docker", args, {
      stdio: ["ignore", "pipe", "pipe"],
      env,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr, code });
      } else {
        reject(
          new Error(
            `docker ${args.join(" ")} exited with ${code}${stderr ? `\n${stderr}` : ""}`,
          ),
        );
      }
    });
  });
}

/** Starts {@link image} with `docker-compose.yml`, so the suite tests the same
 * container settings as `start-server-docker`, and waits until it is healthy.
 *
 * Each container gets its own Compose project and a free host port, so runs
 * do not collide.
 *
 * @param {string} image
 * @param {Record<string, string>} env only the variables that `docker-compose.yml` passes on
 * @returns {Promise<{id: string, baseUrl: string, compose: (...args: string[]) => Promise<{stdout: string}>}>}
 */
export async function startContainer(image, env) {
  const project = `pixelpact-acceptance-${process.pid}-${++projects}`;
  const environment = {
    ...process.env,
    ...env,
    PIXELPACT_IMAGE: image,
    PIXELPACT_PORT: "0",
  };
  const compose = (...args) =>
    docker(
      ["compose", "--project-name", project, "--file", COMPOSE_FILE, ...args],
      environment,
    );

  try {
    await compose(
      "up",
      "--detach",
      "--wait",
      "--wait-timeout",
      READY_TIMEOUT_SECONDS,
      "--pull",
      "never",
    );
    const { stdout: id } = await compose("ps", "--all", "--quiet", SERVICE);
    const { stdout: address } = await compose("port", SERVICE, "8888");
    const port = address.trim().split(":").pop();
    return { id: id.trim(), baseUrl: `http://127.0.0.1:${port}`, compose };
  } catch (error) {
    const { stdout = "" } = await compose("logs", "--no-color").catch(
      () => ({}),
    );
    // Never leak a container just because it failed to come up.
    await compose("down").catch(() => {});
    throw new Error(`${error.message}\n--- container logs ---\n${stdout}`);
  }
}

/** Stops the container so the log stream covers the whole lifecycle,
 * including whatever the SIGTERM handler does.
 * @returns {Promise<number>} the container's exit code
 */
export async function stopContainer(container) {
  await docker(["stop", "--timeout", "5", container.id]);
  const { stdout } = await docker([
    "inspect",
    "--format",
    "{{.State.ExitCode}}",
    container.id,
  ]);
  return Number(stdout.trim());
}

/** Reads everything the container wrote. Pino logs to stdout. stderr has only
 * crash output and Playwright warnings, so {@link normalizeLogs} appends it last and marks it. */
export async function readContainerLogs(container) {
  const { stdout, stderr } = await docker(["logs", container.id]);
  return { stdout, stderr };
}

export async function removeContainer(container) {
  await container.compose("down");
}
