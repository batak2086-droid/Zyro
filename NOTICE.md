# ZYRO — Open-Source Notices & Attribution

ZYRO incorporates architectural concepts and music-source integration patterns inspired by and compatible with **wavr** (https://github.com/flamex111/wavr) and **BitChord** (https://github.com/kushagrasinghx/BitChord), which are licensed under the **GNU General Public License v3.0 (GPL-3.0)**.

## Attributed Components & Patterns
- **YouTube Music InnerTube Integration (`youtubei.js`)**: Search, home shelves, explore feeds, album/artist/playlist resolution, and Up Next radio queuing patterns adapted from wavr / BitChord (GPL-3.0).
- **Synchronized Lyrics Pipeline (`LRCLIB`)**: LRC timestamp parsing and multi-lookup strategy adapted from wavr / BitChord (GPL-3.0).
- **Listen Together NTP Anchor Protocol**: 6-character party code generation (excluding ambiguous `O` and `I`), round-trip clock offset calculation, and `{ positionMs, anchorMs, isPlaying }` anchor-based playback synchronization adapted from wavr / BitChord's Listen Together backend (GPL-3.0).
- **Live Internet Radio Directory**: Powered by the community-maintained Radio Browser API (`radio-browser.info`).
- **Spotify Playlist & Liked Songs Import**: Official Spotify Web API OAuth 2.0 integration with playable track matching.

In accordance with GPL-3.0, derivative portions remain licensed under GPL-3.0. Full license text: https://www.gnu.org/licenses/gpl-3.0.en.html
