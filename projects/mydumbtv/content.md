## Where It Comes From

mydumbtv started from [dumbtv](https://github.com/humblemuzzu/dumbtv) by @humblemuzzu, which cleans up Fire TVs and stops when it finds anything else. Its docs explain that Android TV and Google TV sets can be cleaned up the same way by hand, and its device catalog had a note from an owner of my exact TV, a TCL G05.

I read through dumbtv first, then brought its ideas over:

- Apps are switched off, never deleted, and every change has a way back.
- Its Android TV package notes and never-disable list were the starting point for my lists.
- It warns that the Google TV home can't safely be switched off on a G05, so I left it alone.
- Its home screen, dumbtv home, runs here with a patch I wrote to add Google TV support.

What's new is a set of PowerShell scripts for TCL Google TVs, a package list I tested on the G05, the microphone shutdown, snapshots you can restore, notes on TCL's quirks, and the Google TV and smooth-scrolling changes to the home screen.

## What It Does

- **Ads and tracking.** Switches off about 20 packages, including Google's feedback and attribution services, TCL's promo rows and consent tracker, TCL Guard's reporting services and Google's ambient screensaver. They're switched off, not removed, and can be switched back on.
- **Microphone.** Switches off the Google Assistant and TCL's mic manager, and takes microphone permission away from the Google TV home and the Assistant on every user profile.
- **DNS.** Points Android's built-in Private DNS at an ad-blocking resolver over an encrypted connection, so there's no extra app to keep running.
- **YouTube.** Installs SmartTube from a pinned release after checking its SHA-256 checksum. The stock YouTube app stays, because casting from a phone needs it.
- **Home screen.** dumbtv home shows your apps, inputs, Live TV and a clock, has no internet permission, and glides smoothly between rows.
- **Undo.** `snapshot.ps1` saves the TV's state and `restore.ps1` puts it back to any snapshot.

## How It Works {#how-it-works}

1. **Snapshot first.** `snapshot.ps1` saves the TV's package lists, settings, app permissions and microphone grants, so `restore.ps1` can put the TV back to this point at any time.
2. **Check for anything suspicious.** It looks at which apps can install other apps, which ones have accessibility, device admin, VPN or notification access, and what's in the Download folder. Only Downloader could install apps, and the cleanup takes that ability away.
3. **Switch off the clutter.** `cleanup.ps1` goes through a commented package list. Each line says what the package does and what you'd lose without it, and every package it switches off can be switched back on.
4. **Restart and check.** After a restart, `com.tcl.usercenter`, one of TCL's account services, was back on. It switches itself on every time the TV starts, so the cleanup blocks it from running in the background, and that holds after a restart.
5. **Block ad servers.** Android's built-in Private DNS points at an ad-blocking resolver over an encrypted connection.
6. **Add SmartTube.** It's installed from a pinned release after its SHA-256 checksum is checked, and it plays YouTube without the ads.
7. **Turn off the microphone.** The Google Assistant and TCL's mic manager are switched off, and the Google TV home and the Assistant lose microphone permission on every user profile.
8. **Swap the home screen.** dumbtv home takes over with my Google TV patch.
9. **Snapshot again.** A second snapshot saves the finished state.

## The Google TV Home Screen {#home-screen}

dumbtv home is a small open-source launcher in plain Java. On a Fire TV it takes over the Home button with an accessibility service that waits for Amazon's home screen and covers it. My patch teaches it the same trick on Google TV:

- It watches for Google TV's home as well as Amazon's.
- It takes over once after the TV starts, because Google TV draws its home before accessibility services are running, so no event ever reports it.
- It retries that takeover for up to 90 seconds, because Android 11 blocks the start while the TV is still busy booting. The retries stop as soon as you open an app.
- The Live TV tile opens TCL's TV app as well as Amazon's.
- A new `Glide` class eases the page and each row to the focused tile over 260 ms. It keeps its own clock, so it stays smooth even with system animations turned down.

The service only receives window-change events, so it learns which screen opened and can't see anything on it. I chose not to give it access to key presses, even though that would catch one edge case, to keep what it can see that small.

## TCL Quirks

- **TclAppBoot blocks background services.** TCL won't start an app's service unless that app has the `APP_AUTO_START` app-op, so the installer grants it to the launcher.
- **The power button only puts the TV to sleep.** Apps stay in memory, so a real restart is Settings > System > Restart.
- **There's a second user profile.** Permissions are per user, so the microphone is revoked for both.

## Known Issues

- Pressing Home while Google TV's own home is already in front doesn't send an event, so it isn't caught. That only happens before the first takeover, and the takeover after a restart covers it.
- ADB over the network isn't encrypted on this TV, so debugging should be switched off again when you're done.
- Snapshots and the change log contain private details like the TV's serial number and Wi-Fi name, so they're kept out of git and shouldn't be published.
- It's only been tested on one TV, a TCL G05 on Android 11. Other TCL builds may behave differently.
