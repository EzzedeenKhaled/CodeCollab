// Starts other programs
import { spawn, type ChildProcess } from "node:child_process";
// Creates and deletes files and folders
import { mkdtemp, rm, writeFile } from "node:fs/promises";
// Path of the system's temporary folder
import { tmpdir } from "node:os";
// Builds file paths
import { join } from "node:path";
// Our own error, with a status code
import { AppError } from "@/utils/AppError";

// Stop the code after 5 seconds
const TIME_LIMIT_MS = 5_000;
// Wait 1 more second for it to close
const STOP_GRACE_MS = 1_000;
// At most 4 programs at the same time
const MAX_RUNS_AT_ONCE = 4;
// At most 1 MB of output
const OUTPUT_LIMIT_BYTES = 1_000_000;
// At most 512 MB of memory
const MEMORY_LIMIT_BYTES = 512 * 1024 * 1024;
// Small Python program that sets the memory limit, then runs main.py.
// Windows has no "resource" module, so the limit is skipped there.
const PYTHON_RUNNER = `import runpy
try:
    import resource
    resource.setrlimit(resource.RLIMIT_AS, (${MEMORY_LIMIT_BYTES}, ${MEMORY_LIMIT_BYTES}))
except ImportError:
    pass
runpy.run_path("main.py", run_name="__main__")
`;

// Languages that can run
type Language = "python" | "javascript";
// How a run can end
type RunStatus =
  // Worked, crashed, or reached one of the limits
  "success" | "runtime_error" | "time_limit" | "memory_limit" | "output_limit";

// What the website gets back
export type CodeRunResult = {
  // How it ended
  status: RunStatus;
  // Normal output
  stdout: string;
  // Error output
  stderr: string;
  // 0 means success, null means it was stopped
  exitCode: number | null;
};

// Stops the program and everything it started
function stopProcessTree(child: ChildProcess) {
  // It never started
  if (!child.pid) return;

  // Windows needs its own command
  if (process.platform === "win32") {
    // /T = also its child programs, /F = by force
    const killer = spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
      // Ignore its output
      stdio: "ignore",
      // Don't open a window
      windowsHide: true,
    });
    // taskkill could not start: stop it directly
    killer.once("error", () => child.kill());
    // Make sure the main program is stopped too
    killer.once("exit", () => child.kill());
    // Done on Windows
    return;
  }

  try {
    // The minus sign stops the whole group (Linux and Mac)
    process.kill(-child.pid, "SIGKILL");
  } catch {
    // If that fails, stop only the main program
    child.kill("SIGKILL");
  }
}

