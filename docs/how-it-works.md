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
| `src/site.ts` | The name, the address of the code, the folder, and the name the list is saved under |
| `src/limits.ts` | Every platform limit, its source and the date. Also names, site links and link rules |
| `src/text.ts` | Putting the text together, reading hashtags, counting |
| `src/checks.ts` | The checks and the live counts |
| `src/posts.ts` | All rules about approval and posting, as plain functions |
| `src/media.ts` | Reading the video with Mediabunny, listening for sound, the fingerprint |
| `src/end.ts` | Telling if the end of a file is missing |
| `src/backup.ts` | Writing, reading and merging backups |
| `src/storage.ts` | Saving, and what happens when saving fails |
| `src/join.ts` | Putting two versions of one post together, field by field |
| `src/ui` | Screens and shared parts |
| `scripts` | The license list, test clips, a small static server and the docs pictures |
| `tests` | Unit tests and browser tests |

## Approval

Approval records the title, text, file fingerprint and time. New approvals also record `single: true` so they never switch to the older rule for repeating hashtags. `exact` in `src/posts.ts` supplies the words for counts, approval, copying and repeat checks. For an older approval, `settle` accepts the old spelling only if it matches the approval and the fields haven't been edited.

`markPosted` runs `settle` again, then refuses if there is no approval, if the place is already marked, if another post with the same file and text is marked there, or if the link is not from that site or is used elsewhere. The copy buttons use the same text and check the saved list again when pressed.

These checks use the marks that count, not the notes beside a post. A second tab checks the saved list again before marking. If it can't save, it can have a mark of its own.

## Two tabs, one list

The tabs take turns. `src/tab.ts` asks for one Web Lock named after the list. Only after getting it does the tab read `localStorage` again, apply the change and write the list. There is no wait between those steps. This covers new posts, edits, deletions, backup loads, the backup date and moving or deleting unreadable data. A storage event updates the screen. It never writes an old list back. A later deletion can be deliberate, so the page does not try to undo it.

Buttons wait for their turn before showing a result. Typing normally appears right away. If a save waits longer than half a second, **Saving changes...** can show. It is not a promise: a warning that is already there takes its place, and a browser that is stuck writing can't draw it. The page asks the browser to warn before leaving with unsaved work. On `pagehide`, it puts pending edits, with the posts they started from, under a separate `-typing-` key. A tab that sees the key, or the next visit, reads it under the same lock and removes it after saving. The list and backup format have not changed.

Use HTTPS or localhost. If the lock is missing or refused, the page warns and makes no shared saves. Save a backup instead. Reload older tabs: they don't take the lock. The lock does not stop another program from writing, and storage can be full or cleared. A crash or a browser that skips `pagehide` can lose pending work. Wait for saves to finish, especially after pressing a button. Only Chromium was tested for reads across processes under the lock.

Each tab remembers every post as it was saved when the tab last read it. What is different on its screen is what was changed in that tab. A save puts only those fields onto the post as it is saved now (`join` in `src/join.ts`). That goes for the title, the caption, the hashtags, text of its own for one place, the places, the video, the approvals and the posted marks. It works the same when a change waited because storage was full.

If two tabs changed the same field to something different, the text of the tab that saves last is in the field. The page keeps other text in `aside`. You can delete it or, for an editable field, use it instead. For a video only the name of the other file is kept. If one tab removes a mark while the other edits it, the mark stays. When two marks are kept, the mark from the last edited version of the post counts, even if it has the earlier day. The other appears beside the post.

Check the link if a tab couldn't save and missed a second posting of the same video and text. A day correction and a link can merge without a note. If the second mark has a corrected day or was made at exactly noon, it can get the first posting's link.

After every join, `settle` runs, so an approval stays only if it matches the joined post exactly.

A post that was deleted in one tab stays if another tab has a change in it that was not saved yet, and the page says that it was kept. A backup has no edit history. The last edited version of the post supplies the text and video. Ties go to this browser. The other version's text stays beside the post. If this browser's version is used, text that was already beside the post in the backup is not taken over. A mark in just one version stays. If both have the same video, text and day, a missing link is filled in from the other mark. Different links, videos, texts or days leave two marks. The chosen version's mark counts, not necessarily the later posting.

