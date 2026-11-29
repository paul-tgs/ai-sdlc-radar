const PING_URL = new URL("./ping.mp3", import.meta.url);
const audioByWindow = new WeakMap();

export function playSonarPing(animationWindow = globalThis) {
  const Audio = animationWindow.Audio;
  if (!Audio) {
    console.error("Audio playback is not supported in this browser.");
    return undefined;
  }

  let audio = audioByWindow.get(animationWindow);
  if (!audio) {
    audio = new Audio(PING_URL.href);
    audioByWindow.set(animationWindow, audio);
  }

  audio.loop = false;
  audio.playbackRate = 1.11;
  audio.currentTime = 0;
  audio.play().catch((error) => {
    console.error("Could not play sonar audio.", error);
  });

  return () => {
    audio.loop = false;
    audio.pause();
    audio.currentTime = 0;
  };
}
