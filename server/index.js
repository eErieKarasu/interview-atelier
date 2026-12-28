import { createApp } from './app.js';

const application = createApp();
const { config } = application;
const server = application.app.listen(config.port, config.host, () => {
  console.log(JSON.stringify({ level: 'info', event: 'listening', url: `http://${config.host}:${config.port}` }));
});
server.on('error', error => {
  console.error(JSON.stringify({ level: 'error', event: 'listen_failed', code: error.code }));
  application.close();
  process.exitCode = 1;
});
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  if (stopping) return;
  stopping = true;
  console.log(JSON.stringify({ level: 'info', event: 'shutting_down', signal }));
  server.close(() => { application.close(); process.exitCode = 0; });
  server.closeIdleConnections();
  const timer = setTimeout(() => { server.closeAllConnections(); application.close(); process.exit(0); }, 10000);
  timer.unref();
});
