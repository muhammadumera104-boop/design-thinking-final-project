# Browser compatibility

**Tested** means it was run for this project. **Expected** means it follows from the browser makers' published support and was not run here. No real phone was available.

## Tested

| Browser | How | Result |
|---|---|---|
| Microsoft Edge (Chromium), Windows 11, automated | 320, 360 and 390 px phone sizes, a phone held sideways, 768 px tablet, 1280 px computer; normal and large text; keyboard only; offline; PDF printing; simulated microphone | All screens and flows in `BUTTON_TEST_REPORT.md` |
| Chromium inside the Claude desktop app | 360×740, by hand | Main flows. Microphone, camera and notifications are blocked there |

Version 2.0 was tested again on 25 December 2026 in Edge and Chromium at 360, 375, 390, 768, 1366 and 1440 px, see `docs/FUNCTIONAL_TEST_REPORT.md`. Firefox and Safari were not run.

## By feature

| Feature | Chrome / Edge on Android | Samsung Internet | Safari on iPhone (16.4+) | Firefox on Android | If it is missing |
|---|---|---|---|---|---|
| Cards, history, stock, prints | Expected | Expected | Expected | Expected | — |
| Offline after the first visit | Expected (tested in Edge on Windows) | Expected | Expected | Expected | Open once while online |
| Install as an app | Expected; Edge reports no install errors | Expected | Share → Add to Home Screen | Partly | Use it in the browser tab |
| Voice recording | webm or mp4 | webm or mp4 | mp4 | webm or ogg | The app says so and shows the text |
| Urdu device voice | Depends on the phone | Depends on the phone | Usually none | Depends on the phone | Family recording |
| Barcode camera | Usually available on Android | Varies | Not available | Not available | Type the numbers; the camera button is hidden |
| Share a picture | Expected | Expected | Expected | Varies | The picture is saved to the phone |
| Notifications while open | Expected | Expected | Only in the installed app | Expected | Calendar file |
| Permanent storage request | The browser decides | The browser decides | The browser decides | Asks the person | Backup |
| Print | Expected | Expected | AirPrint | Limited | Share the picture and print it elsewhere |

Recordings made on an Android phone as webm may not play after a restore on an older iPhone. The app records mp4 wherever the browser can.

## Minimum versions

Chrome, Edge and Samsung Internet based on Chromium 111 or newer, Safari 16.4 or newer, Firefox 121 or newer. The design uses container queries, `dvh` units, `:has()` and JavaScript modules. In older browsers the layout can be wrong.

HTTPS or `localhost` is required for offline mode, installation, microphone and camera. Private windows delete everything when closed.
