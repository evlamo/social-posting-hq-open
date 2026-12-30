# How it works inside

For developers. Social Posting HQ is a TypeScript and React app that builds to static files. It has no server side.

## From a file to a posted mark

```
video file
  -> src/media.ts    read in the browser: facts and a fingerprint
  -> src/checks.ts   facts and text compared with src/limits.ts
  -> src/posts.ts    the rules: write, approve, clear, mark as posted
  -> src/storage.ts  the list, saved in localStorage
  -> src/ui          the screens
```

| File | What is in it |
|---|---|
| `src/limits.ts` | Every platform limit, its source and the date. Also names, upload pages and link rules |
| `src/text.ts` | Putting the text together, reading hashtags, counting |
| `src/checks.ts` | The checks and the live counts |
| `src/posts.ts` | All rules about approval and posting, as plain functions |
| `src/media.ts` | Reading the video with Mediabunny, listening for sound, the fingerprint |
| `src/backup.ts` | Writing, reading and merging backups |
| `src/storage.ts` | Saving, and what happens when saving fails |
| `src/ui` | Screens and shared parts |
| `scripts` | The license list, test clips, a small static server and the docs pictures |
| `tests` | Unit tests and browser tests |

## Approval

Approving stores the title, the text, the file's fingerprint and the time. Every change to a post passes through `settle`, which builds the exact text again and compares all three. If anything differs, the approval is dropped and the reason is kept for the screen.

`markPosted` runs `settle` again, then refuses if there is no approval, if the place is already marked, if another post with the same file and text is marked there, or if the link is not from that site or is used elsewhere. The copy buttons read from the stored approval, not from the text fields, so what is copied is what was approved.

The steps are guarded in the rules and not only on the screen, and every change starts from the newest saved list, so a second open tab can't mark the same post again.

## The fingerprint

The file is read in parts of 8 MB. Each part gets a SHA-256, and the list of those gets one more. All bytes count, and memory use stays small. It is not the same number as a plain SHA-256 of the file.

## What the browser can and can't tell

Mediabunny reads the container itself, so size, length, type, format and frame rate don't depend on what the browser can play. Listening for sound does need the browser's decoder. The page listens until it hears something above about -60 dB, for up to 8 seconds of work. If it can't decode, or hears nothing in that time and hasn't reached the end, the answer is "Could not check".

Playlist formats are left out on purpose, because a playlist can point to other addresses.

## Counting text

The page counts UTF-16 units, the way JavaScript does. TikTok's documents name the same way. Instagram and YouTube don't say how they count, and this way is never lower than counting whole characters. An emoji therefore counts as 2 or more.

## Saving

The list is one JSON text in `localStorage`, in the same form as a backup. Reading it back checks every field, so a damaged list or an edited backup can't put a strange value on the screen. A list that can't be read is moved to a second key and offered as a file.

Videos are not stored. They can be large, browsers limit and clear such storage, and a clear question after a reload is more honest than a copy that may be gone.

## Nothing from outside

The build adds a content security policy that allows only the page's own files. Each browser test fails if the page asks any other address for something, and one test tries it on purpose and expects a refusal. The dev server (`npm run dev`) runs without this policy.

## Hosting your own copy

Run `npm run build` and put `dist/` on any static host, under `/social-posting-hq-open/`. For another folder, change `base` in `vite.config.ts`. Use HTTPS: browsers switch off the fingerprint and copy features on plain HTTP, except on `localhost`.
