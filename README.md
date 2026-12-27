# Jongleur 🎸

*Will you feed me with a guitar song, please?*

![A pixel cat on a small stage holds up a cardboard sign, then plays the guitar and sings](cat.png)

A lonely pixel cat in a checkered scarf, sitting on a small stage in the corner of your desktop. He wakes for two things only: a guitar and a singing voice. Then the old stage lamp flickers on. With a guitar he strums on the beat, with a singer he sings along, with both he does both. In a guitar solo the light gathers on him and everything around goes dark.

Anything else is for the record player beside him: the record turns, notes rise from it, and he sleeps on.

He lives on guitar songs. The more he hears, the happier he gets. Without them he pulls up his scarf, sighs (*haizz*), grows gloomy and slowly fades. After about half an hour he is gone and the program closes; start it again to bring him back.

He is no alarm clock, though. It takes him a few seconds, never the same number, to open his eyes.

- **Stays out of your way:** clicks pass through the empty space around him, and he hides while another program fills the screen.
- **Works offline:** sound is only listened to on your PC. Nothing is stored or sent, and the microphone is never used.
- **Tiny:** a download of about 4 MB.

## How to use
1. **[Download Jongleur.zip](https://github.com/Hai2111/Jongleur-/raw/main/release/Jongleur.zip)** (4 MB) and unzip it.
2. Open `Jongleur.exe` and play a song with a guitar or a singer in it.

Drag him to move, scroll to resize, right-click for the menu. Needs Windows 11 (64-bit); the WebView2 it uses is already part of Windows. The program is not signed, so the first time Windows may say it protected your PC: choose *More info*, then *Run anyway*.

## How it works
`Ear.cs` listens to what the computer plays and measures it thirty times a second. `Judge.cs` asks a small neural net once a second whether anybody sings and whether a guitar is played. `Program.cs` is the see-through window, and `web/` draws the cat.

To build it, run `build.ps1` on a PC with Visual Studio 2022 and the Windows SDK.

## License
Free to use, change and share for any noncommercial purpose, under the [PolyForm Noncommercial License 1.0.0](LICENSE.txt).

Singing and guitars are recognised by [EfficientAT](https://github.com/fschmid56/EfficientAT) (Florian Schmid, MIT). All notices are in [NOTICES.txt](NOTICES.txt).
