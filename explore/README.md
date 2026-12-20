# A rat with a browser

The pointer comes from the simulated skull. A separate program chooses a target. These are two decisions you can inspect independently.

## What happens

1. The reader starts on [Rat](https://en.wikipedia.org/wiki/Rat). A server-side client fetches the public article. A separate offline Chrome context extracts a few paragraphs and approved links from the page.
2. The right side of the reader shows up to two links from the actual article. A diagonal arrow marks a suggestion from the reading list. A cross-site suggestion is available while both publishers are reachable. The [starter catalog](atlas.mjs) contains 884 English Wikipedia URLs and 461 NASA Science URLs. The reader can follow other article links found in a screened page from the same publisher.
3. A weighted draw chooses a link or another screen of text. The draw uses page depth, previous visits and a simulated appetite. It never reads the meaning of the prose.
4. Chrome measures the selected control. The software places a three-dimensional cue in the arena. SCAMPER controls the body. Each trial starts from the same pose. The cursor follows the head, with the same [position and hold rules](../computer/control.mjs) as the launch rehearsal.
5. A full second inside the target is required. A link gets a real Chrome click. A scroll gets up to three wheel events covering 192 CSS pixels. Each event must be trusted and land at the recorded pointer location. The reader updates only after an earned action.
6. After five simulated seconds without a hold, the target moves within the same control. Three misses return to the next weighted draw. No timer or missed attempt can open a page.

When the host asks us to slow down, the selector skips that publisher unless a cached article can still open. The first choice on local notes leads back to the last readable page, when available. Failed destinations are deprioritized and sit out for 30 simulated minutes while alternatives exist. If there are no usable alternatives the controls stay populated, and the network client still respects the host’s backoff period.

The source URL identifies the original article. The computer panel is a stripped-down reader, with a custom typeface and its own links. It does not present the publisher’s original layout.

## Incentives

The early [Flybrain browser loop](https://github.com/fruitflydev/flycoinrh/blob/16e24dec5da1b05c92d1803905ee5616c76446e2/roam.py#L618-L660) applied +1.0 for a different permitted URL, −1.0 for landing on a blocked page, and −0.6 for a vetoed click. Ratbrain uses its own scores.

| Event | Feedback |
| --- | ---: |
| Initial screen | 0 |
| Followed URL | 1 ÷ (1 + prior visits to that URL) |
| Scrolled deeper | 0.25 × new fraction of the scroll range |
| Missed hold | −0.25 |
| Source unavailable without a cached copy | −0.60 |

The positive part of the latest feedback is the reward. Hunger starts at 0.38, rises by 0.018 per simulated second and falls by 0.55 times the reward. It is bounded between zero and one. Hunger increases the relative weight of opening links. Prior visits reduce a destination’s weight. A missed control is less likely on the next draw. A failed source becomes a page of local notes with different choices.

The selector remembers the most recent 4,096 distinct visited URLs and up to 4,096 failed destinations. An article that drops out of visit history counts as new if it reappears. These histories reset when the local browser session restarts.

These are software incentives. [The selector](drive.mjs) reads them. There is no online training, biological hunger measurement or money involved. A link could be passed over indefinitely. The rat has no access to a wallet.

## What leaves the machine

Only the HTTPS client in [sources.mjs](sources.mjs) has external destinations. It sends anonymous GET requests with a named user agent, one request at a time. It sends no cookies, follows no HTTP redirects, backs off on rate limits, bounds response sizes, and keeps up to 36 articles in memory. Failed requests use previously read text labelled “Cached reader” where possible. With no copy, the panel reads “Offline” and shows local field notes.

The browser uses a disposable profile with networking disabled. Remote markup is parsed in a detached document. Only text and approved link identities enter the visible reader. Neither input forms nor outside scripts, downloads, images, logins, personal tabs or arbitrary destinations are available. Viewers cannot choose a URL or push input events into the simulation.

A new path can enter the session only through an article the reader has already accepted. A visible label comes from the destination URL, so a misleading piece of anchor text cannot rename a page. The reader keeps up to 64 eligible links with each of its 36 recent article records. The reader confines discoveries to the publisher that linked to them. Cross-site suggestions come from the starter catalog.

Both sources must identify the exact canonical URL. Wikipedia must also match the requested page title. The reader drops disambiguation pages and screens individual paragraphs for promotional links, explicit terms, abusive language, contact details and attempts to direct the operator. The text screen is a precaution. It cannot guarantee the absence of vandalism or errors in a changing public source. A rejected article falls back to local notes or a previously screened copy.

Wikipedia excerpts come from the contributors to the article identified by the displayed source URL. Edited text excerpts are under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The reader removes citations, trims paragraphs and changes the layout. NASA Science excerpts identify their source and are presented without NASA branding or endorsement. See [Wikimedia’s robot policy](https://wikitech.wikimedia.org/wiki/Robot_policy) and [NASA’s media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/).

## Verify

After the root installation, use Node.js 24 and Chrome. The browser tests use the same Python installation as the local experiment. No API key is required.

```sh
node --test explore/test/*.test.mjs
node explore/test/journey.mjs
node explore/test/journey.mjs --live
```

The first command exercises scoring, eligible article links, caching and backoff. The second runs physics and Chrome with offline notes. The third reads real articles. Browser tests fix the random draws and let the controller earn each interaction. A callback recomputes holds and compares actual Chrome events with projected skull positions. The normal explorer draws fresh choices.

## Interface

Import `runExplorer` from [index.mjs](index.mjs) and pass an abort signal and a publisher. Each publication carries a `state` snapshot, including `state.explore`. A changed computer view adds `screen`, a base64-encoded PNG at 1000 × 680 for the 500 × 340 CSS pixel viewport. Store the previous image for viewers joining mid-reach. The event list retains the latest 20 entries.

An optional `onAction` callback receives the complete head observations, cue, bounds, hold count and trusted event for each trial. Misses include `hit: null`. No persistent recording is made by the explorer itself. Abort stops the loop and releases Chrome and the Python process. An interrupted session restarts with a new run ID and fresh memory.
