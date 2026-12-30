# Reference

Every screen, check, count and limit.

## Checks

The page looks inside the file. It doesn't go by the file's name.

| Check | Instagram Reels | YouTube Shorts | TikTok |
|---|---|---|---|
| Shape | Warns if it is not 9:16 | Stops a wide video | Shows it. No rule found |
| Picture size | Warns if the short side is under 720 pixels | No rule found | Warns under 720 x 1280, either way up, and over 4,096 pixels. Stops under 360 pixels |
| Length | Warns under 3 seconds and over 3 minutes, stops over 20 | Stops over 3 minutes | Stops over 30 minutes |
| File size | No rule found | Stops over 256 GB | Stops at 10 GB |
| Sound | Warns if there is none, or it is silent | Same | Same |
| File type | Warns if not MP4 or MOV | Warns if not MP4, MOV or WebM | Warns for MOV, stops others that are not MP4 or WebM |
| Video format | Warns if not H.264 or HEVC | Warns if not H.264 | Warns if not H.264, HEVC, VP8 or VP9 |
| Frame rate | Warns under 30 a second | Not checked | Warns outside 23 to 60 a second |

One more warning shows when part of the file is missing: it holds much less video than it says it should, or an MP4, MOV or WebM file says that it goes on after its own end. This can't always be told. A file cut off exactly between two of its parts, and other file types, can pass without a warning. Play a downloaded video to the end before you approve it.

"Stops" means that you can't approve the video for that place. "Warns" never stops you. A length may be off by a tenth of a second, because the last frame often is, and 29.97 frames a second counts as 30. A GB is 1,000,000,000 bytes.

Anything your browser can't read says **Could not check**. It is never shown as a pass.

### Where a platform's own pages disagree

Each platform has pages for people who post and pages for software that posts. Some numbers differ. For picture size and file type, this page stops only what both refuse. For length and hashtags it goes by the page for people, because you post by hand.

