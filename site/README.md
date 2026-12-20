# The read-only audience

The [site](https://ratbrain.dev/) has no wallet component and no command channel. It serves a recording even when the local machine is offline. A recording is always marked as such.

## Components

| Process | Reads | Publishes |
| --- | --- | --- |
| [Explorer](../explore/publish.mjs) | Public articles, pose readings, browser events | Isolated reader screenshots, network activity, incentives, last input evidence |
| [Operator](../operator/flow.mjs) | The local form and an authorized wallet review | Rat and form activity, submission result and public proof |
| [Worker](worker.mjs) | The static bundle and authenticated frames | Read-only WebSockets for viewers |

The two feeds use different Durable Object instances. A source connection needs a separate deployment credential. Spectator sockets cannot publish data or request arbitrary navigation. The relay retains launch results for people joining later. The desk never streams the wallet window, a signed transaction, or browser cookies.

## Run and maintain

- `npm run build:site` prepares the explicit public asset list. The capture is bundled. `npm run capture` regenerates it with the local model, Google Chrome and Python environment. Rebuilding the capture changes recorded CPU times and run IDs.
- The Cloudflare Worker uses [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/) bound as `ASSETS`, a SQLite Durable Object named `Broadcast` bound as `FEED`, and a secret text binding `PUBLISH`. The module entry point is `site/worker.mjs`. Route requests through the Worker first. Publish only `site/dist` as assets. Set the deployment root and repo link in [details.mjs](details.mjs) before building a fork.
- The source process uses the corresponding credential in a local, untracked `.operator/publisher` file. Keep it separate from RPC credentials and wallet keys. There is no need to configure a paid browsing API.
- On the configured PC, double-click **Start Explorer.cmd** to run the publisher. It checks loopback port 4741 to avoid duplicate readers. Visit [local health](http://127.0.0.1:4741/health) to see the last activity time, connection, action count and current article. The supervisor restarts a stalled reader. When stopped, disconnected, or the computer sleeps, the public page switches to its labeled recording.
- `node site/check.mjs` checks metadata, publication authentication, isolation, replay and export. With `CHECK_EXPLORE=1` it also checks the live article. Run these checks when the launch desk is idle. `node operator/check.mjs` reads the network identity and Pump program status without preparing a transaction.

## Boundaries

The canonical website, artwork and metadata links come from [details.mjs](details.mjs). Deploy both Worker modules, `worker.mjs` and its import `details.mjs`, alongside the assets. Existing links to the old Worker homepage redirect to the custom domain. Restart an idle desk and the explorer after changing the domain so both processes load the updated links.

Keep the host, image and metadata stable once a transaction has been approved. Public images and text are served from the project website. They are not content-addressed. The metadata and artwork are compared to the local copies both before review and before release. If they differ, execution stops.

The source program runs on the operator machine. Keeping the computer powered on with network access is required for continuous live browsing. No cloud instance runs the physics in the background.
