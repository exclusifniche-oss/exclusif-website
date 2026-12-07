// cPanel/Phusion Passenger Node.js "Application startup file" — required at
// process start, so the file itself (not npm scripts) is what Passenger
// runs. It boots Next.js programmatically instead of shelling out to
// `next start`, because Passenger's node-loader expects a script that
// listens on process.env.PORT directly, not a child process.
//
// This file must exist untracked-by-nothing (i.e. committed to git) —
// previously it lived only as a manually created file on the server and
// was lost the moment the deployed folder was replaced wholesale, which is
// exactly what broke production on 2026-09-30.
const { createServer } = require("http");
const next = require("next");

const port = process.env.PORT || 3000;
const app = next({ dev: false });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => handle(req, res)).listen(port, () => {
    console.log(`Exclusif frontend ready on port ${port}`);
  });
});
