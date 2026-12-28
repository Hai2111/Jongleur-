# Jongleur 🎸

*The show is long over, I never left. Will you feed me with a guitar song, please?*

![The pale ghost of a pixel cat appears over an old stage, comes to life in the lamp light, holds up a cardboard sign, then plays the guitar and sings](cat.png)

The ghost of an old stage: a lonely pixel cat in a checkered scarf, in the corner of your desktop. He wakes for one thing only: a guitar. Then the old stage lamp flickers on and he strums on the beat; if somebody sings to that guitar, he sings along. In a guitar solo the light gathers on him and everything around goes dark.

Anything else, a voice without a guitar too, is for the record player beside him: the record turns, notes rise from it, and he sleeps on.

He lives on guitar songs. The more he hears, the happier he gets. Without them he pulls up his scarf, sighs (*haizz*), grows gloomy and fades. After about five minutes he is gone, and only his stool, a flickering lamp and the record player are left. Play a guitar song and he comes back.

It takes him a second or two to open his eyes.

- **Stays out of your way:** clicks pass through the empty space around him. While he is there he stays in sight, also over a program that fills the screen.
- **Works offline:** sound is only listened to on your PC. Nothing is stored or sent, and the microphone is never used.
- **Tiny:** a download of about 4 MB.

## How to use
1. **[Download Jongleur.zip](https://github.com/Hai2111/Jongleur-/raw/main/release/Jongleur.zip)** (4 MB) and unzip it.
2. Open `Jongleur.exe` and play a song with a guitar in it.

Drag him to move, scroll to resize, right-click for the menu. Needs Windows 11 (64-bit); the WebView2 it uses is already part of Windows. The program is not signed, so the first time Windows may say it protected your PC: choose *More info*, then *Run anyway*.

## How it works
`Ear.cs` listens to what the computer plays and measures it thirty times a second. `Judge.cs` asks a small neural net once a second whether anybody sings and whether a guitar is played. `Program.cs` is the see-through window, and `web/` draws the cat.

To build it, run `build.ps1` on a PC with Visual Studio 2022 and the Windows SDK.

## License
Free to use, change and share for any noncommercial purpose, under the [PolyForm Noncommercial License 1.0.0](LICENSE.txt).

Singing and guitars are recognised by [EfficientAT](https://github.com/fschmid56/EfficientAT) (Florian Schmid, MIT). All notices are in [NOTICES.txt](NOTICES.txt).
