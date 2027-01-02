# TapBeak 1.1.2 for Windows

[Español](es/RELEASES.md)

## Seven local speech models

Open **Settings → Recognition**. Choose your language, search for a model and select **Download**. Once it is verified, select the model and press **Save**. The setting applies to dictation, audio and video files, meeting transcripts and spoken instructions.

- New in 1.1.2, Parakeet Ultra and Parakeet TDT 0.6B v3 support 25 languages including Spanish. Both run locally on CPU or Vulkan.
- The two Whisper Large-v3 choices from 1.1.1 are available alongside Tiny, Base and Small. Base remains included. Updates preserve the model you selected.
- In our Spanish test all four additions transcribed a complete sentence. For isolated words, try Whisper with the language selected. Both Parakeet models misheard “hola” on its own.

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Model guide](../README.md#recognition) · [Installation](../README.md#quick-start)

Quit TapBeak before installing manually. Verify the installer against its SHA-256 checksum. The checksum has an Ed25519 signature. The Windows executable has no Authenticode certificate.

<!-- release-history -->

## TapBeak 1.1.1 for Windows

[Español](es/RELEASES.md)

### Search speech models

Open **Settings → Recognition** to search, filter and manage local models. Whisper Large-v3 Turbo and Large-v3 are available as optional Q5_0 downloads. Base remains included and your previous selection stays in use.

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Model guide](../README.md#recognition)

## TapBeak 1.1.0 for Windows

[Español](es/RELEASES.md)

### Meetings and speaker labels

Select **Meeting** to import an audio or video file or start recording with your microphone. Ask everyone for permission before recording. Use automatic speaker detection or set a limit of one to six speakers.

Review the timed turns, give each speaker a name and correct individual lines. **Append to draft** keeps your existing text. **Discard** clears the meeting. Copy the draft before quitting.

Whisper and both speaker models are included. Processing runs locally, without a cloud account. Voice references last for one meeting. TapBeak leaves the meeting out of dictation history and keeps it out of other apps. Check the labels and times when speakers overlap or sound similar.

### Dictation in other apps

With **Automatic insertion** on, press **Ctrl + Shift + Space** to start and again to stop. Keep the same field focused. TapBeak now pastes into chat editors even when another process hosts the field. It restores the clipboard after **Ctrl + V** unless you copied something else. The phrase stays in your TapBeak draft too. You decide when to send it.

### Installation

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Installation guide](../README.md#quick-start) · [Meeting guide](../README.md#meetings)

If you enabled automatic updates in v1.0.6 or later, finish your work and quit when the update is ready. For a manual installation, quit TapBeak and verify the SHA-256 before opening the Windows 11 x64 installer. The checksum has a separate Ed25519 signature. The executable has no Authenticode certificate.

### Validation

We used two synthetic voices and ten known utterances, including consecutive turns from one speaker and a change of speaking order across recognition windows. We checked the speaker labels against the reference, edited names and individual turns, and tested cancellation and microphone reuse.

## TapBeak 1.0.7 for Windows

[Español](es/RELEASES.md)

### Transcribe audio and video files offline

Select **Import** and choose a local recording. TapBeak shows progress and adds timestamped text as each segment finishes. Edit the result and choose **Append to draft**, or discard it to keep your original draft. You can cancel at any time during transcription.

TapBeak uses your model, language, dictionary and GPU preference. Imported text stays out of the dictation history, clipboard and other apps. Video uses the first audio track. Format support depends on Windows codecs. Timestamps are approximate.

### Installation

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Installation guide](../README.md#quick-start) · [Import guide](../README.md#import-audio-or-video)

If you enabled automatic updates in v1.0.6, finish your work and quit TapBeak when the update is ready. For manual installation, quit TapBeak and verify the SHA-256 before running the Windows 11 x64 installer. The SHA-256 file has a separate Ed25519 signature. The executable has no Authenticode certificate.

### Validation

In an isolated copy of the packaged app, we transcribed a WAV and an MP4, checked timestamps across blocks, cancelled an import and used the microphone again. We also tested GPU recognition, CPU fallback and an offline restart after a simulated update.

## TapBeak 1.0.6 for Windows

[Español](es/RELEASES.md)

### Optional automatic updates

Install this version manually. To receive future updates, open **Settings → Updates** and enable **Automatic updates**. This option is off by default. TapBeak checks GitHub for stable releases when you enable it, at startup and every 24 hours.

TapBeak checks the signature on the SHA-256 file and verifies the downloaded installer. Finish dictating and copy any draft edits before quitting. If you use the tray, choose **Quit** to let the update install. Turn the switch off to cancel a download or discard a pending package.

### Manual installation

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Installation guide](../README.md#quick-start) · [Updates](../README.md#automatic-updates)

Quit TapBeak and verify the SHA-256 before running the Windows 11 x64 installer. The Ed25519 signature is separate from the executable, which has no Authenticode certificate. Whisper Base is bundled and dictation works offline.

### Validation

We rehearsed an update in an isolated installation with a test signing key. TapBeak rejected an invalid signature, removed an interrupted download and waited for recording to finish. After the upgrade, it kept the existing settings and transcribed with the update service offline.

## TapBeak 1.0.5 for Windows

[Español](es/RELEASES.md)

### Optional GPU acceleration

Open **Settings → Recognition** to turn on **GPU acceleration**. Dictate a phrase and reopen that tab to see the processor and time for your last dictation. CPU remains the default. The installer includes the Vulkan module for compatible graphics drivers.

If GPU processing fails or times out, TapBeak retries the same audio in memory on CPU. You can keep dictating without changing the model, repeating the phrase or enabling history.

### Install or upgrade

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Installation guide](../README.md#quick-start) · [GPU setup and benchmark](../README.md#gpu-acceleration)

Quit TapBeak from the tray before upgrading. Verify the SHA-256 before running the unsigned Windows 11 x64 installer. It includes Whisper Base and works offline without a dedicated graphics card.

### Validation

We tested Whisper Base on a Ryzen 7 4700U and its integrated Radeon GPU. Across three measured rounds, the median time for a 5.3-second phrase was 6.20 s on CPU and 4.26 s on GPU. For 46.9 seconds of speech it was 66.29 s on CPU and 20.42 s on GPU. Results depend on hardware and system load. The GPU used more RAM on this PC.

The packaged app transcribed with Vulkan and recovered on CPU with its GPU module removed. We also verified the same audio was retried after a simulated crash and that a recovered phrase was delivered only once.

## TapBeak 1.0.4 for Windows

[Español](es/RELEASES.md)

### AI writing modes

Choose **Short message**, **Email** or **Formal** above **Record**. TapBeak uses your local Ollama model to rewrite the next dictation. Choose **Manage modes…** to edit these styles or create your own. **Correction** keeps the instructions you saved in previous versions.

**Direct dictation** works without Ollama and keeps your personal dictionary active. If the model fails, TapBeak keeps the transcription and applies your dictionary. **View original** lets you recover the last changed phrase even with history off. Results with line breaks stay in the editor for copying.

### Install or upgrade

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Installation guide](../README.md#quick-start) · [Writing modes](../README.md#text)

Quit TapBeak from the tray before upgrading. Check the SHA-256 before opening the unsigned Windows 11 x64 installer. It includes Whisper Base. AI writing modes require a separate local Ollama model.

### Validation

All 68 automated tests and 14 Windows input checks passed. We tested the controls in English and Spanish, compared styles with Qwen2.5 0.5B in Ollama and verified recovery after a simulated outage. An isolated upgrade from v1.0.3 preserved previous instructions and the new mode survived a restart.

## TapBeak 1.0.3 for Windows

[Español](es/RELEASES.md)

### Optional local history

History is off by default. Open **History** next to Settings and turn on **Save new dictations** to keep the final text of your last 100 dictations encrypted in your local Windows profile. Audio, manual edits and assistant conversations stay out of history.

Search for a phrase and select **Append** to add it to the end of your draft. Turning history off stops new saves and keeps existing entries. You can delete a single phrase or confirm **Clear all** to remove every entry, including those outside your search.

### Install or upgrade

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Installation guide](../README.md#quick-start) · [Using history](../README.md#local-history)

Quit TapBeak from the tray before upgrading. The Windows 11 x64 installer includes Whisper Base and keeps your preferences. Check the SHA-256 before opening the unsigned installer.

### Validation

All 62 automated tests, 14 Windows input checks and both English and Spanish desktop flows passed. Four launches with an isolated profile and a speech sample verified offline dictation, opt-in, phrase recovery and deletion across restarts.

## TapBeak 1.0.2 for Windows

[Español](es/RELEASES.md)

### Personal dictionary

Open **Settings → Dictionary** to add up to 200 local word or phrase pairs. For example, turn “tap beak” into “TapBeak” in new dictations. Rules respect word boundaries and work without Ollama. **View original** recovers the unedited transcript.

### Install or upgrade

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Installation guide](../README.md#quick-start)

To upgrade from v1.0.0 or v1.0.1, quit TapBeak from the system tray and run the installer. Your saved settings carry over. The Windows 11 x64 installer includes Whisper Base and is unsigned. Check the SHA-256 before opening it.

Rules only affect new dictations. TapBeak saves them in your local profile and keeps audio and transcripts in memory. Restoring a phrase in TapBeak leaves text already sent to another application untouched.

### Validation

All 55 automated tests and 14 Windows input checks passed. In English and Spanish we checked that the dictionary saves changes, leaves earlier text alone and lets you restore the original phrase. The packaged app preserved existing preferences and transcribed a speech sample offline.

## TapBeak 1.0.1 for Windows

[Español](es/RELEASES.md)

### First dictation

TapBeak suggests your Windows language on a new profile. Choose another language or enable automatic detection, check your shortcut and try the microphone with a live level meter. The first test phrase stays in TapBeak. You can skip the guide.

### Install or upgrade

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Installation guide](../README.md#quick-start)

To upgrade from v1.0.0, quit TapBeak from the system tray and run the installer. Your saved settings carry over. The Windows 11 x64 installer includes Whisper Base and is unsigned. Check the SHA-256 before opening it.

### Validation

All 51 automated tests passed. We tested the guide in English and Spanish, then verified startup, offline transcription and recovery from a missing engine in an isolated installation.

## TapBeak 1.0.0 for Windows

[Español](es/RELEASES.md)

The first Windows 11 x64 installer includes Whisper Base, the offline speech engine and the Windows input helper. It installs for the current user. Choose your microphone and shortcut at the end of setup. Spanish is the initial language.

SpeechToText is now TapBeak. The first stable release brings the toucan to the app, Start menu and system tray. Existing SpeechToText settings are reused unless you already have a configured TapBeak profile. The code is available under the [MIT license](../LICENSE).

### Try it

- Press **Ctrl + Shift + Space** to start and stop dictation in a compatible field. Use **Record** to keep the text in the editor.
- Select **Base · Spanish** to switch languages, enable automatic detection or download Tiny or Small.
- Use **Settings → Text** for optional correction and assistant features. They require a local Ollama chat model. The assistant shortcut **Ctrl + Shift + Enter** is off by default. Review results before applying them.

### Files and limitations

Download [TapBeak-1.0.0-win-x64.exe](https://github.com/karatekah/TapBeak/releases/download/v1.0.0/TapBeak-1.0.0-win-x64.exe) and [TapBeak-1.0.0-win-x64.exe.sha256](https://github.com/karatekah/TapBeak/releases/download/v1.0.0/TapBeak-1.0.0-win-x64.exe.sha256) together. Compare the SHA-256 values using the [installation instructions](../README.md#quick-start). The installer has no code-signing certificate. A matching checksum checks file integrity, not publisher identity.

TapBeak keeps recordings and drafts in memory. Copy important text before quitting. It skips password fields and cannot type into every Windows control. Use **Copy latest dictation** if insertion fails. Optional text models can misinterpret instructions. Review names and figures.

### Validation

On Windows 11 x64, 50 automated tests and 14 Windows input checks passed. We also tested the interface in English and Spanish, installed and uninstalled the app through the setup wizard, and verified the Start menu shortcut and uninstall entry.

The installed app opened and released a physical microphone. We used a prerecorded Spanish sample to test offline transcription with Whisper Base. We also tested translation, summarization and drafting with Ollama and Qwen2.5 0.5B. In one Spanish test the model repeated the original text instead of shortening it.
