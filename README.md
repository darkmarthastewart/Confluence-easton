# Little Apple Easton

A free public app for downtown Easton, PA: events, a map, businesses, creative services, artists, and Day & Night guides.

- `/` is the app. It works in any phone browser and can be added to the home screen.
- `/join/` is the sign-up page for businesses, creatives, artists and events. It's the page to show people when you collect listings.
- `/thanks/` is where people land after sending the form.

There is no build step. Netlify publishes the `site/` folder as is.

## Artwork rule

**Decorations never block text.** A sticker, tape strip, drawing or any other decoration may touch text only if it covers no more than 10% of it and every letter stays fully legible. Check every new or moved decoration at phone sizes (360 to 440 wide) and iPad sizes, letter by letter.

**Never use any graphic as is, and never promote one.** Licensed packs (like CinCin) and other reference material can inspire the app's art, but their drawings don't go in as they are: not cropped, traced, recolored, masked or lit up as neon. They're also never featured, credited as the app's art or shown off in its marketing. What ships is drawn new for this app. The exception is finished art the owner supplies for the app themselves, like the brick wall photo, which goes in as given.

## Put it online (Netlify)

1. In Netlify, choose **Add new site → Import an existing project** and pick this repository. The settings come from `netlify.toml`, so there's nothing to fill in.
2. Turn on forms: **Site configuration → Forms → Enable form detection**, then deploy again so Netlify finds the `listing` form.
3. Get an email for every sign-up: **Forms → Form notifications → Add notification → Email notification**.
4. Optional: add your domain under **Domain management**.

## Downtown business listings

The real downtown businesses (about 190) come from the Easton Main Street Initiative's [Shop Downtown Easton](https://www.shopdowntowneaston.com/) directory: name, category, address, phone, website and map location. Their written descriptions aren't copied. Each of those listings carries `"source": "shopdowntowneaston"` in `site/data/places.json`, and the directory credits the source. The directory has no hours, so these listings show no OPEN sign until a business sends its hours through the sign-up form.

## Turning a sign-up into a listing

Sign-ups arrive in Netlify under **Forms → listing**, with any photo attached. Nothing goes live automatically. You check each one first, then add it to a file in `site/data/`:

| Listing type | File |
| --- | --- |
| Business, landmark, park | `places.json` (`type`: `food`, `shop`, `landmark` or `outdoors`) |
| Creative service | `places.json` (`type`: `creative`) |
| Artist | `artists.json` |
| Event | `events.json` |
| Day & Night plan | `guides.json` |

A business looks like this:

```json
{"id":"rivertown-bagels","name":"Rivertown Bagels","type":"food","sub":"Bagels · Breakfast","price":"$",
 "addr":"12 Centre Square, Easton, PA","lat":40.69125,"lng":-75.20905,
 "hours":{"default":"07:00-14:00","mon":"closed"},
 "url":"https://instagram.com/rivertownbagels","phone":"(610) 555-0100",
 "photo":"/photos/rivertown-bagels.jpg",
 "blurb":"Kettle-boiled bagels and schmears, made every morning."}
```

- **`id`**: lowercase words joined by hyphens. Must be unique.
- **`hours`**: 24-hour time ranges. `default` covers every day not named separately; days are `sun` `mon` `tue` `wed` `thu` `fri` `sat`. Use `"closed"` for days off and `"17:00-02:00"` for places open past midnight. Leave `hours` out entirely if it doesn't apply.
- **`photo`**: save it in `site/photos/` and point to it.
- **Creatives** also take `"tags":["Logos","Menus"]` and `"rate":"From $175"`.
- **Events** take either `"date":"2026-11-14"` with `"start"` and `"end"`, or a `"repeat"` rule like the farmers' market entries. Events show for the next two weeks.

### Placing a pin

Open the app with `#pick` at the end of the address (for example `https://your-site/#pick`), go to the spot on the map, and tap it. The app shows the latitude and longitude to copy into the listing.

