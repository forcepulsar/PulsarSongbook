# Pulsar Songbook

A Progressive Web App (PWA) for managing and displaying song lyrics with chord annotations in ChordPro format.

## Features

### Song Management
- **Song Library**: Browse all songs with search and filtering
- **ChordPro Support**: Full support for ChordPro format with chord positioning
- **Edit Mode**: Edit songs with live preview using CodeMirror
- **Rich Metadata**: Track language, difficulty, learning status, priority, and notes
- **Import/Export**: Import from Salesforce format, export to JSON

### Display Features
- **Auto-scroll**: Automatic scrolling with adjustable speed
- **Font Controls**: Adjustable font size (10-30px)
- **Chord Toggle**: Show/hide chords
- **Transpose (modern app)**: Shift displayed chords up/down by one semitone, from −12 to +12, with Reset. Works in fullscreen; resets when switching songs and never changes saved content.
- **Fullscreen Mode**: Distraction-free viewing
- **Keyboard Shortcuts**: Quick access to all features

### PWA Features
- **Offline Support**: Works without internet connection
- **Installable**: Add to home screen on mobile/desktop
- **Offline library**: Firestore's offline cache keeps every song you've loaded
- **Service Worker**: Fast loading and caching

## Browser Compatibility

### Main App (Modern Version)

**Minimum Requirements:**
- **Safari 13.1+** (iOS 13.4+, macOS Catalina 10.15.4+)
- **Chrome 80+**
- **Firefox 72+**
- **Edge 80+**

**Required Features:**
- ES2022 JavaScript
- Optional chaining (`?.`)
- React 19
- Modern Web APIs (Service Workers, `localStorage`)

### Legacy Version (iOS 12 Support)

For older devices, a legacy version is available at `/legacy/`:

**Supported:**
- **Safari 12+** (iOS 12.5.7+)
- All ES5-compatible browsers (2009+)

**Features:**
- ✅ Song list with search
- ✅ Song display with ChordPro rendering
- ✅ Auto-scroll with speed controls
- ✅ Font size adjustment
- ✅ Keyboard shortcuts

**Not Available:**
- ❌ Editing
- ❌ Filters
- ❌ PWA installation
- ❌ Offline mode

**Auto-Redirect:** iOS 12 devices automatically redirect to the legacy version.

**Data Sharing:** Both apps read the same Firestore library, so a song saved in the main app shows up in the legacy version on its next load. The legacy app reads over Firestore's REST API and needs a connection.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite
- **Database:** Firebase Firestore (offline cache via the SDK); device settings in `localStorage`
- **Auth:** Firebase Auth (Google sign-in)
- **ChordPro Parser:** chordsheetjs
- **Editor:** CodeMirror 6
- **PWA:** vite-plugin-pwa (Workbox)
- **Styling:** Tailwind CSS
- **Routing:** React Router v7

## Development

### Prerequisites

- Node.js 18+
- npm 9+

### Installation

```bash
# Install dependencies (--legacy-peer-deps is set in .npmrc)
npm install

# Firebase config: copy the six VITE_FIREBASE_* values into .env.local
```

### Development Server

```bash
# Start dev server (http://localhost:5175)
npm run dev
```

### Build

```bash
# Build for production
npm run build

# Preview production build
npm run preview
```

### Testing Legacy Version Locally

```bash
# Start dev server
npm run dev

# Visit http://localhost:5175/legacy/
# It reads songs straight from Firestore; nothing to import first.
# On-device diagnostics: /legacy/selftest
```

## Project Structure

```
pulsar-songbook/
├── src/
│   ├── components/         # React components
│   ├── contexts/           # Auth and theme providers
│   ├── hooks/              # Custom React hooks
│   ├── lib/                # Utilities and libraries
│   │   ├── chordpro/       # ChordPro parsing and rendering
│   │   └── settings.ts     # Device settings (localStorage)
│   ├── services/
│   │   └── firestore.ts    # All song and set list reads/writes
│   ├── types/              # TypeScript types
│   ├── App.tsx             # Main app component
│   └── main.tsx            # App entry point
├── index.html              # Includes the inline ES5 iOS 12 redirect
├── public/
│   ├── icons/              # PWA icons
│   └── legacy/             # Legacy version for iOS 12
│       ├── index.html      # HTML shell
│       ├── app.js          # Vanilla JavaScript (ES5)
│       ├── firestore-rest.js # Reads songs from the Firestore REST API
│       └── styles.css      # Plain CSS
├── dist/                   # Production build output
├── worker/index.js         # 404s missing /assets/* files (Cloudflare)
├── wrangler.jsonc          # Cloudflare Workers config
├── firestore.rules         # Firestore security rules (deployed by hand)
├── vite.config.ts          # Vite configuration
├── tsconfig.json           # TypeScript configuration
├── DEPLOYMENT.md           # Deployment instructions
└── README.md               # This file
```

## Deployment

Hosted on **Cloudflare Workers static assets**. See
[DEPLOYMENT.md](./DEPLOYMENT.md) for the full guide.

### Quick Steps

