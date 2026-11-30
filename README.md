# zebra-scanner

Static test page for a **Zebra TC53e** that

1. receives scans from the built-in hardware scanner (laser/imager, triggered by the
   yellow scan buttons – not the camera) and shows the result in a form, and
2. reads an NFC tag (serial number/ID + NDEF data) and, **5 seconds** later, writes a
   text record `success <ISO timestamp>` back to the tag.

Files: `index.html`, `app.js`, `style.css` – no build step.

## Hosting

Web NFC only works in **Chrome on Android** over **HTTPS** (or `http://localhost`).
Serve the folder from any HTTPS web server (e.g. GitHub Pages) and open it in Chrome
on the TC53e.

For a quick local test on a desktop: `python3 -m http.server 8000` and open
<http://localhost:8000>.

## DataWedge setup (hardware scanner)

The hardware scanner is delivered to the browser by Zebra **DataWedge** as keystrokes:

1. Open **DataWedge** on the device and create a profile (e.g. `Chrome`).
2. *Associated apps*: add `com.android.chrome` / `*`.
3. *Barcode input*: **Enabled**.
4. *Keystroke output*: **Enabled**, and under *Basic data formatting* enable
   **Send ENTER key**.
5. *Intent output*: disabled.

Every scan is then typed into the page followed by ENTER and appears in the
"Barcode scanner" form (last barcode, timestamp, count, history). Scans are also
captured when the input field does not have focus.

## NFC usage

1. Tap **Start NFC** (Chrome asks for the NFC permission the first time).
2. Hold a tag against the back of the device. Its ID and records are shown.
3. Keep the tag in place – after 5 s `success <timestamp>` is written (this replaces
   the existing NDEF message on the tag). The write status is shown in the form.

Note: NFC must be enabled in the Android settings.
