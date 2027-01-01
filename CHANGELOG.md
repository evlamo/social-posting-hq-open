# Changelog

What changed in Social Posting HQ, newest first.

## 1.2.0, January 2027

Posts and backups from 1.0.0 and 1.1.0 open as they were.

**The list says what went out**

- You can't swap the video while a post is marked as posted. For another file, the page offers a new post.
- Each mark keeps the file name and the name the post had. A mark from an older version that belongs to another video says that the file name was not kept.
- The list shows the day a post was made and the day it went out. If you marked it on another day than you posted it, press **Change the day**.
- The page says "Marked as posted", because it knows only what you pressed.
- The Approve card no longer says "with other text" about the same text.
- One link counts as the same one however it was shared. A link to a profile or channel is refused.

**Your data**

- Two tabs saving together could lose a posted mark or undo a deletion. They now take turns. Reload old tabs first. Without Web Locks the page warns you and keeps changes in the tab only. Simultaneous saves were tested in Chromium only.
- If a save has to wait longer than half a second, the page can say so. On a normal close it leaves queued typing for another tab or the next visit if there is room. A crash can still lose unfinished work.
- Marks that look alike show the post name and the start of the video fingerprint. Repeated copies of one notice share one button. After you use it, the post heading comes back into view.
- If your version of a post stays, you can still use the text of the version in the backup. Before, it was dropped without a word. Text that was still waiting in a message in that backup is not shown.
- When a backup or two tabs leave two marks for one place, the mark from the last edited version of the post counts. The other appears beside the post with its day, text and any file name or link saved with it.
- The list and the Backup page warn that the browser can clear your list and show the last backup date recorded in this browser. The page asks the browser to keep the list.
- A second copy of the page on one domain can have its own list. The name of the page, the link to its code, the folder and the name of the saved list are in `src/site.ts`. The name of the list is the same as before.
- On a phone, the message that nothing is saved stays in sight.

**Checking and writing**

- A hashtag that is in the caption already is not added again. The finished hashtags and a count that is too high show under the field.
- **Start from the last post** copies the words and places of your last post, never its video or approval.
- A wide video is "Worth a look" for TikTok, not "Fits", because TikTok gives no rule about shape that we could find.
- The messages about frame rate on Instagram and MOV on TikTok say what each site's two pages say. Two more limits from Instagram's page for software are on the Limits page.
- A video a little over a limit shows its length as 3:00.6, not 3:00.
- Six months after a limit was read, a stop says so.

**Posting**

- Once one place is marked as posted, the page names the places you still have to approve. **Mark as posted** is now the last numbered step.
- On a small touch screen the steps for Instagram and TikTok start with the caption, and every place names its app.
- Saving the video says that you can skip it if you still have the video.
- A pasted link stays after a look at another place or step.

**For developers**

- Every message and the Limits page are built from the numbers in `src/limits.ts`.
- New tests for faults that the old ones let through.

## 1.1.0, December 30, 2026

- **Look around with a sample**, for when you have no video at hand. It is kept apart from your own posts and is gone when you close the tab.
- On the Post screen, saving the video comes first. For YouTube, opening the site comes before the two copy buttons, so the second copy doesn't wipe a title that was not pasted yet.
- If the text was changed after you copied it, **Mark as posted** says so before it records anything.
- The reason under a button goes away once another button has worked, and says "Not copied." when nothing was copied.
- The second tap of a double tap on **Mark as not posted** no longer answers the question. The link stays in the field, and the question says what goes away.
- When two tabs changed the same text, the message says that deleting one leaves the text in your post as it is.
- A missing title has a link to the field for it.
- A shorter README, new pictures, and the list of other tools on its own page.

## 1.0.0, December 30, 2026

The first public version.

- Checks a video for Instagram Reels, YouTube Shorts and TikTok, on your device.
- One text for all three, or a different one for each, with live counts.
- An approval for each place, tied to the exact text and file, also when the post is open in two tabs or a backup is loaded.
- Handover: copy the text, save the video, open the upload page, keep the link.
- Open in two tabs, each tab saves only what you changed in it. If both changed the same text, both are kept and the page says so. If a post changed while the page asks about deleting it, it asks again.
- A list of posts in the browser, with a backup file. A post that can't be read is put aside and offered as a file, and the others stay.
- Every platform limit has its source and the date it was read. Where TikTok's own pages disagree about picture size or file type, you get a warning and not a stop.