| | For people who post | For software that posts | What this page does |
|---|---|---|---|
| TikTok, picture size | [720 x 1280 or higher](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok) | [360 to 4,096 pixels on each side](https://developers.tiktok.com/docs/en/content-posting-api-media-requirements) | Warns between the two, so a square or small video can be approved |
| TikTok, file type | [MP4 or WebM](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok) | [MP4, WebM or MOV](https://developers.tiktok.com/docs/en/content-posting-api-media-requirements) | Warns for MOV |
| TikTok, length | [Up to 30 minutes](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok) | [Up to 10 minutes, and 3 or 5 for some accounts](https://developers.tiktok.com/docs/en/content-posting-api-media-requirements) | Uses 30, because you post by hand |
| Instagram, length | [Up to 20 minutes](https://help.instagram.com/270963803047681) | [3 seconds to 15 minutes](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media) | Uses 20, and warns under 3 seconds |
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

**What stops an approval:** text or hashtags over the limit on Instagram, a caption over the limit on TikTok, a title or description over YouTube's limit, more than 60 hashtags on YouTube, no title for YouTube, and < or > in YouTube text. More than 5 hashtags on TikTok only warns.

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

- An approval covers the exact title, text and file. Any difference clears it.
- If you already posted the same file with the same text to that place, the card says so and has no Approve button.
- The page needs your video to approve. After a reload, choose it again first.
- Nothing can be marked as posted without an approval.
- The same post can't be marked twice for one place. The same video with the same text can't be marked from a second post either.
- The same video with other text is allowed, and the card says when it was posted before.
- After a place is marked as posted, its text is fixed. The post keeps its video, and **Change the video** is gone. For another file the page offers a new post.
- The video you chose is used only while it is the one saved with the post. If the post's video changes in another tab or through a backup, the page asks you to choose it again. Until then that tab can't play, approve, save or mark that post.
- If the approved text changed after you copied it, **Mark as posted** says so once and marks nothing. The next press marks it with the text on the screen.
- A mark keeps the day you pressed the button, the file name and the name of the post. If it went out on another day, press **Change the day**. A day that has not come yet is refused.
- A post marked before version 1.2.0 can have another video by now. Its mark has no file name, so the page says that the name was not kept. It does not guess.
- **Mark as not posted** removes the mark and the link, after asking. If the text of the post is different by now, the text it was posted with goes away too, and the question says so.
- An approval counts only for the text and video on your screen. If another tab changed them a moment ago, nothing is approved, and the page asks you to look again.

## Links

A link has to be on that place's own site, and not its front page, its upload page, or a profile or channel. `https://` is added if you leave it out. One link can belong to one post only, and a link counts as the same one however it was shared: `youtu.be/...`, `/watch?v=...` and `/shorts/...` with the same video are one link. A short TikTok link hides the video it goes to, so it is only compared with other short links. The page doesn't open the link to see if it works.

| Button | Opens |
|---|---|
| Open Instagram | <https://www.instagram.com/> |
| Open YouTube | <https://www.youtube.com/upload> |
| Open TikTok | <https://www.tiktok.com/tiktokstudio/upload> |

## What is kept, and where

| What | Where | How long |
|---|---|---|
| Text, approvals, links, dates, and facts about the video, with its file name | This browser's storage | Until you delete it, or the browser clears it |
| The video | This tab only | Until you close or reload the tab |
| The sample to look around with | This tab only, apart from your posts | Until you close the tab |
| Backups | Your downloads folder | Until you delete them |

A backup is a JSON file you can open in a text editor. It is not encrypted. One from a newer version of the page is refused with a message. The largest it will read is 50 MB.

## Platform limits

All read on December 29 and 30, 2026. "Written for software that posts" means the platform states it in its pages for developers, and the tool has no such number for posting by hand. The site you see may differ.

### Instagram Reels

| | Limit | Read at | Note |
|---|---|---|---|
| Caption | 2,200 characters | [Instagram Platform, IG User Media](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media) | Written for software that posts |
| Hashtags | Up to 5 | [How to use hashtags on Instagram](https://help.instagram.com/351460621611097) |  |
| Shape | Between 1.91:1 and 9:16 | [Reel size and aspect ratios on Instagram](https://help.instagram.com/1038071743007909) |  |
| Best shape | 9:16, to avoid cropping or blank space | [Instagram Platform, IG User Media](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media) | Written for software that posts |
| Picture size | At least 720 pixels | [Reel size and aspect ratios on Instagram](https://help.instagram.com/1038071743007909) |  |
| Frame rate | At least 30 a second | [Reel size and aspect ratios on Instagram](https://help.instagram.com/1038071743007909) |  |
| Length | Up to 20 minutes | [Record a reel on Instagram](https://help.instagram.com/270963803047681) |  |
| Length for new audiences | Over 3 minutes is not recommended to new audiences | [Record a reel on Instagram](https://help.instagram.com/270963803047681) |  |
| Hashtags, for software that posts | Up to 30 | [Instagram Platform, IG User Media](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media) | Written for software that posts |
| Length, for software that posts | 3 seconds to 15 minutes | [Instagram Platform, IG User Media](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media) | Written for software that posts |
| File type | MP4 or MOV | [Instagram Platform, IG User Media](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media) | Written for software that posts |
| Video format | H.264 or HEVC | [Instagram Platform, IG User Media](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media) | Written for software that posts |

What we could not find: a file size limit for posting by hand.

### YouTube Shorts

| | Limit | Read at | Note |
|---|---|---|---|
| Title | 100 characters | [Upload YouTube videos](https://support.google.com/youtube/answer/57407) |  |
| Description | 5,000 characters | [Upload YouTube videos](https://support.google.com/youtube/answer/57407) |  |
| Title and description | No < or > | [YouTube Data API, Videos](https://developers.google.com/youtube/v3/docs/videos) | Written for software that posts |
| Hashtags | Over 60 and all are ignored | [Find playlists and videos using hashtags](https://support.google.com/youtube/answer/6390658) |  |
| Shape | Square or tall | [Understand three-minute YouTube Shorts](https://support.google.com/youtube/answer/15424877) |  |
| Length | Up to 3 minutes | [Understand three-minute YouTube Shorts](https://support.google.com/youtube/answer/15424877) |  |
| File size | Up to 256 GB | [Upload videos longer than 15 minutes](https://support.google.com/youtube/answer/71673) |  |
| File type | MP4, MOV, WebM and others | [Supported YouTube file formats](https://support.google.com/youtube/troubleshooter/2888402) |  |
| Video format | H.264 recommended | [YouTube recommended upload encoding settings](https://support.google.com/youtube/answer/1722171) |  |

What we could not find: a smallest picture size for Shorts.

### TikTok

| | Limit | Read at | Note |
|---|---|---|---|
| Caption | 2,200 characters | [Content Posting API, Direct Post](https://developers.tiktok.com/docs/en/content-posting-api-reference-direct-post) | Written for software that posts |
| Hashtags | Up to 5 | [Social Media Today, Aug 17, 2025](https://www.socialmediatoday.com/news/tiktok-implements-five-hashtag-limit-per-post/757857/) | **Not confirmed.** News report |
| Picture size | 720 x 1280 or higher | [Tools for creators (TikTok Studio on the web)](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok) |  |
| Length | Up to 30 minutes | [Tools for creators (TikTok Studio on the web)](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok) |  |
| File size | Less than 10 GB | [Tools for creators (TikTok Studio on the web)](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok) |  |
| File type | MP4 or WebM | [Tools for creators (TikTok Studio on the web)](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok) |  |
| Picture size, for software that posts | 360 to 4,096 pixels on each side | [Content Posting API, Media Requirements](https://developers.tiktok.com/docs/en/content-posting-api-media-requirements) | Written for software that posts |
| Length, for software that posts | Up to 10 minutes, and 3 or 5 for some accounts | [Content Posting API, Media Requirements](https://developers.tiktok.com/docs/en/content-posting-api-media-requirements) | Written for software that posts |
| File type, for software that posts | MP4, WebM or MOV | [Content Posting API, Media Requirements](https://developers.tiktok.com/docs/en/content-posting-api-media-requirements) | Written for software that posts |
| Video format | H.264, HEVC, VP8 or VP9 | [Content Posting API, Media Requirements](https://developers.tiktok.com/docs/en/content-posting-api-media-requirements) | Written for software that posts |
| Frame rate | 23 to 60 a second | [Content Posting API, Media Requirements](https://developers.tiktok.com/docs/en/content-posting-api-media-requirements) | Written for software that posts |

What we could not find: a rule about shape. The hashtag limit comes from news reports.

The page's own **Limits** screen shows the same list. In the code, all of it is in `src/limits.ts`.
