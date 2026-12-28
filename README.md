# Lamp Recolour

See your room with different coloured lamps, live, before you buy the bulbs.

Point a webcam at up to three lamps, switch them off and on when asked, then pick a colour for each. Their glow changes in the live video, and shadows keep the colour of the room's other light, as they would in real life.

![The app recolouring a simulated room](simulated-room.png)

*A simulated room with one lamp. The wall is lit by the lamp, so it turns red. The grey square is in the lamp's shadow, so it stays grey.*

**[Try it live](https://tt11-code.github.io/lamp-recolour/)** in Chrome on a laptop with a webcam.

## How it works

Light adds up. A photo with a lamp on, minus a photo with it off, leaves only that lamp's light.

1. The app locks the camera's exposure and white balance, so the photos are comparable.
2. It averages 30 frames with every lamp on, 30 with every lamp off, and 30 with each lamp but the last on by itself. The last lamp is the light left over.
3. From those, it works out how much of each pixel's light comes from each lamp.
4. A WebGL shader recolours only those shares of every live frame: `frame × (1 + Σ share × (colour − 1))`.

The sums use linear light values rather than the camera's sRGB values, because light only adds up correctly in linear form.

**Handheld (experimental):** do the setup with the camera resting, then tick **Handheld** and pick it up. The app matches detail in each frame to the setup picture and moves the lamp measurements to fit.

No AI model, no dependencies and no uploads. Video stays on the device and nothing is saved.

## Run it

You need [Node.js](https://nodejs.org), Chrome, and a webcam.

```
node server.mjs
```

Open http://localhost:8765/ and follow the prompts. Leave a second, dimmer light on so shadows aren't black.

To find out whether a webcam is good enough, open http://localhost:8765/camera-test.html.

## Limits

- You must be able to switch each lamp off and on. Lamps sharing a switch count as one.
- Handheld covers small shakes and turns near the setup spot, not walking around. Close objects may show coloured edges.
- New shadows from moving people or objects are approximate.
- It assumes each lamp looks white to the camera, so a warm bulb may shift some colours.
- Very bright spots, such as the bulb itself, may recolour poorly.
- It has not been compared with a real coloured bulb.
