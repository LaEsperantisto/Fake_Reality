# Fake Reality — agent notes

- Local test server: serve the repo root on port 8080, bound to the LAN
  (`python3 -m http.server 8080 --bind 0.0.0.0`). Non-headless browser tests
  use it; headless QA may use any free port.
- Headless Chromium on this machine renders the scene at ~2-4 fps with 25
  skinned rigs: sample moving state at >=3 s intervals, and treat a frame
  loop that stops advancing as possible GPU context loss, not zero movement.