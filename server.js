const { createServer } = require('http');
const { setDefaultResultOrder } = require('dns');
const next = require('next');

setDefaultResultOrder('ipv4first');

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME || '0.0.0.0';
const port = Number(process.env.PORT || 3000);
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((request, response) => handle(request, response)).listen(port, hostname, () => {
    console.log(`Reeka AI is running on http://${hostname}:${port}`);
  });
}).catch((error) => {
  console.error('Failed to start Reeka AI', error);
  process.exit(1);
});
