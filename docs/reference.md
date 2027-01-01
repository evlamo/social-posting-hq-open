# Reference

Every screen, check and count. The limits themselves are on the page, under [Limits](https://evlamo.github.io/social-posting-hq-open/#/limits).

## Checks

The page looks inside the file. It doesn't go by the file's name.

| Check | Instagram Reels | YouTube Shorts | TikTok |
|---|---|---|---|
| Shape | Warns if it is not the tall shape Instagram fills the screen with | Stops a wide video | Warns if it is wide, because TikTok gives no rule we could find. Shows the others |
| Picture size | Warns if the short side is too small | No rule found | Warns if only one of its two pages takes it, either way up. Stops if neither does |
| Length | Warns if it is very short, or too long to be shown to new audiences. Stops over the limit | Stops over the limit | Stops over the limit |
| File size | No rule found | Stops over the limit | Stops at the limit |
| Sound | Warns if there is none, or it is silent | Same | Same |
| File type | Warns if not MP4 or MOV | Warns if not MP4, MOV or WebM | Warns for MOV, stops others that are not MP4 or WebM |
| Video format | Warns if not H.264 or HEVC | Warns if not H.264 | Warns if not H.264, HEVC, VP8 or VP9 |
| Frame rate | Warns if it is too low | Not checked | Warns if it is too low or too high |

One more warning shows when part of the file is missing: it holds much less video than it says it should, or an MP4, MOV or WebM file says that it goes on after its own end. This can't always be told. A file cut off exactly between two of its parts, and other file types, can pass without a warning. Play a downloaded video to the end before you approve it.

"Stops" means that you can't approve the video for that place. "Warns" never stops you. A length may be off by a tenth of a second, because the last frame often is, and 29.97 frames a second counts as 30. A GB is 1,000,000,000 bytes. A length with part of a second over is shown with it, such as 3:00.6.

Each limit has the day it was read. Six months after that day, the line that stops a video or text also says when its limit was read and that it may have changed.

Anything your browser can't read says **Could not check**. It is never shown as a pass.

### Where a platform's own pages disagree

Each platform has pages for people who post and pages for software that posts. Some numbers differ. For picture size and file type, this page stops only what both refuse. For length and hashtags it goes by the page for people, because you post by hand. A test compares this table with the Limits page.

| | For people who post | For software that posts | What this page does |
|---|---|---|---|
| TikTok, picture size | [720 x 1280 or higher](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok) | [360 to 4,096 pixels on each side](https://developers.tiktok.com/docs/en/content-posting-api-media-requirements) | Warns between the two, so a square or small video can be approved |
| TikTok, file type | [MP4 or WebM](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok) | [MP4, WebM or MOV](https://developers.tiktok.com/docs/en/content-posting-api-media-requirements) | Warns for MOV |
| TikTok, length | [Up to 30 minutes](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok) | [Up to 10 minutes, and 3 or 5 for some accounts](https://developers.tiktok.com/docs/en/content-posting-api-media-requirements) | Uses 30, because you post by hand |
| Instagram, length | [Up to 20 minutes](https://help.instagram.com/270963803047681) | [3 seconds to 15 minutes](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media) | Uses 20, and warns under 3 seconds |
| Instagram, frame rate | [At least 30 a second](https://help.instagram.com/1038071743007909) | [23 to 60 a second](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media) | Warns under 30, and says under 23 that it may be refused |
| Instagram, file size | No number found | [Up to 300 MB](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media) | Doesn't warn, because you post by hand |
| Instagram, hashtags | [Up to 5](https://help.instagram.com/351460621611097) | [Up to 30](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media) | Uses 5, because you post by hand |

## Text

| Field | Where it goes |
|---|---|
| Title | YouTube only. YouTube needs one |
| Caption | The caption on Instagram and TikTok, the description on YouTube |
| Hashtags | Added under the caption after an empty line |

Hashtags can be typed with or without #, with spaces, commas or new lines between them. Repeats are dropped, also one that stands in the caption already. The finished hashtags are shown under the field. One with a sign inside, such as `#new-york`, gets a warning, because sites may cut it off at the sign.

Spaces and empty lines at the start and end are removed. Line breaks inside the caption stay.

**Counting.** The counts are for the exact text that will be copied, so the caption's count includes the hashtags and the empty line. A line break counts as 1. A plain letter counts as 1. Most emoji count as 2 or more, which is how TikTok's documents describe it. Instagram and YouTube don't say how they count emoji, so the number may be a little higher than theirs. Hashtags in the caption count as well, and for YouTube those in the title too.

**What stops an approval:** text or hashtags over the limit on Instagram, a caption over the limit on TikTok, a title or description over YouTube's limit, so many hashtags that YouTube ignores them all, no title for YouTube, and < or > in YouTube text. Too many hashtags on TikTok only warns, because no page of TikTok confirms that limit.

**The most one field can hold** is 100,000 characters, far above any platform's limit, and 5,000 for a link. A longer paste is not taken: the field keeps what it had, and a message under it says so.

## Marks on a post

| Mark | Meaning |
|---|---|
| Draft | Nothing is posted yet, and at least one place you ticked is not approved |
| Approved | Nothing is posted yet, and every place you ticked is approved |
| 1 of 3 posted | Posted to some places and not to others yet |
| Posted | Every place you ticked is marked as posted |
| Needs a look | Something was changed in two tabs, or by a backup, and the post has a message about it. This comes before the others |

## Approval rules

- An approval covers the exact title, text and file that will be handed over. An edit that leaves them unchanged can keep it. **Write** points out older approvals that repeat a tag after the caption. The counts and **Copy** include that repeat until the text is edited or the approval is taken back.
- Before approval, the card warns if another post is marked for the same file and place. With the same text it blocks approval; with different text it shows the day. A mark kept beside a post gives no warning on the card.
- The page needs your video to approve. After a reload, choose it again first.
- If another matching post is marked after approval, **Post** shows its day before any steps. The steps stay available, but **Mark as posted** is off. **View the earlier post** opens the marked place and moves keyboard focus to its name.
- Nothing can be marked as posted without an approval.
- While a mark counts, you can't mark that post again for that place, or mark the same video and text there from another post. A mark kept beside a post blocks neither.
- Marking a place fixes its posted text and hides **Change the video**. For another file the page offers a new post. A backup can still pair a post with a mark for a different video.
- The video you chose is used only while it is the one saved with the post. If the post's video changes in another tab or through a backup, the page asks you to choose it again. Until then that tab can't play, approve, save or mark that post.
- If the approved text changed after you copied it, **Mark as posted** says so once and marks nothing. The next press marks it with the text on the screen.
- A mark keeps the day you pressed the button, the file name and the name of the post. If it went out on another day, press **Change the day**. A day that has not come yet is refused.
- A post marked before version 1.2.0 can have another video by now. Its mark has no file name, so the page says that the name was not kept. It does not guess.
- **Mark as not posted** removes the mark and the link, after asking. If the text of the post is different by now, the text it was posted with goes away too, and the question says so.
- An approval counts only for the text and video on your screen. If another tab changed them a moment ago, nothing is approved, and the page asks you to look again.

## Links

A link you pasted stays in its field while this tab is open, also after a look at another place or step, until you mark the post or reload.

Paste a link to one post on that site's own pages, not a front page, upload page, profile or channel. `https://` is added if you leave it out. The page checks a link you add against the marks that count, not notes beside posts. It recognizes common ways to share the same link: `youtu.be/...`, `/watch?v=...` and `/shorts/...` with the same video are one link. A short TikTok link hides the video it goes to, so it is only compared with other short links. The page doesn't open the link to see if it works.

| Button | Opens |
|---|---|
| Open Instagram | <https://www.instagram.com/> |
| Open YouTube | <https://www.youtube.com/upload> |
| Open TikTok | <https://www.tiktok.com/tiktokstudio/upload> |

## What is kept, and where

| What | Where | How long |
|---|---|---|
| Text, approvals, links, dates, and facts about the video, with its file name | This browser's storage | Until you delete it, or the browser clears it |
| Typing still waiting to save when you leave | A separate copy in this browser, if there is room | Until the page saves it or the browser clears it |
| The video | This tab only | Until you close or reload the tab |
| The sample to look around with | This tab only, apart from your posts | Until you close the tab |
| Backup files | Wherever the browser saves the download, if allowed | Check for the new file before deleting any posts |

A backup is a JSON file you can open in a text editor. It is not encrypted. The page refuses files with a newer backup format. The largest it will read is 50 MB.

## Platform limits

They are on the page itself, under [Limits](https://evlamo.github.io/social-posting-hq-open/#/limits): every limit, a link to the page it was read on, and the day. The list there is made from the same numbers the checks use, so it is the one to trust. It also names what could not be found. In the code, all of it is in `src/limits.ts`.
