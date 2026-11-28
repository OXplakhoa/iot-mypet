# Stage runtime (not executed in this fallback)

Stage flow: `stage/stage-flows.json` (sha256 `dee953c4…`, 118 nodes), built from candidate
`flows-p3.json`; DB copy: `stage/stage-history.sqlite` (1 command / 1 cycle from real testbed cycle
`mvq4o8ne6pit0k`, `dispensed_g NULL`). It uses testbed topics/credentials; no production topics.

A stage run would use an ephemeral loopback port, temp userDir, candidate Node-RED 5.0.8, and the
reviewed `build-stage-flow.mjs` pattern. Example (replace `<free-port>`, `<temp-userdir>`):

```sh
cd /Users/khoado/Documents/ChatGPT/IoT_MyPet
node work/history-s3b2-20261026/node_modules/node-red/red.js \
  --userDir <temp-userdir> --port <free-port> --no-telemetry
```

Deploy with `testcmd` credentials via loopback admin API, copy `stage/stage-history.sqlite` to the
`hist-db` path, open `http://127.0.0.1:<free-port>/ui`, screenshot 1440×900/390×844.
This was **not run** in this slice; screenshots are prototype-harness fallback, not Node-RED runtime.
