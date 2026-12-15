# Rough Day

Rough Day is a browser golf simulator with an 18-hole fictional course. Play a full round, either nine, or a single practice hole. The course uses original in-game layouts and scenery inspired by stadium golf. It is independent and unaffiliated with any golf venue, tour, or equipment brand.

## Play locally

```sh
python3 -m http.server 8000
```

Open **http://localhost:8000/** in a modern WebGL browser. No build step, account, or API key is required. The first visit to a hole builds its terrain locally.

- **Space**: start, set power, and strike.
- **A/D**: aim left or right. **W/S**: adjust target distance.
- **V**: toggle the landing-area camera. **C**: change camera. **G**: toggle the green read.
- **Q/E**: change clubs. **M**: toggle audio.

Run the deterministic cup-physics tests with `node cup-tests.mjs` (Node 22 or later).

## License

Original code and original game assets are released under the [MIT License](LICENSE). Third-party components retain their own terms; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
