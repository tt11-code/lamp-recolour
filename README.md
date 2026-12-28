# Lamp Recolour

See your room with a different coloured lamp, live, before you buy the bulb.

Point a webcam at a lamp, switch it off and on once, then pick a colour. The lamp's glow changes in the live video, and shadows keep the colour of the room's other light, as they would in real life.

![The app recolouring a simulated room](simulated-room.png)

*A simulated room from the automated check. The wall is lit by the lamp, so it turns red. The grey square is in the lamp's shadow, so it stays grey.*

**[Try it live](https://tt11-code.github.io/lamp-recolour/)** in Chrome on a laptop with a webcam.

## How it works

Light adds up. A photo with the lamp on, minus a photo with it off, leaves only the lamp's light.

1. The app locks the camera's exposure and white balance, so both photos are comparable.
2. It averages 30 frames with the lamp on and 30 with it off.
3. From those, it works out how much of each pixel's light comes from the lamp.
4. A WebGL shader recolours only that share of every live frame: `frame × (1 − share + share × colour)`.

The sums use linear light values rather than the camera's sRGB values, because light only adds up correctly in linear form.

No AI model, no dependencies and no uploads. Video stays on the device and nothing is saved.

## Run it

You need [Node.js](https://nodejs.org) 22 or later, Chrome, and a webcam.

```
node server.mjs
```

Open http://localhost:8765/ and follow the prompts. Keep the camera still, and leave a second, dimmer light on so shadows aren't black.

To find out whether a webcam is good enough, open http://localhost:8765/camera-test.html.

## Check it

```
node check.mjs
```

This films a simulated room in hidden Chrome and checks the colours, shadows, brightness, before/after view and warnings. If Chrome isn't in the usual Windows location, set `CHROME` to its path.

## Results and limits

On the laptop it was built on, it ran at 28 to 30 frames per second. Red, green and blue looked believable, and the picture stayed stable with a hand moving in front of the lamp. It has not been compared with a real coloured bulb.

- The camera must stay still. The app warns about larger bumps but can miss very small ones.
- It handles one lamp, which you must be able to switch off and on.
- New shadows from moving people or objects are approximate.
- It assumes the lamp looks white to the camera, so a warm bulb may shift some colours.
- Very bright spots, such as the bulb itself, may recolour poorly.
