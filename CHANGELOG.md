# Changelog

## 1.2.0, January 2027

Changes since the public 1.0.0 release. Lists and backups from 1.0.0 and 1.1.0 still open with their approvals and posted marks.

**Check, write and approve**

- **Look around with a sample** opens a made-up post apart from your list. **Start from the last post** reuses words and places, not the video or approvals.
- A wide video now gets a warning for TikTok. The checks explain conflicting limits and show fractions of a second just over a time limit.
- **Write** shows which hashtags it adds. It skips tags already in the caption. An older approval that repeated a tag keeps the exact words until edited. The counts, approval, copy and repeat check use the same words.
- A long title ends in dots when it won't fit in the field. Click in the field to edit the full title.
- **Approve** counts places already approved or posted when you stop partway. For a repeat, it names the place that needs different text. Press Tab for **Skip to Post**, or Tab again to skip to the next approval. The video controls still follow.

**Post and keep a record**

- If two posts were approved before either was marked, **Post** warns above the steps when the same video and words are already marked there. You can follow the steps or jump to the marked place on the earlier post, but you can't mark it twice.
- On a small touch screen, Instagram and TikTok start with the caption when there is one. For YouTube, open the site before copying the title and any description. Empty captions get no paste step.
- A pasted link stays while you check another step. A refused link brings the reason into view beside the field and gives it to screen readers. The page checks common forms of the same link and refuses profile links.
- If you changed the approved text after pressing Copy, **Mark as posted** warns once before recording it. The page names the places still needing approval and points you to the new video if another tab changed it.
- A marked post keeps its video. New marks include the file and post names. The list shows the days you made and marked each post. **Change the day** saves a calendar day that stays put across time zones unless a tab left on an older version saves the list again.

**Saving and backups**

- Downloads now ask you to look for the file. Backup names include the time. Find the file before pressing **I have the file**. When the browser saves that confirmation, the list and **Backup** show the file date and count current posts missing from the file or different from their copies. Deleted posts don't count.
- When you tap to delete a post, the delete button in the question stays off for half a second so a double tap can't say yes.
- Tabs take turns saving. Reload older tabs before editing. Without Web Locks, changes stay in the tab and the page warns you. A slow save can show **Saving changes...**. On a normal close, queued typing can be recovered if there is room. A crash can still lose work. Simultaneous saves were tested in Chromium only.
- Loading a backup can keep the other version's words beside a post. If there are two different marks for one place, the version edited last supplies the mark that counts. The other stays beside it until you choose **Delete this record**.
- A second copy of the page can have its own list. Set the list name in `src/site.ts`.

## 1.0.0, December 30, 2026

The first public version.

- Checks a video for Instagram Reels, YouTube Shorts and TikTok, on your device.
- One text for all three, or a different one for each, with live counts.
- An approval for each place, tied to the exact text and file, also when the post is open in two tabs or a backup is loaded.
- Handover: copy the text, save the video, open the site, keep the link.
- Open in two tabs, each tab saves only what you changed in it. If both changed the same text, both are kept and the page says so. If a post changed while the page asks about deleting it, it asks again.
- A list of posts in the browser, with a backup file. A post that can't be read is put aside and offered as a file, and the others stay.
- Every platform limit has its source and the date it was read. Where TikTok's own pages disagree about picture size or file type, you get a warning and not a stop.
