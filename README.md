# Overdrive Media Direct Since MMX

**Kit:** `overdrivedirect2026` · [Website files](public/) · [Repository](https://github.com/gochristopher/odm)

**Target:** https://overdrivedirect.net/ · **Hosting:** IONOS Linux Web Hosting with webspace and SFTP. This is a static site. No WordPress, site builder, database, build command or GitHub integration is needed. A GitHub commit alone does not update IONOS.

## 1. Choose the right files

Extract `overdrivedirect2026.zip` or download and extract the GitHub repository. Open `public/`. Only the contents of that folder belong on the web server. The same site is in both downloads.

Upload these **six items together** (32 files including subfolders):

```
overdrivedirect2026/
  index.html
  favicon.ico
  favicon.svg
  apple-touch-icon.png
  site.webmanifest
  assets/
    site.css
    site.js
    audio/
    brand/
    fonts/
    images/
```

Keep names, capitalization and subfolders unchanged. Do not upload the preview HTML, the ZIP itself, this guide, `reference/` or `logos/`. Do not add another copy of the MP3. It is already inside `assets/audio/`.

## 2. Protect the current site

1. Sign in to [IONOS](https://my.ionos.com/). Under **Domains & SSL**, select `overdrivedirect.net`. Record its current destination and the `www` destination. Download a backup of the old site and leave its folder in place.
2. Choose the hosting contract containing the domain and webspace. If you have only a domain or MyWebsite Builder, confirm web hosting is available before proceeding. If a managed app is attached, back it up and confirm the consequences before disconnecting anything.
3. Leave email settings, MX records, SPF, DKIM and DMARC alone. Confirm the four email addresses below receive mail before launch.

## 3. Upload without flattening folders

1. Open [IONOS Hosting](https://my.ionos.com/hosting-overview). In the hosting package, open the **SFTP/SSH** or **FTP** access settings. Select an SFTP account that can access the destination. Use the host and username shown there, not your IONOS account login.
2. Open [FileZilla Client](https://filezilla-project.org/download.php?type=client). Choose **File > Site Manager > New Site**. Choose **SFTP - SSH File Transfer Protocol**, the IONOS host, port **22** unless IONOS specifies another, and **Ask for password**. Enter the SFTP username, connect and enter the SFTP password privately. Verify the server fingerprint with IONOS before accepting it.
3. On the **right** (server), create and open a new empty directory named `overdrivedirect2026` alongside the old site, not inside it. On the **left** (computer), open the folder from step 1. Drag all six listed items into the new server directory. Use binary transfer to preserve exact file bytes.
4. Wait for the queue to empty. Check **Failed transfers** is empty. Confirm `overdrivedirect2026/index.html` and `overdrivedirect2026/assets/site.css` exist. If you see `overdrivedirect2026/public/index.html`, select that inner `public` folder as the domain target instead.

**Browser-only alternative:** In [Webspace Explorer](https://my.ionos.com/webspace-explorer), create the same directory structure. Inside each destination folder, click **Upload**, select the corresponding files, then **Upload**. Repeat for each subfolder. FileZilla is easier because it transfers nested folders together.

## 4. Point the domain at the new folder

**If you use Cloudflare:** Check whether the domain is DNS-only or proxied before launch. If Cloudflare hosts your DNS, verify the web records there against the IONOS hosting target. Do not replace your nameservers or change mail records just to upload this kit. For proxied traffic, verify origin HTTPS before enforcing redirects. The policy text describes possible Cloudflare security features, not a record of your configuration. Review the enabled services, cookies and any injected analytics against the policies before going live. Uploading this site does not activate Cloudflare.

1. Open [Connect a domain to webspace](https://my.ionos.com/start-with-domain/connect-webspace?skipIntcpts=true). Select `overdrivedirect.net`, select the folder that **directly contains `index.html`**, then **Save**. This is the go-live step. Verify the domain status becomes **Active** and its target is correct. Do not point it to the ZIP or the GitHub repository.
2. Under **Domains & SSL > SSL certificates > Manage**, check the existing certificate. If needed, set up an IONOS-managed certificate for the domain using **Use for my IONOS website**. Confirm HTTPS works before enabling any redirect. Make sure `www.overdrivedirect.net` is also covered if used, and points or redirects to the same site.
3. Test HTTP. If it does not redirect to HTTPS, follow the IONOS HTTPS guide below. Back up any existing `.htaccess` before editing it. Do not overwrite unrelated rules.

## 5. Verify before removing any backup

- Open https://overdrivedirect.net/ in a private window and on a phone. Check that the tab reads **Overdrive Media Direct Since MMX**. Check the favicon, fonts, Porsche decal, wheel and road motion, pause button, galleries and dealership video. Hover or tap Honda: it should turn blue.
- Use **Engine sound** or the speaker icon. The 5.7-second GT3 RS clip plays once if the browser allows it. Autoplay blocking is normal. Reduced motion starts silent. Keep the audio credit in the accessibility section.
- Check [ADA](https://overdrivedirect.net/#accessibility), [privacy](https://overdrivedirect.net/#privacy-policy) and [cookies](https://overdrivedirect.net/#cookie-policy). Verify the phone link is 321-287-7300 and the `info`, `compliance`, `optout` and `cookies` mailboxes at `overdrivedirect.net` are working. Uploading files does not create mailboxes.
- **Troubleshooting:** Old page or 403? Check the domain target and `index.html`. Missing styles? Check `assets/site.css` is beside the page inside `assets/`. Missing sound? Try the speaker button and check `/assets/audio/overdrive-gt3.mp3`. If necessary, ask the host to serve MP3 as `audio/mpeg` and MP4 as `video/mp4` with byte-range support.
- **Rollback:** Restore the previous domain target recorded in step 2, including `www` if changed. Keep the old folder until the new site is fully verified.

## Official IONOS instructions

[FileZilla and SFTP](https://www.ionos.com/help/hosting/setting-up-and-managing-ftp-access/transferring-files-with-filezilla-using-sftp/) · [Browser uploads](https://www.ionos.com/help/hosting/managing-webspace-with-webspace-explorer/uploading-a-file-using-webspace-explorer/) · [Domain target](https://www.ionos.com/help/domains/connecting-a-domain-to-your-webspace/connecting-a-domain-to-a-webspace-directory/) · [SSL setup](https://www.ionos.com/help/ssl-certificates/tips-for-setup-and-use/secure-your-website-with-ssl-encryption/) · [HTTPS redirect](https://www.ionos.com/help/ssl-certificates/tips-for-setup-and-use/automatically-redirect-visitors-to-ssl-secured-site/)
