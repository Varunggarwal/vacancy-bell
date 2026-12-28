# Vacancy Bell

An Android app that checks official government recruitment sites from your phone, alerts you to new posts and last dates, and shows which posts you can apply for. It has no server, account, ads or fees, and your details never leave your phone. It is a private app and does not represent any government body.

## Install

1. Open the [latest release](https://github.com/Varunggarwal/vacancy-bell/releases/latest) on your phone and download `vacancy-bell.apk`.
2. Open the file. When Android asks, allow your browser to install apps.
3. Open Vacancy Bell and tap **Turn on alerts**.

To update, install the newer APK over the old one. Saved jobs stay.

## Posts that suit you

Fill in your details once (age, category, education with marks, work, skills, height and so on). The **For you** tab then lists the open jobs and coming exams you can apply for, the ones that may suit you, and the ones that do not, with the reason for each condition. It is a guide: the official notice always decides.

The conditions come from two places:

- `data/eligibility.json`, which was written by reading the notices. Each rule says in `read` whether that was the official notice (`notice`), a copy of it on another site (`copy`) or a published report of it (`report`), and the app shows this.
- For other new notices, the app opens the PDF on your phone and reads the age limit, qualification and last date itself. It marks these as read by the app, because they can be wrong.

### Update the rules

Phones fetch `data/eligibility.json` from `main` about every six hours, so a change to it reaches the app without a new APK.

- Raise `updated` in the same change, or phones keep the copy they have. For a second change on one day, add a letter, as in `2026-12-28b`.
- An exam's rule describes its last round. `next` holds the next one: `shift` is the number of years to move the dates by, and `sure` means that the dates are announced. Without `next`, the app moves the last round by a year and says that the dates are expected.
- The types in `src/fit.ts` list every condition a rule can hold.
- Run `npm test` before you push.

## Change it

- `src/sources.ts` has one entry per site. If a site changes its layout, the app's Alerts screen names it. Fix that entry's `parse` and add the new layout to `tests/sources.test.ts`.
- `npm run typecheck && npm test` checks the code. `npm run check-sites` reads the real sites and prints what the app would show.
- A push to `main` that changes more than the rules or Markdown files builds the APK, uses it on an Android emulator (`scripts/phone-test.py`: alerts, a made-up person's details, reading PDF notices, background check with the app closed, updating from the last release), and publishes it as a release if that works. Add `[skip ci]` to a commit message to skip this.
- PDF notices are read with [PdfBox-Android](https://github.com/TomRoush/PdfBox-Android) (Apache License 2.0), in `modules/pdf-text`.
