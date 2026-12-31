const { spawn } = require('node:child_process');
const ts = require('typescript');

let api;
let restartPending = false;
let stopping = false;

function restartApi() {
  if (api) {
    restartPending = true;
    api.kill();
    return;
  }

  restartPending = false;
  api = spawn(process.execPath, ['dist/main.js'], {
    stdio: 'inherit', env: { ...process.env, NODE_ENV: 'development' },
  });
  api.once('error', (error) => console.error(error.message));
  api.once('close', () => {
    api = undefined;
    if (restartPending && !stopping) restartApi();
  });
}

const watchHost = ts.createWatchCompilerHost(
  'tsconfig.json',
  { noEmitOnError: true },
  ts.sys,
  undefined,
  undefined,
  (diagnostic, newLine, _options, errorCount) => {
    console.log(ts.flattenDiagnosticMessageText(diagnostic.messageText, newLine));
    if (errorCount === 0) restartApi();
  },
  {
    // Docker Desktop can update bind mounts without delivering file change events.
    watchFile: ts.WatchFileKind.DynamicPriorityPolling,
    watchDirectory: ts.WatchDirectoryKind.DynamicPriorityPolling,
  },
);

const watcher = ts.createWatchProgram(watchHost);

function stop() {
  stopping = true;
  watcher.close();
  api?.kill();
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