A tab holds the chosen file together with its fingerprint. The file is used for a post only while that fingerprint equals the one saved with the post. This is asked again at the moment of each action, from the newest saved list: play, approve, copy, save the video and mark as posted. A post whose video was changed in another tab or by a backup therefore asks for its file again.

Approve, copy, save the video and mark also compare the post as it was drawn with the post as it is now (`changedSince` in `src/posts.ts`). If the text or video differs, the action is refused and the screen shows the new version. A post or list is deleted only if it is still the one the person was asked about. If it changed meanwhile, the page says so and asks again. Removing a posted mark works the same way.

A browser can keep a page in memory, for the back button or while a phone sleeps, without telling it what other tabs saved meanwhile. So the list is read again whenever a page comes back.

If the text was copied and then changed and approved again, a mark would record words that may not be on the site. So a tab remembers what it copied last for each place, in memory only, and `copiedOld` in `src/ui/state.ts` stops the first **Mark as posted** when the approved text is another one.

## The sample

`?sample` opens the same page with a clip and text of its own. The clip, `public/sample.mp4`, is a color gradient and a tone, made by `scripts/make-clips.ts`. Everything runs through the same code. Only the list is kept elsewhere: in `sessionStorage`, which belongs to one tab, so the sample can't read or change yours. Backups and choosing another video are left out there.

## The fingerprint

The file is read in parts of 8 MB. Each part gets a SHA-256, and the list of those gets one more. All bytes count, and memory use stays small. It is not the same number as a plain SHA-256 of the file.

## What the browser can and can't tell

Mediabunny reads the container itself, so size, length, type, format and frame rate don't depend on what the browser can play. Listening for sound does need the browser's decoder. The page listens until it hears something above about -60 dB, for up to 8 seconds of work. If it can't decode, or hears nothing in that time and hasn't reached the end, the answer is "Could not check".

Playlist formats are left out on purpose, because a playlist can point to other addresses.

## Counting text

The page counts UTF-16 units, the way JavaScript does. TikTok's documents name the same way. Instagram and YouTube don't say how they count, and this way is never lower than counting whole characters. An emoji therefore counts as 2 or more.

## Saving

The browser receives a download request, not a check that the file exists. A backup request leaves an ID, not a date. **I have the file** records the date only if the request still matches. A newer request in another tab or **Delete everything** cancels the old confirmation button's effect.

**Change the day** saves the chosen day as `day` (`YYYY-MM-DD`). Older tabs read only `at`, so the page also saves noon on that day on this device. The reader uses `day` first. It also reads a plain day in `at`. A timestamp alone uses the calendar of the device reading it, because the original time zone isn't in the record.

The list is one JSON text in `localStorage`, in the same form as a backup. A browser has one such storage for a whole domain, so two copies on one domain need two names. The name is `STORE` in `src/site.ts`. It is typed there and does not come from the folder, so a page that moves to another folder still finds its list. The web version keeps the name it had from the start. The reader checks field types and limits, not whether the text is true.

The fields and the reader share one pair of limits, `LONGEST` and `LONGEST_LINK` in `src/text.ts`. Before a change is saved it is read back the same way, and a change that would not come back is not made. So everything that was saved can be opened again.

Each post is read on its own. One that can't be read does not hide the others: it stays in the saved text exactly as it was found, and is offered as a file. A list that can't be read at all is moved whole to a second key and offered the same way. The file loads again on the **Backup** page as far as it can be read, and the page asks before it does.

Any other backup is refused as a whole if one post in it is not right, unless you agree to load only the readable posts. A link on a mark must belong to its site. In a hand-edited file, an old-style link note can show another site's address as plain text, not a link you can open.

Videos are not stored. They can be large, browsers limit and clear such storage, and a clear question after a reload is more honest than a copy that may be gone.

## Nothing from outside

The build adds a content security policy that allows only the page's own files. Each browser test fails if the page asks any other address for something, and one test tries it on purpose and expects a refusal. The dev server (`npm run dev`) runs without this policy.

## Hosting your own copy

Run `npm run build` and put `dist/` on any static host, under `/social-posting-hq-open/`. For another folder, name or code address, change `src/site.ts`. Nothing else holds them. If another copy runs on the same domain, give yours its own `STORE` there, or the two share one list and "Delete everything" in one empties the other. Do it before anyone uses your copy, and don't change it later: under a new name the page opens as on a first visit. Use HTTPS: browsers switch off the fingerprint and copy features on plain HTTP, except on `localhost`.
