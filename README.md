# Naruto Hand Powers

Open your hand in front of the camera and charge a jutsu. Your right hand makes Naruto's Rasengan, your left makes Sasuke's Chidori.

**[Try it in your browser](https://naruto-flax.vercel.app)**

[![The start screen, with the Chidori on the left and the Rasengan on the right](assets/cover.jpg)](https://naruto-flax.vercel.app)

## How to use it

1. Click **Open camera** and allow the camera.
2. Open your right hand for the Rasengan (螺旋丸), or your left for the Chidori (千鳥). Close it to put the power out.
3. Charge both, then bring your hands together to make them clash.
4. Click **Save a photo** to keep the moment.

The hand reader is about 20 MB, so the first start takes a few seconds.

## How it works

- [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) finds 21 points on each hand in every camera frame and tells left from right.
- A hand counts as open when at least three fingertips are further from the wrist than their middle joints.
- The effects are drawn on a canvas and follow the palm. They grow and shrink with the size of your hand, so they fit whether you are near or far.
- The room darkens and picks up the colour of the power as it charges.
- Everything runs in your browser. Your video is never uploaded.

## Run it on your computer

The camera needs a local server, so opening the file directly will not work:

```
npx serve
```

Tests:

```
npm test
```

## Built with

JavaScript, HTML canvas, CSS, MediaPipe and Vercel.

This is a fan project. Naruto belongs to Masashi Kishimoto and its publishers.
