# Control — rotate broker demo passwords, 26/10/2026

User explicitly authorized rotation after the previous tool-output disclosure. No passwords, hashes or decrypted credentials are included in this report.

- Generated independent random passwords (32 random bytes each, URL-safe) for healthcheck, feeder01, nodered, observer, testpub, feedertest, testcmd.
- Full stopped Node-RED `/data` backup and broker credential/config backups: `/Users/khoado/IoT_MyPet_backups/broker-rotation-20261026-223717`. Backup manifest covers 2,436 files. Backup directories are 0700 and files 0600; backup contains secrets and is local recovery material only. Restoring old passwords from it would undo this rotation.
- Updated `mosquitto/private/passwd`, `demo-credentials.txt`, and `health.opts`, all mode 0600. Kept the bind-mounted passwd/health file inodes.
- Updated the actual production MQTT credential entry `a1b2c3d4.ef567894` in `/data/flows_cred.json`, using its existing system encryption key. AES encryption/decryption roundtrip passed; other credential entries preserved. `brk-mypet27` is an older documentation ID, not the current runtime ID.
- Verified byte-identical `flows.json`, `settings.js` and `.config.runtime.json` against backup. No change to Telegram settings, certificates or ACL.
- Live TLS broker authentication checks: **7/7 new passwords accepted; 7/7 old passwords rejected**. No subscribe or publish in those authentication checks. Authenticated health options publish to `iotmypet27/health/ping` passed.
- Broker started only for these bounded checks, then stopped gracefully. Node-RED remained stopped throughout; no scheduler ran and no feed command was published. Node-RED application reconnection itself is not tested in this checkpoint; its stored new credential was verified offline and that account passed live broker authentication.
- Exact-old-password scan of workspace files up to 5 MB (excluding node_modules, .pio, .git, Python caches and virtual environments) found plaintext only in the two active private files replaced above. Build caches and external recovery backups were not scrubbed by this scan. No persistent Wokwi password configuration was found in this scope; the next firmware build must read the newly rotated feeder01 credential locally, without logging it.
- Wokwi run remains pending a new token. No Wokwi, hardware or grams result is claimed; no independent Review performed for this operational rotation.

Evidence: [CONTROL_BROKER_ROTATION_EVIDENCE.json](CONTROL_BROKER_ROTATION_EVIDENCE.json).
