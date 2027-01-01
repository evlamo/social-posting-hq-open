# Security

## Reporting a problem

Please report security problems privately, not in a public issue.

On GitHub, use the [private report form](https://github.com/evlamo/social-posting-hq-open/security/advisories/new). Only the maintainer can see it. You need a GitHub account.

Say what you did, what happened, and which browser and version you used. Please don't attach a real customer's video.

This is a small project with one maintainer, so there is no promised response time and no bounty.

## Which version is covered

Only the newest version gets fixes.

## What matters most

These would be serious:

- any way for a video, text or list to leave the browser without the person choosing it
- a video or backup file that runs code in the page
- a backup file that puts a harmful link behind **See it on Instagram**, or that removes posts
- a way to approve, copy, save or mark a post with a text or video that differs from what was approved, also with two tabs open or after loading a backup
- saved posts or text that disappear without a message, or a list the page saved but can't open again

## What it does and doesn't protect

There is no server that receives anything, and there are no accounts, so there is no copy with us to steal. The built page tells the browser to refuse requests to any address but its own.

Approval guards against mistakes, not against people. Anyone who can use the browser can press **Approve**, and anyone who can edit a backup file can change what it says.

Browsers keep saved work per domain, not per folder. Two copies of this page on one domain share one list, unless each has its own name for it in `src/site.ts`. That name keeps them apart, but it does not protect anything: any other page on the same domain could still read the list. For the web version that means other pages published under `evlamo.github.io`.

The list is not encrypted. A backup is a plain text file with your captions and links in it. On a shared computer, save a backup somewhere private and check that the new file is there before using **Delete everything** on the **Backup** page. If part of the list could not be read, use **Save the copy** and check for that file too before pressing **Delete the copy**.
