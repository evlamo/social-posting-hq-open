# Social Posting HQ

Social Posting HQ checks a short video for Instagram Reels, YouTube Shorts and TikTok, lets you approve the exact post for each one, and hands you the video and text to post yourself.

It is one web page. There is nothing to install, no account and no price, and your video never leaves your device.

![The Approve screen. Three cards show the same video with the exact text for Instagram, YouTube and TikTok. Instagram is approved and YouTube is next.](docs/images/approve.png)

- **Check.** See if the video fits each place before you upload it: shape, picture size, length, file size, sound, file type and format.
- **Write.** Type the title, caption and hashtags once, and change them for one place where you need to. The counts show each place's own limit.
- **Approve.** See the exact post on one card per place and press **Approve**. Change one letter or the video afterward, and the approval is gone.
- **Post.** Copy the text, save the video, open the site's own upload page, and keep the link.

**It does not post for you.** It never signs in anywhere and never asks for a password.

No real users have tried it yet. So far it has only been tested with automated tests and made-up test clips, and no post has been made with it. If something goes wrong, please [open an issue](https://github.com/evlamo/social-posting-hq-open/issues).

## Who it is for

Small businesses that post the same short video in two or three places by hand, and want one calm look at it before it goes out. It also suits two people sharing a computer, where one prepares the post and the other says yes.

## Who should use something else

If you want posts to go out by themselves at a set time, use a scheduler. These have a free way in. We read their pages on December 29, 2026, and they can change.

| Use this | If you want | What its page said that day |
|---|---|---|
| [Meta Business Suite](https://www.facebook.com/business/help/794942355314453) | To schedule reels for Instagram and Facebook, on a computer or phone | Made by Meta, for its own places only |
| [Instagram app](https://www.facebook.com/business/help/3294660970775616) | To schedule from your phone | For public accounts. Up to 25 posts a day, up to 30 days ahead |
| [YouTube Studio](https://support.google.com/youtube/answer/1270709) | To schedule a Short | Set a date and time while you upload |
| [TikTok on a computer](https://www.tiktok.com/support/faq_detail?id=7078299678101477893&category=web_posts) | To schedule a TikTok | For business accounts, or 10,000 followers and up. From 15 minutes to 10 days ahead |
| [Buffer](https://buffer.com/pricing) | One place that posts to many | Free plan: up to 3 channels, 10 scheduled posts for each. You connect your accounts |
| [Postiz](https://github.com/gitroomhq/postiz-app) | An open source scheduler | Free if you run it on your own server. You connect your accounts |

Social Posting HQ is the better fit when you want the checks and the sign-off, and don't want to connect your accounts to anything. You can use it together with the platforms' own schedulers: approve here, then schedule there.

## Quick start

### In a browser

Open <https://evlamo.github.io/social-posting-hq-open/> and press **Choose a video**. The [walk-through](docs/walkthrough.md) shows the rest, step by step.

### On your own computer

You only need this to change the code or run your own copy. You need [Node.js](https://nodejs.org/) 22.18 or newer.

```sh
git clone https://github.com/evlamo/social-posting-hq-open.git
cd social-posting-hq-open
npm install
npm run dev
```

Open <http://localhost:4391/social-posting-hq-open/>.

## How it fits into a normal day

You finish a clip in your video app and save it as an MP4. Open Social Posting HQ, choose the clip, and read what does not fit. If the picture is too small for TikTok, save it again larger now, not after a failed upload.

Write the caption once. Shorten it for one place if you like. Look at the three cards and approve them, or ask the person who decides to look and press the button.

Then post: copy, save, open, paste. Press **Mark as posted** each time. Next month, when you wonder if a clip already went out, the list tells you.

## Limits

**Of the platforms.** Every limit the page uses is on its **Limits** page and in the [reference](docs/reference.md), with a link to where it was read and the date. Platforms change them without notice. One is not confirmed: TikTok's limit of 5 hashtags comes from news reports, so it only gives a warning.

**Of this tool.**

- It does not post, schedule, or know what happened on the site. "Posted" means you said so.
- Your video is not kept. After a reload it asks for the video again and checks that it is the same file.
- Your list lives in one browser on one device. Make a [backup](docs/walkthrough.md#keep-a-backup). Browsers can clear saved data, and Safari may do it after 7 days without a visit.
- When your browser can't tell something, the page says "Could not check". It never calls that a pass.
- It can't always tell that the end of a file is missing. Play a downloaded video to the end first.
- Approval is a clear step, not a lock. Anyone who can use the browser can press the button.
- It can't judge what is in the video, music rights, or a platform's content rules.
- It knows three places, and its text is in English only.

## Privacy

There is no server that receives your video or text. The page is a set of plain files, and the rest happens in your browser. There are no accounts, statistics, tracking or cookies, and the page tells your browser to refuse any address but its own. The links to Instagram, YouTube and TikTok are ordinary links that open only when you press them.

You can check this yourself. Open the page and choose any video once, then turn off Wi-Fi. Checking, writing and approving still work.

The website that serves the page (GitHub Pages, for the web version) can see that your browser asked for it, as any website can.

## Questions

**Is it really free?** Yes. There is no paid version.

**Does it work on a phone?** Yes. On a phone, save the video and use the Instagram, YouTube or TikTok app to post it.

**Which browsers were tested?** On December 30, 2026, on a Mac, with automated tests: Chromium at computer and phone size, and Firefox at computer size. The Firefox run covers the whole way from a video to a link, the video checks and two open tabs. Safari was not tested, and neither was a real phone. If you use one, please tell us how it goes.

**It says something does not fit, but the site takes it.** Then the limit may have changed. Please [tell us](https://github.com/evlamo/social-posting-hq-open/issues) with a link to the platform's page.

**Why is my video "Worth a look"?** It can be posted, but there is something to know, such as no sound or a shape that Instagram may crop. You can approve it anyway.

**Can two people use the same list?** Only by passing a backup file along. There is no shared account.

More in [troubleshooting](docs/troubleshooting.md).

## More

- [Walk-through](docs/walkthrough.md)
- [Reference](docs/reference.md): every check, count and limit
- [Troubleshooting](docs/troubleshooting.md)
- [How it works inside](docs/how-it-works.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md) and [changes](CHANGELOG.md)

## License

[MIT](LICENSE). The open source software inside it is listed in [THIRD_PARTY.md](THIRD_PARTY.md).

Instagram, YouTube and TikTok are trademarks of their owners. This project is not connected with them.