// Runs a command and collects its output
function execute(command: string, args: string[], cwd: string) {
  // Finishes when the program ends
  return new Promise<CodeRunResult>((resolve, reject) => {
    // Start the program
    const child = spawn(command, args, {
      // Run it inside the temporary folder
      cwd,
      // Own group, so it can be stopped with its children
      detached: process.platform !== "win32",
      // Pass only PATH, so the code can't read our secrets
      env: { PATH: process.env.PATH ?? "" },
      // No input. We read the output and the errors.
      stdio: ["ignore", "pipe", "pipe"],
      // Don't open a window
      windowsHide: true,
    });

    // Output received so far
    let outputBytes = 0;
    // Pieces of normal output
    const stdout: Buffer[] = [];
    // Pieces of error output
    const stderr: Buffer[] = [];
    // The limit that was reached, if any
    let limit: "time_limit" | "output_limit" | null = null;
    // Makes sure we answer only once
    let finished = false;

    // Builds the result when the program is done
    const finish = (exitCode: number | null) => {
      // Already answered
      if (finished) return;
      // Remember that we answered
      finished = true;
      // The time limit is no longer needed
      clearTimeout(timeout);
      // Stop reading the output
      child.stdout.destroy();
      // Stop reading the errors
      child.stderr.destroy();

      // Join the pieces into text
      const out = Buffer.concat(stdout).toString("utf8");
      // Same for the errors
      const err = Buffer.concat(stderr).toString("utf8");
      // Did it run out of memory? Look for the usual messages.
      const memoryExceeded =
        // Python's message, then the ones from Node
        /memoryerror|heap out of memory|reached heap limit/i.test(err);

      // Send the result
      resolve({
        // Choose how it ended
        status:
          // First a reached limit, then no memory, then exit code 0 = success.
          // Anything else is an error in the code.
          limit ??
          (memoryExceeded
            ? "memory_limit"
            : exitCode === 0
              ? "success"
              : "runtime_error"),
        // Normal output
        stdout: out,
        // Error output
        stderr: err,
        // Code returned by the program
        exitCode,
      });
    };

    // Stops the program because it reached a limit
    const stop = (reason: "time_limit" | "output_limit") => {
      // Already stopping
      if (limit) return;
      // Remember why
      limit = reason;
      // Stop it
      stopProcessTree(child);
      // Answer anyway if it doesn't close in time
      setTimeout(() => finish(null), STOP_GRACE_MS);
    };

    // Start the time limit
    const timeout = setTimeout(() => stop("time_limit"), TIME_LIMIT_MS);

    // Saves a piece of output
    const collect = (target: Buffer[], chunk: Buffer) => {
      // Ignore output after a limit was reached
      if (limit) return;
      // Keep only what still fits
      const saved = chunk.subarray(0, OUTPUT_LIMIT_BYTES - outputBytes);
      // Add it to the list
      target.push(saved);
      // Count it
      outputBytes += saved.length;
      // Something was cut off: too much output
      if (saved.length < chunk.length) stop("output_limit");
    };

    // Collect normal output
    child.stdout.on("data", (chunk: Buffer) => collect(stdout, chunk));
    // Collect error output
    child.stderr.on("data", (chunk: Buffer) => collect(stderr, chunk));
    // The program could not start, e.g. Python is not installed
    child.once("error", (error) => {
      // Cancel the time limit
      clearTimeout(timeout);
      // Fail with a clear message
      reject(new Error(`Could not start ${command}: ${error.message}`));
    });
    // The program ended
    child.once("close", (exitCode) => finish(exitCode));
  });
}

// How many programs are running now
let runsNow = 0;

// Runs the code of a room
export const codeRunService = {
  // Runs the code and returns its output
  async run(code: string, language: Language): Promise<CodeRunResult> {
    // Too many programs are running
    if (runsNow >= MAX_RUNS_AT_ONCE) {
      // 429 = too many requests
      throw new AppError(
        429,
        "The server is busy running other code. Try again in a moment.",
      );
    }
    // Count this one
    runsNow++;

    // Make a new empty folder for this run
    const directory = await mkdtemp(join(tmpdir(), "room-code-"));
    try {
      // Python needs two files
      if (language === "python") {
        // Write both at the same time
        await Promise.all([
          // The user's code
          writeFile(join(directory, "main.py"), code, "utf8"),
          // Our program that starts it
          writeFile(join(directory, "runner.py"), PYTHON_RUNNER, "utf8"),
        ]);
        // -I keeps Python apart from the user's settings and packages
        return await execute("python", ["-I", "runner.py"], directory);
      }

      // JavaScript: write the user's code
      await writeFile(join(directory, "main.js"), code, "utf8");
      // Run it with Node
      return await execute(
        "node",
        // Give Node at most 384 MB of memory
        ["--max-old-space-size=384", "main.js"],
        directory,
      );
    } finally {
      // Always: this run is over
      runsNow--;
      // Delete the folder
      await rm(directory, {
        // With everything in it
        recursive: true,
        // No error if it is already gone
        force: true,
        // Try again if a file is still in use
        maxRetries: 3,
      }).catch((error) => console.error("Could not remove run folder:", error));
    }
  },
};
