// cPanel / Phusion Passenger entry point.
// Passenger requires the app itself to start an HTTP server on process.env.PORT —
// it does not run "next start" or any npm script for you.
const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');

const port = process.env.PORT || 3000;
const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => {
    handle(req, res, parse(req.url, true));
  }).listen(port, (err) => {
    if (err) throw err;
    console.log(`> Reeka AI ready on port ${port}`);
  });
});
