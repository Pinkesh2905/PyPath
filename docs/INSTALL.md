# Put PyPath on your phone

You do steps 1 and 2 only once.

## 1. Turn on USB debugging

1. Open **Settings > About phone**.
2. Tap **Build number** 7 times. The phone says "You are now a developer".
   - Xiaomi, Redmi, POCO: tap **OS version** (or **MIUI version**) instead.
   - Samsung: it is under **About phone > Software information**.
3. Go back to Settings and open **Developer options** (often under **System** or **Additional settings**).
4. Turn on **USB debugging**.
   - Xiaomi, Redmi, POCO: also turn on **Install via USB**.

## 2. Connect the phone

1. Plug the phone into the laptop. Use a cable that can move files, not a charge-only cable.
2. The phone asks "Allow USB debugging?". Tick **Always allow from this computer**. Tap **Allow**.

## 3. Install

In the project folder, run:

```powershell
.\pypath.ps1 install
```

It checks every lesson, builds the app, installs it and opens it. Use the same command for every update.
Your progress stays.

## Back up your key today

Copy the whole `keystore` folder to a safe private place, such as a USB drive or a private cloud folder.

- Android accepts an update only if it has the same key.
- If you lose the key, you must uninstall the app to update it. That deletes your progress.
- Never put this folder in Git. Never share it.

## Never do this

- Do not uninstall PyPath, and do not tap "Clear data". Both delete your progress.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| No phone found | Try another cable. Choose "File transfer" in the USB notification. |
| Tap 'Allow' on the phone | Unlock the phone. The question is on the screen. |
| `INSTALL_FAILED_USER_RESTRICTED` | Tap "Install" on the phone. On Xiaomi, turn on "Install via USB". |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | Wrong key. Put back your backup of the `keystore` folder. Do not uninstall. |

## Android tools

PyPath does not need Android Studio. The small tools are in the project, in `.tools` (not in Git). If they are lost:

1. Download the JDK 21 zip for Windows x64 from https://adoptium.net. Unzip it as `.tools\jdk21`.
2. Download "Command line tools only" for Windows from https://developer.android.com/studio#command-line-tools-only.
   Unzip it so that this file exists: `.tools\android-sdk\cmdline-tools\latest\bin\android.exe`
3. Run this in the project folder. It asks you to accept Google's licence.

```powershell
.\.tools\android-sdk\cmdline-tools\latest\bin\android.exe "--sdk=$PWD\.tools\android-sdk" sdk install "platform-tools" "platforms;android-37.0" "build-tools;36.0.0"
```

Then `.\pypath.ps1 doctor` should show OK for everything.