**Deploying is merging to `main`.** Cloudflare Workers Builds runs
`npm run build:cf` then `npx wrangler deploy`. Nothing is built or uploaded by
hand.

1. Open a PR, get it green, merge to `main`.
2. Watch the build under Worker → **Deployments**.
3. Verify — a `200` is not enough, since stale DNS or a cached service worker can
   fake success:
   ```bash
   curl -sI https://songbook.julianvirguez.com/ | grep -iE "^server|^cf-ray"
   ```
   Want `server: cloudflare` and a `cf-ray` ending `-SYD`. Then check the app
   renders, a song opens, and Google login works.

> **Note on config:** the six `VITE_FIREBASE_*` values are **build variables on
> the Worker**, not `.env.local` — CI has no `.env.local`. A missing one gives a
> green build that loads to a blank page, which `npm run build:cf` is there to
> catch. `.env.local` is still needed for local `npm run dev`.

## Keyboard Shortcuts

### Song Display
- **Space** - Start/stop auto-scroll
- **[** - Decrease scroll speed
- **]** - Increase scroll speed
- **+** or **=** - Increase font size
- **-** - Decrease font size
- **C** - Toggle chords visibility
- **F** - Toggle fullscreen
- **G** - Open Google search for song
- **Y** - Open YouTube search for song
- **S** - Open Spotify search for song
- **Escape** - Exit fullscreen or go back

### Song List
- Type to search

## ChordPro Format

Songs use ChordPro format for chord annotations:

```chordpro
{title: Amazing Grace}
{artist: John Newton}

[G]Amazing [G7]grace how [C]sweet the [G]sound
That saved a wretch like [D]me
I [G]once was [G7]lost but [C]now I'm [G]found
Was [Em]blind but [D]now I [G]see
```

**Supported Directives:**
- `{title: ...}` - Song title
- `{artist: ...}` - Artist name
- `{comment: ...}` - Comments (shown in green)

**Chord Notation:**
- `[ChordName]` - Chord positioned above following lyrics
- Supports all standard chord notations: `C`, `Dm`, `G7`, `Amaj7`, `F#m`, etc.

### Writing songs for transposition

Put each chord in brackets: `[C]Lyrics [G/B]here [Am]next`. Both the root
and bass note of a slash chord transpose. For instrumental passages, prefer
`[C] [G] [Am] [F]`. Existing grouped progressions such as `[|C G Am| x2]`
are also supported, preserving spacing, bar lines and repeat counts.

Use `{comment: Intro}` and `{capo: 2}` for instructions rather than `[Intro]`
or `[Capo 2nd fret]`. Separate fingerings and playing instructions from chords.
For example, write `[D/F#]` and put `2x0233` in a comment.

Transposition uses sharps when shifting both up and down (for example, G down
one semitone becomes F#). Reset restores the original song's spelling.
Unrecognized bracketed labels stay unchanged as a whole and appear in an
expandable review list. Plain-text chords outside brackets, tablature, comments,
key/capo metadata and fret numbers remain unchanged. The semitone count is
relative to the saved chart, not a detected song key or a capo recommendation.
No song migration or extra dependency is required. The separate iOS 12 legacy
viewer does not yet have these controls.

A read-only check on 2026-09-30 found 154 songs: 143 with bracketed notation
and 11 without it. The new renderer handled all 154 at seven tested offsets
without errors; 24 songs contained labels requiring review (including normal
section labels and fingering notes). Some charts also contain plain-text chord
rows that must be converted to bracketed notation to transpose.

## Data Format

Songs are stored in Firestore. Settings → Export downloads them in Salesforce format:

```json
{
  "records": [
    {
      "attributes": {
        "type": "song__c",
        "referenceId": "song__cRef1"
      },
      "Song__c": "Song Title",
      "Artist__c": "Artist Name",
      "Language__c": "English",
      "ChordPro_Content__c": "{title: Song}\n[C]Lyrics",
      "Difficulty__c": "Easy",
      "My_Level__c": "Play Well",
      "Priority__c": "High",
      "Learning_resource__c": "https://...",
      "Editing_Notes__c": "Notes..."
    }
  ]
}
```

## Legacy Version Development

The legacy version is a standalone vanilla JavaScript app for iOS 12 compatibility:

**Location:** `public/legacy/`

**Files:**
- `index.html` - HTML shell (no modern features)
- `app.js` - Vanilla JavaScript with ES5 syntax
- `firestore-rest.js` - Keyless, `GET`-only Firestore REST client
- `styles.css` - Plain CSS (no preprocessors)

**Development:**
1. Edit files in `public/legacy/`
2. No build step required (vanilla JS)
3. Test at `http://localhost:5175/legacy/`
4. Run `npx vitest run tests/legacy`: it catches modern syntax and APIs that would break Safari 12

**Data Source:**
- Reads songs from Firestore over the REST API, same library as the main app
- Online-only: no local cache, no service worker
- See `LEGACY_VERSION.md` for details

## License

Private project - All rights reserved

## Support

For deployment or technical issues, see [DEPLOYMENT.md](./DEPLOYMENT.md) troubleshooting section.

---

**Last Updated:** 2026-12-02
