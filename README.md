# SmartApply

A Chrome extension that fills job application forms from a profile stored on your computer. You check the form and submit it yourself.

## Install

From this source, run `npm install` and `npm run build`, then load the `dist` folder in step 3. With the ready-made zip:

1. Unzip `smartapply-extension.zip` into a folder you will keep. Chrome loads the extension from there, so do not delete it.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Choose **Load unpacked** and pick the unzipped `smartapply-extension` folder.
4. Your profile opens. Fill in the blanks, especially email, phone, salary and notice period, and add a resume PDF.
5. Pin SmartApply from the puzzle icon in the toolbar.

Set or change the keyboard shortcut at `chrome://extensions/shortcuts`.

To update, replace the files in the same folder and press the reload arrow on `chrome://extensions`. Your data stays. Removing the extension deletes it, so export a copy first (Settings, Export).

## Use

Open an application form, click the SmartApply icon and choose **Autofill**. The list below shows what was filled, what needs you, and drafts to review. The panel button keeps it open beside the page, which suits forms with several steps.

- **Needs you:** type an answer there and tick **Save for next time** to reuse it.
- **Roles:** different salary, notice period, locations, portfolio or resume for some jobs, chosen by job title.
- **Answers:** drafts for common questions, built from your profile and the job description. No AI service is involved.

## Rules it follows

- It never submits a form, and never ticks consent or declaration boxes.
- It never replaces a value already on the page unless you press Replace.
- It leaves questions about other people, demographics and countries you have not listed to you.
- It reads a page only after you open it there. A form embedded from another site needs a one-time permission for that site.
- It has no server and makes no network requests. Web pages cannot read the saved data. Exports are not encrypted.

## Known limits

- Not yet tried on live portals. It was tested on local copies of common form styles, listed below.
- Date pickers that do not accept typing, and Workday's split month/year boxes, are listed under Needs you.
- Google Forms: text, paragraph, choices, checkboxes, dropdown and date are filled. File uploads open Google Drive, so do those yourself, or save a resume link in Profile for forms that ask for a URL. Time questions and write-in "Other" answers are also yours.
- Yes/No questions built from plain buttons (Ashby does this) are not detected.
- Forms that add a job only after you press "Add another" fill the entries that are visible.
- "Upload" areas with no standard file input behind them need the file attached by hand.
- Dropdowns that load slowly may show "No option matches". Use Fill on that row to try again.
- Labels are matched in English only.
- Salary is not converted between currencies.
- Some portals parse the resume after upload and then overwrite fields, so check once more at the end.

## How it is built

React, TypeScript, Tailwind CSS, Vite, Manifest V3.

| Folder | Role |
| --- | --- |
| `src/core` | Data types, starting profile, storage, export and import |
| `src/content` | Runs in the page: finds questions, reads the job, fills fields. Never sees the profile |
| `src/matching` | Decides what each question asks, which value fits and in what format. No browser code |
| `src/answers` | Recognises common written questions and drafts from saved facts |
| `src/session` | Links the page to the interface |
| `src/popup`, `src/app`, `src/ui` | Popup and side panel, full page, shared components |

Flow: page script describes each question → matching compares label, placeholder, `autocomplete` and field name against `src/matching/dictionary.ts` → the plan marks it ready, suggested, draft, missing or yours → on your click, only the chosen values go to the page → the page is read again to confirm they stayed.

To teach it a new wording, add it to `dictionary.ts` and a line to `tests/unit/matching.test.ts`.

## Look

Colours, corner sizes and the scalloped edge are set in `src/ui/theme.css`: cream paper, black pill buttons, and blue, orange, green and yellow blocks that also stand for a field's state. The font is Manrope, bundled with the extension.

## Starting profile

A fresh build starts blank. To start with your own details, put them in `seed.local.json` before building, in the same shape as `tests/seed.json`. Git ignores that file, so personal details stay out of the repository.

## Develop

```
npm install
npm run typecheck
npm test
npm run build        # dist/ is the loadable extension
CHROMIUM=/path/to/chromium npm run test:e2e
```

Browser tests cover a table-style portal, a two-step React form with react-select, a Workday-style page, web components with closed shadow roots, and a page with the structure of Google Forms, and a form in a frame from another site. `tests/e2e/toolbar.sh` clicks the real toolbar icon in the production build.

`scripts/collect-questions.mjs` gathers public Greenhouse questions, and `scripts/measure-questions.ts` prints how each is handled.

## Roadmap

1. Try it on live portals and fix what they reveal.
2. Ashby buttons and Workday date boxes.
3. Optional AI provider for written answers, off by default.
4. Edge.

## Browser preview

`node preview/build.mjs` writes `dist-preview/`, the same interface and page script running on practice forms without installing. `preview/src/shim.js` stands in for the Chrome functions.
