# Vacancy Bell

An Android app that checks official government recruitment sites from your phone and alerts you to new posts and last dates. It has no server, account, ads or fees. It is a private app and does not represent any government body.

## Install

1. Open the [latest release](https://github.com/Varunggarwal/vacancy-bell/releases/latest) on your phone and download `vacancy-bell.apk`.
2. Open the file. When Android asks, allow your browser to install apps.
3. Open Vacancy Bell and tap **Turn on alerts**.

To update, install the newer APK over the old one. Saved jobs stay.

## Change it

- `src/sources.ts` has one entry per site. If a site changes its layout, the app's Alerts screen names it. Fix that entry's `parse` and add the new layout to `tests/sources.test.ts`.
- `npm run typecheck && npm test` checks the code. `npm run check-sites` reads the real sites and prints what the app would show.
- Every push to `main` builds the APK, uses it on an Android emulator (`scripts/phone-test.py`: alerts, background check with the app closed, opening a job), and publishes it as a release if that works. Add `[skip ci]` to a commit message to skip this.
