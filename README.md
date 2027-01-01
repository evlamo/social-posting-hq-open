# Social Posting HQ

Checks a short video for Instagram Reels, YouTube Shorts and TikTok, lets you approve the exact post for each one, and hands you the video and text to post yourself. It is one web page: nothing to install, no account, and your video never leaves your device.

**[Open it](https://evlamo.github.io/social-posting-hq-open/)** or **[look around with a sample](https://evlamo.github.io/social-posting-hq-open/?sample)**, no video needed.

![The Approve screen. Three cards show the same video with the exact text for Instagram, YouTube and TikTok. Instagram is approved and YouTube is next.](docs/images/approve.png)

What is interesting about how it is built:

- **There is no server.** The page reads the video itself, in the browser: shape, length, format, frame rate, and if there is sound you can hear. Its own security policy blocks every other address, and each browser test fails if the page asks for one.
- **An approval is tied to the exact words and the exact file.** The file's fingerprint covers every byte. Change what will be copied and that approval is gone. An edit that leaves the copy unchanged can keep it.
- **Two tabs can share a list.** Saves take turns, even if you press both buttons at once. If both edit the same caption before either sees the other's change, the page shows both texts. [How two tabs save](docs/how-it-works.md#two-tabs-one-list).
- **"Could not check" is never a pass**, and every platform limit shows where it was read and when.

It is written in TypeScript with React, and uses [Mediabunny](https://mediabunny.dev/) to read video files. [How it works inside](docs/how-it-works.md) has the rest.

**It does not post for you.** It never signs in anywhere and never asks for a password.

**No real users have tried it yet.** So far it has only been tested with automated tests and made-up clips, and no post has been made with it. If something goes wrong, please [open an issue](https://github.com/evlamo/social-posting-hq-open/issues).

## How you use it

1. **Check.** Choose a finished clip and see what does not fit, before a failed upload tells you.
2. **Write.** Type the title, caption and hashtags once, and change them for one place where you need to. The counts show each place's own limit.
3. **Approve.** Look at one card per place with the exact post, or ask the person who decides to look, and press the button.
4. **Post.** Follow the steps for each place. Instagram opens its home page: choose **Create**, then **Post**. After posting on the site, press **Mark as posted** here. Next month the list shows what you marked as posted, where and on which day, and the page tells you if you choose the same file again.

The [walk-through](docs/walkthrough.md) shows every step with pictures.

## Who it is for

Small businesses that post the same short video in two or three places by hand, and want one calm look at it before it goes out. It also suits two people sharing a computer, where one prepares the post and the other says yes.

If you want posts to go out by themselves at a set time, use a scheduler instead. [Other tools](docs/other-tools.md) names six with a free way in.

## Run your own copy

You only need this to change the code or host it yourself. The built page needs no Node.js. To build or run the development server, use [Node.js](https://nodejs.org/) 22.18 or newer (`>=22.18`). Vitest requires `^22.12.0 || ^24.0.0 || >=26.0.0`. For the whole check use 22.18 or later in the 22 series, 24.x, or 26 and up.

```sh
git clone https://github.com/evlamo/social-posting-hq-open.git
cd social-posting-hq-open
npm install
npm run dev
```

Open <http://localhost:4391/social-posting-hq-open/>. Tests and the other commands are in [Contributing](CONTRIBUTING.md).

## Limits

**Of the platforms.** Every limit the page uses is on its [Limits page](https://evlamo.github.io/social-posting-hq-open/#/limits), with a link to where it was read and the date. Platforms change them without notice. One is not confirmed: TikTok's limit of 5 hashtags comes from news reports, so it only gives a warning.

**Of this tool.**

- It does not post, schedule, or know what happened on the site. "Posted" means you said so, on the day you pressed the button. You can put that day right.
- It knows a video by its exact file. The same clip saved again from your video app is a new file to it, so look through the list as well.
- Your video is not kept. After a reload it asks for the video again and checks that it is the same file.
- Reload older tabs before editing. Saving needs Web Locks, normally available on HTTPS or localhost. Without them, changes stay in the tab and the page warns you. Request a backup and check that you have the new file before leaving. If you see **Saving changes...**, wait for it to clear before closing. Only Chromium was tested for simultaneous saves.
- Your list lives in one browser on one device. Make a [backup](docs/walkthrough.md#keep-a-backup). The page can't see your downloads. Find the file before pressing **I have the file** to record the date. Browsers can clear saved data. Safari may do it [after 7 days without a visit](https://webkit.org/tracking-prevention/), which we did not test. The page asks the browser to keep it, and the browser may say no.
- It can't always tell that the end of a file is missing. Play a downloaded video to the end first.
- Approval is a clear step, not a lock. Anyone who can use the browser can press the button.
- It can't judge what is in the video, music rights, or a platform's content rules.
- It knows three places, and its text is in English only.

## Privacy

There is no server that receives your video or text, and there are no accounts, statistics, tracking or cookies. The links to Instagram, YouTube and TikTok open only when you press them. You can check this yourself: open the page and choose any video once, then turn off Wi-Fi. Checking, writing and approving still work.

GitHub Pages, which serves the page, can see that your browser asked for it, as any website can.

## Questions

**Is it really free?** Yes. There is no paid version.

**Does it work on a phone?** It is made to: copy the text, then post the video from the Instagram, YouTube or TikTok app. It was tested at phone size on a computer, not on a real phone.

**Which browsers were tested?** On January 1, 2027, on a Mac, with automated tests: Chromium at computer and phone size. Firefox was tested at computer size with version 1.1.0, on December 30, 2026, and not again with 1.2.0. That run covered the whole way from a video to a link, the video checks and two open tabs. Safari was not tested: its test engine did not start on the Mac this was made on, and nobody has opened the page in Safari on a real iPhone or Mac yet. If you do, please tell us how it goes.

**It says something does not fit, but the site takes it.** Then the limit may have changed. Please [tell us](https://github.com/evlamo/social-posting-hq-open/issues) with a link to the platform's page.

More in [troubleshooting](docs/troubleshooting.md).

## More

[Walk-through](docs/walkthrough.md) · [Reference](docs/reference.md) · [Troubleshooting](docs/troubleshooting.md) · [How it works inside](docs/how-it-works.md) · [Other tools](docs/other-tools.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changes](CHANGELOG.md)

## License

[MIT](LICENSE). The open source software inside it is listed in [THIRD_PARTY.md](THIRD_PARTY.md).

Instagram, YouTube and TikTok are trademarks of their owners. This project is not connected with them.
