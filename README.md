<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/mark-reverse.svg" />
  <img src="src/mark.svg" width="112" height="112" alt="TapBeak toucan" />
</picture>

# TapBeak

**English** · [Español](docs/es/README.md)

**Tap. Speak. Tap.**<br>
Offline voice typing for Windows 11 x64.

Put the cursor in a text field, press **Ctrl + Shift + Space** and speak. Press again to write the new phrase at the cursor.

**[Download the latest stable installer and SHA-256](https://github.com/karatekah/TapBeak/releases/latest)** · [Release notes](docs/RELEASES.md) · [MIT](LICENSE)

[Quick start](#quick-start) · [First dictation](#first-dictation) · [Import](#import-audio-or-video) · [Meetings](#meetings) · [History](#local-history) · [Settings](#settings) · [Updates](#automatic-updates) · [GPU](#gpu-acceleration) · [Dictionary](#personal-dictionary) · [Writing modes](#text) · [Tests](#tests) · [Report a bug](https://github.com/karatekah/TapBeak/issues)

</div>

---

## Quick start

### Install on Windows 11 x64

Version 1.1.2 offers seven local speech models. Version 1.1.0 separates speakers in live and recorded meetings. Audio and video import is available from v1.0.7. The first-run guide requires v1.0.1, the dictionary v1.0.2, history v1.0.3, writing modes v1.0.4, GPU acceleration v1.0.5 and automatic updates v1.0.6.

1. Download the Windows installer and the matching `.exe.sha256` file from [GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest). For a local build, find both files in `dist/`.
2. In the download folder, compare the installer’s SHA-256 with the published value before opening it. The executable has no Windows Authenticode certificate. Starting with v1.0.6, TapBeak uses a separate signature for automatic updates.
3. Run the installer under your Windows account. Leave **Set up TapBeak** selected on the last screen or open TapBeak from Start.
4. Follow the [first dictation](#first-dictation) guide. Whisper Base is bundled. Dictation works offline without Node.js or Ollama.

```powershell
Get-FileHash .\TapBeak-*-win-x64.exe -Algorithm SHA256
Get-Content .\TapBeak-*-win-x64.exe.sha256
```

Quit from the tray before a manual upgrade. To uninstall, open **Windows Settings → Apps → Installed apps**. Preferences and extra model downloads may remain on the PC.

**Coming from SpeechToText?** Quit the earlier version before opening TapBeak. If TapBeak has no saved settings yet, it reuses your SpeechToText profile to keep your microphone, shortcut and preferences. If Tiny or Small was installed in a different folder, download it again under **Settings → Recognition** or choose Base.

### Run from source

Use **Windows 11 x64**, **Node.js 24** with npm, Git and a microphone. Run these commands in PowerShell.

```powershell
git clone https://github.com/karatekah/TapBeak.git
cd TapBeak
npm ci
npm run setup
npm start
```

The first setup needs internet access. It downloads Electron, the CPU build of [whisper.cpp](https://github.com/ggml-org/whisper.cpp/releases/tag/b5907), the [ggml Vulkan module](https://github.com/ggml-org/llama.cpp/releases/tag/b12359) and the [multilingual Base model](https://huggingface.co/ggerganov/whisper.cpp/tree/5359861c739e955e79d9a303bcbc70fb988958b1) (about 141 MiB). Setup installs [transcribe.cpp 0.6.0](https://github.com/handy-computer/transcribe.cpp/releases/tag/v0.6.0) with CPU and Vulkan support for Parakeet. It also downloads and verifies pyannote segmentation 3.0 and WeSpeaker VoxCeleb ResNet34 for meetings (about 31 MiB installed). After setup, run **`npm start`** offline from the project folder.

## First dictation

New profiles start with a two-step guide. Upgrading keeps your language, shortcut and microphone. You can change them in **Settings**.

1. Confirm the language suggested by Windows or choose another. If Whisper does not support your system language, TapBeak suggests **Auto-detect**. Check your microphone and shortcut, then select **Continue**. **Skip** opens the editor with the initial settings.
2. Select **Record** or use the shortcut. Watch the microphone level, say a sentence and select **Stop** or press the shortcut again. This test only writes in TapBeak, even if you switch windows. Select **Back** to adjust your input or **Skip test** to keep your choices without recording.

<p align="center">
  <img src="docs/assets/welcome.png" width="360" alt="Language, shortcut and microphone choices for a first dictation" />
  <img src="docs/assets/practice.png" width="360" alt="Practice recording with a microphone level meter" />
</p>

### Dictate in another app

1. Leave TapBeak open or minimized. Place the cursor in a compatible text field in another app.
2. Press **Ctrl + Shift + Space** or your chosen shortcut. Start speaking when the floating timer appears.
3. Press the shortcut again and keep the same field focused. The new phrase replaces the selection or goes at the cursor.
4. Review your dictations in TapBeak. Each one starts on a new line and keeps your previous edits.

<p align="center">
  <img src="docs/assets/recording.png" width="304" alt="Floating recording timer and Cancel button" />
</p>

To cancel, select **Cancel** on the indicator or press **Esc** in TapBeak. To dictate only in the editor, start with **Record** or use the shortcut while TapBeak has focus.

<p align="center">
  <img src="docs/assets/dictation.png" width="460" alt="TapBeak editor with Direct dictation selected and a Spanish phrase ready to copy" />
</p>

If you switch fields, the target closes or Windows blocks input, TapBeak keeps the text for you. Use **Copy latest dictation** before editing to recover just the new phrase. **Copy** always copies the entire editor. Check the destination before pasting because some apps ignore automated input.

The controls appear in Spanish on Spanish systems and in English elsewhere. To change the dictation language, click the model and language below the editor.

## Import audio or video

1. Select **Import** next to the writing mode and choose a local file. For video, TapBeak transcribes the first audio track.
2. Follow the progress and read the text as each segment appears. **Cancel** or **Esc** stops transcription and keeps your existing draft.
3. When transcription finishes, edit the text and timestamps. **Append to draft** adds the result at the end of the editor. **Discard** or **Esc** closes the review and clears the result. Copy the draft before quitting to keep it.

<p align="center">
  <img src="docs/assets/import.png" width="460" alt="Reviewing three timestamped segments with Discard and Append to draft buttons" />
</p>

Transcription runs on your PC using your model, language, dictionary and GPU preference. TapBeak pauses the dictation shortcut during import and review. It skips the assistant and history, leaves your clipboard alone and keeps the text out of other apps.

**Formats and timing.** Try WAV, MP3, M4A, FLAC, MP4, MOV, MKV or WebM. Support depends on the codecs available in Windows. Copy cloud or network files to a local folder first. Each `[hh:mm:ss]` marks the approximate start of a segment in the decoded audio. In edited videos, Windows may skip leading silence, so timestamps can run ahead of the video.

## Meetings

Choose **Meeting** for a transcript with speaker labels. **Import** still gives you plain timestamped text.

1. Leave **Max. speakers** on **Automatic** or set an upper limit from 1 to 6. Choose **1** for a solo recording.
2. Select **Import file** for local audio or video. For a live meeting, ask everyone for permission, select **Record** and wait for the recording timer before speaking. TapBeak uses the selected microphone. For a remote call, import a recording that includes both sides.
3. Select **Stop** to finish recording and let TapBeak process any remaining audio. **Cancel** or **Esc** discards the session.

<p align="center">
  <img src="docs/assets/meeting.png" width="460" alt="New meeting with a speaker limit, file import and microphone recording" />
</p>

**Review the speakers.** Enter a name at the top to rename that speaker throughout the meeting. If just one line belongs to someone else, use the selector beside its time. Choose **+ New speaker** to separate a voice that was grouped with another. Edit the words directly or clear a line to omit it.

<p align="center">
  <img src="docs/assets/review.png" width="460" alt="Meeting review showing editable turns assigned to Ana and Luis" />
</p>

**Append to draft** adds the reviewed lines after your existing text. **Discard** leaves your draft unchanged. Copy your draft before quitting. Audio, speaker references and names are processed in memory for this meeting. TapBeak skips the assistant, history and automatic typing.

Labels such as **Speaker 1** refer only to this session. Names come from you. Check the approximate times and speaker changes, especially with overlapping speech, similar voices or background noise. If transcription falls too far behind, TapBeak stops capture and finishes processing the audio it received.

## Local history

History is **off by default**, including after an upgrade. To start saving, open **History** (the clock icon beside Settings) and turn on **Save new dictations**. The editor shows **Local history on**. Only future dictations are saved.

<p align="center">
  <img src="docs/assets/history.png" width="460" alt="Local history with search, three saved dictations and an Append button for each" />
</p>

- **Find a phrase.** Search by any part of its text. **Append** adds it to the end of your TapBeak draft without typing into other apps or creating a second entry.
- **Stop saving.** Turn the switch off. You can still search or delete existing entries.
- **Delete.** Select the trash icon and confirm to remove one phrase. **Clear all** also removes entries outside the current search. Neither action changes the open draft. Clear history before uninstalling if you want it removed.

TapBeak keeps the 100 most recent dictations as encrypted text in `history.bin` in your local Windows profile. It saves the final wording after optional corrections and dictionary rules. It excludes audio, separate copies of the raw transcript, manual edits and assistant requests or replies. If a save fails, the editor warns you and keeps your text.

## Settings

Use **Tab** to move between controls. In the tab bar, use **←**, **→**, **Home** or **End**. Windows contrast themes use native checkboxes and an underlined active tab.

Open **Settings** between recordings. Turn off **Automatic insertion** to keep shortcut dictation in the editor. For these settings, **Save** applies your changes immediately. **Cancel** or **Esc** discards them. Preferences stay in your local Windows profile.

Use **Dictation shortcut** to choose a new combination or disable the shortcut. The reset arrow restores **Ctrl + Shift + Space**. If Windows rejects a new shortcut, your previous settings stay in effect.

**Microphone** follows the Windows default unless you select a specific input. If you unplug that microphone, reconnect it or choose another one before recording. Opening Settings lists inputs without recording.

Enable **Close to system tray** to keep your draft and shortcut available when you close the window. Click the tray icon to reopen it. Right-click the icon and choose **Quit** to exit. By default closing the window exits the app.

<p align="center">
  <img src="docs/assets/settings.png" width="460" alt="Dictation shortcut, microphone, automatic insertion and system tray settings" />
</p>

### Automatic updates

If you use v1.0.5 or earlier, install the latest stable version manually. On v1.0.6 or later, open **Settings → Updates** and enable **Automatic updates**. The switch takes effect immediately, even if you later select **Cancel** in Settings. Extracted copies and source checkouts offer manual downloads only.

<p align="center">
  <img src="docs/assets/updates.png" width="460" alt="Installed version, automatic update switch and manual download" />
</p>

- **Check.** Updates are off by default. When enabled, TapBeak checks GitHub for the latest stable release immediately, at startup and every 24 hours. Choose **Check now** to retry. Update requests never include audio, text, history or preferences.
- **Download.** For a newer version, TapBeak verifies the Ed25519 signature on the SHA-256 file naming the Windows x64 installer. It checks the installer against that digest after downloading it and again before launch. An invalid signature or incomplete download blocks installation. You can keep dictating offline and retry later.
- **Install.** Copy any draft edits you need. Once the package is ready, finish dictating and quit TapBeak. If you use the tray, right-click its icon and choose **Quit**. Installation starts after the app fully exits. Reopen TapBeak from Start.
- **Turn off.** Disable the switch to cancel a download or discard a pending update. **Manual download** opens GitHub Releases in your browser.

### Recognition

Open **Settings → Recognition** or click the model and language below the editor. Whisper supports all 99 listed languages. Parakeet supports 25, including Spanish. Select **Auto-detect** to identify the language of each recording. For short phrases, choose a specific language. The app transcribes speech in its original language.

<p align="center">
  <img src="docs/assets/recognition.png" width="460" alt="Searchable catalog with Whisper Base in use and six optional downloads" />
</p>

Since v1.1.1 you can search by name and filter by language, installed models or meeting support. Select an installed model and press **Save**. The next recording uses your new settings.

| Model | Download size | Best for |
| --- | ---: | --- |
| Tiny | 74 MiB | Faster transcription on modest hardware |
| Base (default) | 141 MiB | A balance of speed and accuracy |
| Small | 465 MiB | Higher accuracy when you can spare more CPU time and memory |
| Whisper Large-v3 Turbo (Q5_0) | 547 MiB | Detailed dictation with a smaller download than Large-v3 |
| Whisper Large-v3 (Q5_0) | 1.01 GiB | Longer recordings when accuracy matters more than latency |
| Parakeet Ultra (Q8_0) | 706 MiB | Full sentences in 25 languages |
| Parakeet TDT 0.6B v3 (Q8_0) | 705 MiB | Local dictation and meetings on CPU or GPU |

The **Compatible** filter shows models for your chosen language. All seven support dictation, file imports and meetings. Both Parakeet models misheard the isolated Spanish word “hola” in our test. For short utterances, try Whisper with a specific language selected.

**Download** requires an internet connection. The app checks the size and SHA-256 checksum before making the model available in `.local/`. You can keep dictating with the current model during a download. **Stop** discards the partial file.

To reclaim disk space, select **Remove** and confirm. To remove the active model, save a different one first. Closing Settings with **Cancel** discards preference changes. Downloads and removals take effect immediately.

#### GPU acceleration

TapBeak starts on **CPU** on both new and upgraded profiles. To try your graphics card, open **Settings → Recognition**, turn on **GPU acceleration** and select **Save**. This setting applies to Whisper and Parakeet for dictation, imports, meetings and spoken assistant instructions. Speaker separation runs on the CPU. Ollama chooses its own processor.

1. Record a phrase, then open **Recognition** again by clicking the model below the editor. The line beneath the switch shows the processor and elapsed time for your last dictation in this session. It includes engine startup and any retry. It excludes recording, text rewriting and insertion.
2. Compare **CPU** and **GPU** on your PC. Your graphics driver needs to support Vulkan. The first GPU run may take longer while the driver prepares shaders. A GPU can use more memory or take longer, especially on short phrases.
3. **CPU fallback** means the CPU finished the dictation. If the GPU process fails or times out, TapBeak retries once with the same audio in memory, model and language. A missing device or driver failure keeps the app on CPU for the rest of the session. Quit from the tray and reopen to try again, or turn the switch off to keep using CPU.

Run `npm run benchmark:gpu` from a prepared source checkout to compare the same short and long speech samples on both processors. This uses an installed Spanish or English Windows voice, leaves the microphone off and keeps the audio in memory. After a warm-up it alternates the order across three rounds, reports elapsed time and peak process working set, and flags differences in the transcripts. It stops if Vulkan is unavailable so a CPU fallback cannot be counted as a GPU result. Use `npm run benchmark:gpu -- -Model small` to test another installed model.

**Local Whisper Base benchmark.** These are medians of three rounds on Windows 11 x64 with a Ryzen 7 4700U, its integrated Radeon GPU and the Microsoft Sabina synthetic voice. RAM is the Whisper process peak working set. It excludes separate video memory. System load varied during the test. The range shows the shortest and longest measured times.

| Audio | Processor | Median | Range | Process RAM |
| ---: | --- | ---: | ---: | ---: |
| 5.3 s | CPU | 6.20 s | 3.19–14.82 s | 299.6 MiB |
| 5.3 s | GPU | 4.26 s | 3.40–8.06 s | 462.2 MiB |
| 46.9 s | CPU | 66.29 s | 26.51–120.54 s | 358.9 MiB |
| 46.9 s | GPU | 20.42 s | 18.33–20.42 s | 486.8 MiB |

### Personal dictionary

In **Settings → Dictionary**, enter what TapBeak usually writes and how it should look. A rule for “tap beak” can produce “TapBeak” while leaving “tap” on its own unchanged.

<p align="center">
  <img src="docs/assets/dictionary.png" width="460" alt="Personal dictionary rules for TapBeak, open-source and GitHub" />
</p>

Edit fields directly, select **Add rule** to create another pair or use the trash button to remove one. **Save** applies the changes to future dictations. **Cancel** discards them. You can keep up to 200 rules in your local profile with 100 characters per field.

The dictionary works offline without Ollama. It matches whole words and phrases regardless of case. When two rules start at the same position, the longer phrase wins. TapBeak applies substitutions in one pass after optional AI editing and before typing into another app. Use **View original** to recover the original transcript inside TapBeak. Rules leave earlier drafts and assistant instructions alone.

### Text

**Direct dictation** is the default. It uses the selected speech model and your personal dictionary without calling Ollama. The selector above **Record** changes the mode for future dictations and keeps the current draft intact.

1. Start [Ollama for Windows](https://ollama.com/download/windows) with a local chat model. To download a small model while online, run `ollama pull qwen2.5:0.5b` in PowerShell.
2. Choose **Short message**, **Email** or **Formal** above **Record**. If you have no model configured, TapBeak opens **Settings → Text**. Choose a local model, leave **Improve text** on and select **Save**. **Find models** refreshes the list.
3. Try **Record** before dictating into another app. Small models can miss instructions, omit a deadline or change who is doing something. Check the meaning, names and numbers. If a result spans several lines, TapBeak keeps it in the editor for copying so a line break cannot send a message in another app.

<p align="center">
  <img src="docs/assets/text.png" width="360" alt="Text settings with a local Ollama model and Email selected" />
  <img src="docs/assets/mode.png" width="360" alt="Editing the name and instructions for Email" />
</p>

#### Writing modes

Choose **Manage modes…** above **Record** or open **Settings → Text**. Use **New** to name a style and describe the result you want. For example, a mode called “Team update” could say “Write one sentence about progress and another about the next step. Keep project names unchanged.”

- Select **Edit** to change a mode or **Delete** and confirm to remove it. Select **Done** after editing, then **Save** in Settings. **Cancel** in Settings discards pending changes.
- Your local Windows profile holds up to 20 named modes, including the three editable presets. Each name can contain up to 40 characters and each instruction up to 500.
- **Correction** fixes grammar and punctuation and removes filler words. It keeps your custom instructions from previous versions. Select **Edit** to change or clear them.
- Switch to **Direct dictation** at any time between recordings. Your modes and model stay available.

If Ollama is unavailable, takes longer than 15 seconds or returns an invalid result, TapBeak applies your dictionary to the original transcription. When a mode or a dictionary rule changes the latest phrase, select **View original**. **Restore** replaces only that phrase in TapBeak. Text already sent to another app stays as it was. After manual edits, use **Copy original**. The original stays in memory until the next successful dictation or until you quit, even with history off.

<p align="center">
  <img src="docs/assets/original.png" width="460" alt="Original dictation with Copy original and Restore actions" />
</p>

TapBeak contacts Ollama at `127.0.0.1:11434`, requests local execution with `:local` and checks the model before sending the new phrase and the selected instructions. When the dictation language is set to English or Spanish, TapBeak includes fixed examples in that language. Audio, previous drafts, history and other saved modes stay out of the request.

### AI assistant

Open **Assistant** and press **Speak** to capture an instruction. Enable **Ctrl + Shift + Enter** in **Settings → Text** to start and stop it independently of dictation.

Choose a local Ollama model in **Settings → Text**. **Improve text** can stay off. Select a passage in TapBeak, use the entire draft or choose **New text**. Say “Summarize in three lines”, “Translate into Spanish” or “Draft a meeting invitation for Friday”. Check the instruction and click **Generate**. Only the instruction and chosen material go to the local model.

<p align="center">
  <img src="docs/assets/assistant.png" width="420" alt="Translation instruction for the entire draft" />
  <img src="docs/assets/result.png" width="420" alt="Editable translation with Discard and Apply buttons" />
</p>

Edit the result before choosing **Apply** to replace the selected passage or the entire draft. **New text** provides no source material and **Append** adds the result at the end. **Discard** or **Esc** leaves your draft untouched, even during generation. The assistant never types into other apps.

Instructions can contain up to 2,000 characters and the source up to 12,000. If the model fails or takes more than a minute, review the instruction and retry. Model quality and context capacity vary. Check names, dates and numbers before applying.

## Local processing

Electron captures audio in memory. [The transcriber](src/transcriber.js) sends 16 kHz mono audio directly to the local engine. No account, API key or dedicated GPU is required.

TapBeak never saves audio. Only [local history](#local-history) can retain dictations between sessions. **Copy any draft edits you need before quitting.**

TapBeak checks which window and control have keyboard focus. It writes directly into standard Windows text boxes. For other editors it briefly puts the new phrase on the clipboard, presses **Ctrl + V** once and restores the previous contents unless you copied something else. It never presses Enter.

Some embedded editors expose only the pane that receives keyboard input. TapBeak can paste into that pane but cannot distinguish individual chats or fields inside it. Keep the same chat focused until the phrase appears. Avoid dictating into sensitive fields. TapBeak blocks fields that Windows identifies as password or read-only controls.

TapBeak asks Windows to exclude the temporary phrase from clipboard history and cloud sync. Other clipboard tools may still see it. If TapBeak cannot safely save the clipboard, it tries Unicode keyboard input only for recognized editable fields.

- **Missing or damaged model?** Download it again in **Settings → Recognition**. If the engine is missing, reinstall the app or, for a source checkout, run `npm run setup` again.
- **Microphone unavailable?** Check the selected input and enable microphone access for desktop apps in Windows privacy settings.
- **Shortcut unavailable?** Use **Record** and **Stop**. Choose a different shortcut or release it in the other app and press **Save** in Settings to try again.

## Build the Windows installer

After setup, run `npm run dist` on Windows x64. The first build downloads a checksum-verified NSIS compiler. The installer and SHA-256 file go to `dist/`. Run `npm run test:installer` to check an isolated extraction without creating Start menu or uninstall entries. The smoke test launches the packaged app with a temporary profile, simulated microphone and a loopback debugging port. It measures startup, checks preferences, cancels three recordings and verifies the repair instructions when the engine is missing. To test transcription, fallback without the Vulkan module, saved modes and history across four launches, set the SPEECH_TEST_WAV environment variable to the path of a disposable speech sample of roughly five seconds before running the test.

`SPEECH_TEST_WAV` also tests audio import. To check timing across blocks, also set `SPEECH_TEST_VIDEO` to the local path of a video about 40 seconds long with speech near the end. The test simulates file selection in the isolated copy and uses the real engine to transcribe the file.

With Microsoft David and Zira desktop voices installed, `npm test` checks ten reference utterances. To test meetings in the packaged app, run these PowerShell commands after building. The script creates a WAV and a JSON file with the expected times and speakers.

```powershell
powershell.exe -NoProfile -File scripts/meeting-sample.ps1 -OutputPath .local/test-meeting.wav
$env:SPEECH_TEST_MEETING = (Resolve-Path .local/test-meeting.wav).ProviderPath
npm run test:installer
```

The installer check also uses a disposable signing key and a small test installer that changes only the version in the temporary extraction. It rejects an invalid signature, interrupts a download, tries to quit during recording and checks preferences after an offline restart.

### Signing a release

On the original Windows signing account, run `npm run release:sign` after testing. Then run `npm run release:prepare`. The second command verifies the signature, installer digest and documentation links, then writes bilingual release notes to `dist/`. Neither command publishes anything.

For a stable release, attach all three files with their original names to the matching `vX.Y.Z` tag on GitHub Releases. Include the installer, `.exe.sha256` and binary `.exe.sha256.sig`. The signature covers the exact checksum line, including the filename and final LF. Keep the signing profile backed up. The private key uses Windows DPAPI for the current user and stays outside the repository. The app trusts the public key in `src/update-key.js`. Changing that key requires a manual upgrade for existing installations.

## Tests

On Windows, `npm start` builds the local input helper with the .NET Framework compiler included in Windows 11. Run `npm run test:windows` on an unlocked desktop. Leave the test window focused while it checks selection replacement, Unicode input, focus changes and clipboard preservation.

Run `npm test` after setup. It covers model verification, interrupted downloads, languages, preferences, shortcuts, microphones, recording, silence, segmented imports, timestamps, cancellation, destination changes and manual recovery. With the corresponding Windows voices installed, it also tests Spanish dictation and automatic detection of English with synthetic speech and the real offline engine.

Run `npm run test:desktop` to check the guide in two languages, GPU preference, microphone, settings, tray behavior, cancellation, dictionary, history and assistant. It also creates and edits two modes, applies them to the same dictation, restores the original, simulates an Ollama failure and switches back to direct dictation. It uses a separate profile, simulated microphones and a test provider.

For a manual check, dictate twice into Notepad. Only the second phrase should be added on the second run. Start another dictation and switch windows during transcription. Neither window should receive the phrase. Recover it from TapBeak instead.

## License

TapBeak is [MIT licensed](LICENSE). The installer includes a copy in `TapBeak-LICENSE.txt`. Electron, Chromium, whisper.cpp and the Whisper model retain their own license notices. See `speakers-LICENSE.txt` and `onnxruntime-NOTICES.txt` in the installation folder for meeting components including sherpa-onnx, ONNX Runtime and both speaker models.

Optional [Parakeet Ultra by Moondream](https://huggingface.co/moondream/parakeet-ultra) and [Parakeet TDT 0.6B v3 by NVIDIA](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) weights are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). TapBeak downloads the Q8_0 GGUF conversions of [Ultra](https://huggingface.co/handy-computer/parakeet-ultra-gguf) and [v3](https://huggingface.co/handy-computer/parakeet-tdt-0.6b-v3). See `resources/app/.local/transcribe/licenses/` for runtime notices.
