const { spawn } = require("child_process");
const path = require("path");

const p = spawn(
  path.join(__dirname, "node_modules", ".bin", "next.cmd"),
  ["dev", "-p", "9002"],
  {
    cwd: __dirname,
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
    env: { ...process.env, PATH: "C:\\Program Files\\nodejs;" + process.env.PATH }
  }
);

const fs = require("fs");
const out = fs.createWriteStream(path.join(__dirname, ".srv-bg-log.txt"));
p.stdout.pipe(out);
p.stderr.pipe(out);
p.unref();
