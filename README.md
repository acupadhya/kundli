# LokaYantra

A personal Vedic astrology app for phone and Windows. It works offline and backs up the horoscopes you save to a Google Sheet that you own.

**Open it at https://acupadhya.github.io/kundli/**

## Install

- **Android:** open the address in Chrome, then menu › **Add to Home screen** › **Install**.
- **iPhone:** open it in Safari, then Share › **Add to Home Screen**.
- **Windows:** open it in Edge or Chrome and press the install icon in the address bar.

The app holds no birth details of its own. What you save stays on your device and in your own sheet.

## Link a Google Sheet

The same steps, with a button that copies the script, are in the app under **Settings › Google Sheet backup**.

1. Create a blank sheet at sheets.new.
2. In the sheet, open **Extensions › Apps Script**.
3. In the app, press **Copy script**. Replace the code in Apps Script with it and save.
4. Choose **Deploy › New deployment**, type **Web app**, execute as **Me**, access **Anyone**.
5. Allow it when Google asks. Google warns that the app is not verified because it is your own script.
6. Paste the **Web app URL** into the app and press **Link sheet**.
7. For a second device, press **Copy link code** and paste the code into Settings there.

"Anyone" lets the app reach the script without a Google sign-in. The script answers only to requests that carry its private key, so keep the script and the link code to yourself.

Dasha periods saved with a long press go to a tab named Periods. So do the consultations you give for other kundlis, with the heading on the first line of the note. Phone numbers go to the Descriptions tab. Those of your own kundli, the one under **Self**, are also copied to a tab named My plans. Once such a period is over, the app asks what happened and puts it beside what you predicted, which can then no longer be changed. Palm readings go to a tab named Palms, with the hand kept as a small line drawing and any places marked on it. The photo it is made from is never saved or sent. Vastu checks go to a tab named Vastu. Your own descriptions of panes and charts, written in **Settings › Descriptions**, go to a tab named Descriptions.

If the app says that the script in the sheet is older, copy the script again, replace the code in Apps Script, then choose **Deploy › Manage deployments**, edit, **New version**. The address and key stay the same.

The sheet is a two-way backup. A corrected row is read back into the app, and the newest change wins. Deleted horoscopes stay in the sheet, marked Deleted.

## Calculation rules

Settings offers two sets, named after their chara karaka schemes. Ashta Karaka was checked against Jagannatha Hora, Sapta Karaka against AstroSage; the app is not connected with either.

| | Ashta Karaka | Sapta Karaka (default) |
|---|---|---|
| Ayanamsa | True Lahiri (Chitrapaksha) | Lahiri |
| Chara karakas | 8 | 7 |
| Sunrise | Centre of the Sun on the horizon | Edge of the Sun visible |
| Ashtakavarga | After Parashara | The common tables |

Known difference: the D-2 and D-24 charts use the classic Parashara method, while Jagannatha Hora can be set to others.

## Development

    npm install
    npm run cities    # rebuilds public/cities.tsv
    npm test
    npm run build     # writes dist/
    npm run preview   # serves dist/

`node test/serve.js 4180` serves `dist/` together with a stand-in for the Google Sheet at `/exec`, which runs the real `apps-script/Code.gs`.

The website is the `gh-pages` branch, which holds the contents of `dist/`. `dist/` is a static site. Installing it on a phone needs an https address.

## Licence

AGPL-3.0, as required by Swiss Ephemeris. If you host the app, offer its source as well. Places come from GeoNames (CC BY 4.0).

## Android app

`android/` wraps the published site as an Android app. It keeps its own data, apart from the browser's, and works offline after the first start. Publishing the site updates it too, so a new APK is needed only when `android/` changes. Build it with `bash android/build.sh` (needs `ANDROID_HOME` and a JDK). The signing key is made in `private/` the first time: keep it, because Android accepts updates only when they are signed with the same key.

## Windows app

`windows/` is a small window around the published app, like the Android one, so publishing the site updates it too. `WEBVIEW2=<folder with Microsoft's WebView2 files> bash windows/build.sh` makes `private/LokaYantra.exe`, one file that needs no installing. It keeps its data in `%LOCALAPPDATA%\My Kundli`.

## Logo

`python brand/logo.py brand` draws it. The app icons are `brand/icon.svg` at 512 and 192 pixels, and `brand/icon-<theme>.svg` for the other themes. The Android and Windows apps and the browser tab show the icon of the theme in use; an app installed from the browser keeps the first.