## Branded Polaroid frames

Any business or artist can have its own Polaroid frame: one of Aerin's Little Apple frames with their logo printed on the bottom strip. When a visitor taps “Make a Polaroid” at that business, their frame comes up first (“Another frame” then goes through the regular ones).

- People ask for one on the Get Listed form (the checkbox under Logo). After you publish their listing, the request waits under **Polaroid frames** in `/admin/`.
- You can also make one for any listed business or artist from the picker there, uploading their logo file if they haven't sent one.
- In the studio: pick the frame, where the logo goes, its size, tilt and position, and check the preview. **Approve frame** puts it live; **Download** gives you the PNG to send them; **Remove** takes it down.
- Frames kept in the repo (like Dark Martha Stewart's) live in `site/data/polaroids.json`.

## Takeovers

Listings are free. Takeovers are the one spot you can book, and the app always labels them. Everything lives in `site/data/takeovers.json`:

- **Business weeks** (4 a month): add `{"weekOf": "2026-11-09", "place": "<listing id>", "headline": "...", "offer": "..."}`. `weekOf` is that week's Monday. The business's sign sits at the top of Today for the week, and its listing gets a Takeover tag.
- **Artist months** (1 a month, a trade): add `{"month": "2026-12", "artist": "<artist id>", "headline": "...", "art": {"banner": "/photos/december.jpg", "alt": "..."}}`. With a banner, the artist's art takes over the top of Today with a credit.
- **Seasons** (Christmas): set the dates, `vendorSpots`, and add vendors as `{"place": "<listing id>", "offer": "..."}`. During the season the neon goes red and green, snow falls, and Today gets a holiday vendors section. Your own seasonal art goes in `art.banner`.
- **Prices**: set `prices.businessWeek` and `prices.vendorSpot` to numbers to show them on the booking page; leave them `null` to show "Ask about pricing".

Requests come in through the booking page at `/takeovers/` and land in Netlify under **Forms → takeover**. Nothing is booked until you add it to the file. Approve, invoice, and add it once it's paid.

## Time of day and weather

The app follows Easton's real sun. Sunrise and sunset are worked out in the app itself (NOAA's sunrise equation, good to a minute or two), so this works offline. From them it picks one of five looks, checked every minute:

| Phase | When | Look |
| --- | --- | --- |
| Dawn | 40 minutes before sunrise to 50 after | pink-blue wash, signs fading off |
| Daylight | the rest of the day | sunlit brick, neon switched off (OPEN signs stay lit) |
| Golden hour | 75 minutes before sunset to 10 after | orange wash, signs warming up |
| Blue hour | 10 to 55 minutes after sunset | deep blue wash, signs on |
| Night | until dawn | full neon |

The windows are in `phaseAt()` in `site/assets/app.js`; the looks are at the end of `site/assets/app.css`.

The weather on Today comes from the [National Weather Service](https://www.weather.gov/): free for any use (including a business), no account or key, refreshed every 30 minutes. If the weather can't load, the panel still shows the sun's arc and the next sunrise or sunset.

## The photo at the top of Today

The top of the Today screen shows a real photo of an Easton sign, with the neon Confluence name over it. Save the photo in `site/photos/` and fill in `heroPhoto` in `site/data/settings.json`:

```json
"heroPhoto": {"src": "/photos/hero.jpg", "alt": "The Lafayette Bar sign on Northampton Street at dusk", "credit": "Photo: Jane Doe"}
```

`alt` describes the photo for people using screen readers; `credit` shows in the photo's corner (leave it empty to hide it). With no photo, Today opens with the neon name alone.

## Example content

The businesses, guides and events are real: the businesses come from the downtown directory, the guides stop only at real places, and the only events are the farmers' market's real dates. What's still an example: the featured artists and the artist takeovers (marked `"example": true`), until real artists sign up. Set `"showExamples": false` in `site/data/settings.json` to hide them.

Guide notes stay plain on purpose: they say what to do at a stop, never claim anything about a business (a dish, a table, opening times) that hasn't been confirmed with it.

## Notes

- Map tiles come from OpenStreetMap, which is fine for a launch. If the app gets heavy traffic, switch to a tile provider with a free tier (such as MapTiler or Stadia Maps) by changing the one `L.tileLayer` line in `site/assets/app.js`.
- The map library (Leaflet 1.9.4) and fonts (Grandstander, Covered By Your Grace, Bebas Neue, League Spartan and Barlow Condensed under the SIL Open Font License, and Yellowtail and Permanent Marker under the Apache License 2.0; each license file sits beside the fonts) are stored in the repository, so the site doesn't depend on outside services to load.

## The look

The app is the Easton Supper Club's flyers taped to a red brick wall (`site/img/brick.jpg`, a photo supplied by the owner, pinned in place so everything scrolls over it, and darkened by the time of day) under neon, with the Little Apple Easton oval logo (`site/img/logo.png`, a small copy in `logo-small.png`) as the sign: it glows red after dark and sits flat with a shadow by day. Content sits on torn paper scraps (cream, wine, navy and lined paper) with a strip of tape, in the supper club's fonts: Grandstander for headings (standing in for More Sugar) and Covered By Your Grace for text. The sign at the top of Today is CONFLUENCE in the supper club's letters, lit as red neon after dark and outlined red by day. Text on paper uses the supper club's inks; neon only glows on the brick. The paper layer is at the end of `site/assets/base.css`; the app's version is at the end of `site/assets/app.css`.

**The opening.** On a first visit the Delaware draws in running south, the Lehigh flows into it from the west, and the sign at the confluence flickers on (by day it fades in instead); then "Come on in." On later visits, once per session, only the sign catches over the running rivers, about a second, then the app. A tap skips it, and with reduced motion the first visit shows the finished screen and later visits skip it. The code is `welcome()` in `site/assets/app.js`; the styles are at the end of `site/assets/app.css`.

Dark Martha Stewart's brand shows up in the look, never as extra copy: the gold Stardust trail that follows the cursor or a finger and gilds a word when it's tapped (`site/assets/stardust.js`, the same one as the Stone Gallery concept), her lime for saved things, the research assistant drawn in chalk on the Day & Night screen, and a small hexagon maker's mark. Permanent Marker is under the Apache License 2.0.


## Downtown events feed

Events come in automatically from three public calendars: the Easton Main Street Initiative's [Shop Downtown Easton calendar](https://www.shopdowntowneaston.com/calendar/) (its iCal feed, the next 50 events), the [Easton Public Market](https://eastonpublicmarket.com/calendar/) and the [Easton Farmers' Market](https://eastonfarmersmarket.com/events/) (both run The Events Calendar, read through its public REST feed). `netlify/functions/downtown-events.mjs` reads all three and serves them at `/api/downtown-events`; Netlify's CDN keeps a copy for an hour, so each site is asked about once an hour. Only the title, date, time, venue, cost, categories and a link back to the event's page are used, not descriptions or photos. An event listed on two calendars shows once, and the Public Market's opening-hours notices ("Market closed" and the like) are left out. The app matches each event to a listing by its venue, street address or the venue in its title ("… at the State Theatre"), and credits the calendars on the Events screen. If a calendar is down, the others still come through; if all are, the app shows its own events (`site/data/events.json`) as usual.

## Artists from the ACE directory

`site/data/artists.json` lists the member artists of the [Arts Community of Easton (ACE)](https://www.eastonart.org/ace-artists): name, medium and the link each one gives on ACE's page (their own site, Instagram or Linktree), marked `"source": "ace"`. Their artwork isn't copied; until an artist sends their own photo, the app shows a plain head-and-shoulders silhouette. Each ACE artist's page credits the ACE directory and invites them to send photos, links and a few words through the Creative option on the form at `/join/#creative`. Dark Martha Stewart's own entry stands in for Aerin Soroka's ACE listing. The made-up example artists were removed once real ones were in.

## Creatives

Town has two sections: Businesses and Creatives. Creatives holds artists and creative services together (artists from `site/data/artists.json`, plus any place with `"type": "creative"`), with filters for Painters, Photographers, Makers, Mixed media and Available for hire. A creative is "available for hire" when their entry has `"hire": true`; they choose it with the checkbox on the Get Listed form, where Creative is one option (the old Artist and Creative service options were merged; `/join/#artist` still opens it).

## Presenting sponsor

Under the sign on Today there's a "Presented by" line. Until someone sponsors the app it reads "your name here?" and links to the sponsor card on `/takeovers/#sponsor`, where it can be requested like any takeover. To fill it, set `sponsor` in `site/data/takeovers.json`, for example `{"name": "Terra Cafe", "place": "terra-cafe", "from": "2027-01-01", "until": "2027-12-31"}` (`place` links to their listing; or give `url` for a website). Set `prices.sponsorYear` to show a price; null shows "Ask about pricing".

## Visitor counter

A small private counter, so there are real numbers to show sponsors. The app reports each screen view and what people open (a listing, an event, a creative, a guide, the sponsor spot, a link out) to `/api/hit`; `netlify/functions/visits.mjs` keeps daily totals in Netlify Blobs (`package.json` lists the one package it needs). Nothing personal is stored: no cookies, no IP addresses, no device details. A "visitor" is one phone or computer on one day, which the app marks itself by remembering the date in that device's own storage. The numbers are at `/stats/` (not linked from the app, and hidden from search engines). Open the app once with `?nocount` on each of your own devices to keep your visits out; `?count` turns counting back on.

## The rivers, live

Today has a card under the weather with the Delaware at Easton and the Lehigh at Glendon (just above where it meets the Delaware): the level now, rising or falling over three hours, how far below flood stage, the Lehigh's flow, and a line of the last two days. `netlify/functions/rivers.mjs` reads NOAA's National Water Prediction Service (gauges ESTN4 and GLDP1, run with the USGS) and serves `/api/rivers`, cached 15 minutes. At or near flood stage the card says so in red.

## Postcards

My plan has "Make it a postcard", and each Day & Night guide has "Send as a postcard". The app writes the plan onto Aerin's postcard (`site/img/postcard.jpg`: the brick and the sign on the left, a red star stamp and an empty postmark on the right): the date inked into the postmark, the day, each stop with its time and venue, signed "See you downtown." People can send it straight from the share sheet or save it. The drawing is `drawPostcard()` in `site/assets/app.js`; a `signoff` can be passed in, and a seasonal or sponsored card only needs a new image with the same layout.

## Polaroids

Every event and place page has "Make a Polaroid". It opens the phone's camera or photo library; the app puts the photo in one of Aerin's five aged Polaroid frames (`site/img/polaroid/frame-1.png` to `frame-5.png`, each with its own Little Apple Easton stamp), writes what it was, where and the date on the frame clear of the stamp, and lays it on the brick, then offers Send it, Save it and Another frame. Each frame's photo window and caption spot are listed in `FRAMES` in `site/assets/app.js`; a new frame needs only its file and those numbers. It's all drawn on the phone (`drawPolaroid()` in `site/assets/app.js`); the photo is never uploaded. Postcards now invite people to bring a camera, so a postcard sent ends in a Polaroid shared. Polaroids made are counted on the stats page by event or place (no photos are counted, only that one was made).

## Home screen and privacy

After a minute in the app, or after opening three things, a one-time paper note suggests putting Little Apple Easton on the home screen: an Add it button on Android and desktop Chrome, and the Share → Add to Home Screen taps on iPhone. It never shows once the app is on the home screen or after it's closed (`confluence-a2hs` in the phone's storage). `/privacy/` says in plain words what the app keeps and doesn't; it's linked from Today, Get Listed, Takeovers and the stats page. Update its date when anything it describes changes.

## English and Spanish

Every page can be read in English or Spanish. The **EN / ES** switch is in the app's top bar, on the welcome screen and at the top of Get Listed, Takeovers, Thanks and Privacy. The first visit follows the phone's language; after that the choice is remembered (`confluence-lang` in the phone's storage). `site/assets/i18n.js` holds the Spanish and swaps the text as each screen appears: buttons, labels, headings, help text, placeholders, alt text, dates and times ("Jue 3 dic", "7:30 p.m."), weather, river levels, the guides, Winter Village and the featured artist's bio, and the words drawn on postcards and Polaroids. Names of businesses, artists and places stay as they are, and so do events that come in from the outside calendars (they arrive in English). Forms still send their answers to Netlify with the same field names, so submissions look the same either way.

**Adding or changing English text:** add the same words with their Spanish to `ES` in `site/assets/i18n.js`, or the Spanish page shows them in English. Text with dates, times or numbers is handled by the patterns below the dictionary. The Spanish uses a friendly *tú* for Easton's Puerto Rican and Dominican neighbors; have a native speaker read it before announcing it.

## Who can be listed

Downtown Easton and the West Ward. Listings outside downtown are fine as long as they're in the West Ward; they go on the map at their real address.

## Reviewing listings at /admin/

Listings sent through Get Listed (and takeover requests) no longer need to be downloaded. Each time a form is sent, `netlify/functions/submission-created.mjs` runs on its own: it saves the answers, saves the photo right away (Netlify's photo links expire), places the address on the map with the U.S. Census geocoder and reads the hours into the app's format (`netlify/lib/listing-tools.mjs`). Everything waits at **/admin/**, a private page (password, hidden from search engines) where each submission is filled in the way the app will show it: fix anything, then Publish or Reject. Published listings live in Netlify Blobs and the app reads them from `/api/listings` (`netlify/functions/listings.mjs`), adding them to, or updating, the ones in `site/data`. Photos are shrunk to 1200px when published. Published listings can be taken down again from the same page. Takeover requests show as read-only cards: reply, invoice, then Mark handled.

**One-time setup:** in Netlify, Site configuration → Environment variables, add `ADMIN_PASSWORD` with a password only you know, then redeploy. Until it's set, /admin/ says so and nothing private is shown.

Listings sent before this went live are in `site/data` already; to move one of those to /admin/ control, nothing is needed: publishing a business with the same name from /admin/ updates it.

## Tape

Every paper scrap (`.enamel`, `.tin`, `.shoppe`) gets a strip of real tape across its top edge, sitting a little over half on the paper. `site/assets/tape.js` deals the strips in page order from a deck of nine (`site/img/tape`: cream-yellow, grey, orange, grid, mustard, white, chartreuse, yellowed, orange), ordered so neighbours never match and look-alikes stay apart; each has its own tilt, length and spot (the `[data-tape]` rules in `site/assets/base.css`). To add a colour, cut it to a PNG with a transparent background, add it to the deck in base.css and raise `DECK` in tape.js.

## Little Apple Easton

The app is **Little Apple Easton** ("All the good stuff… in one bite."), a nod to the New Yorkers moving in. The sign is Aerin's cream Little Apple oval; Polaroids use her eleven Little Apple frames; the postcard carries the new sign on its brick side. The web address is confluence-easton.netlify.app (eastonconfluence.app once it's connected).

## WJRH radio

On iPad and computer, a small "WJRH 104.9" button sits next to the megaphone on Today. Tapping it plays Lafayette College's student station live (the stream from `https://internetstreamer.lafayette.edu/`, the same one wjrh.org uses); tapping again stops it. The player lives outside the screens, so it keeps playing while people move around the app. Hidden on phones.
