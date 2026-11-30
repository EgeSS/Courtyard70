# Courtyard 70

A first-person architectural walkthrough with webcam hand tracking on desktop and native WebXR hands on Meta Quest 3. The site uses static HTML, CSS and JavaScript modules and pinned Three.js and MediaPipe assets. An internet connection is needed to load those assets.

## Publish on GitHub Pages

1. Create a public GitHub repository with a `main` branch.
2. Extract the ZIP. Upload its contents, keeping `index.html`, `styles.css`, `README.md` and the `src/` folder directly at the repository root. Keep the files inside `src/` in that folder. Commit to `main`.
3. Go to **Settings → Pages → Deploy from a branch**, choose **main** and **/(root)**, and click **Save**.
4. Once GitHub reports the site is live, copy the published HTTPS link from **Settings → Pages**. A project site typically opens at `https://USERNAME.github.io/REPOSITORY/`. Use that same link on both devices.

See [GitHub's publishing instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Desktop Chrome or Edge

Open the published URL. Choose **Start Camera** and allow camera access. Once the model loads, raise one or both hands until you see landmarks on the mirrored preview. The status strip reports the detected gesture and number of hands. **Stop Camera** releases the webcam. **Reset Position** returns to the entrance. The app processes webcam frames locally in the browser.

Without the camera, hold **W** or **↑** to walk, **A** or **←** to turn left, and **D** or **→** to turn right. Click outside a button or slider if it has keyboard focus.

## Meta Quest 3 Browser

1. In Quest settings, search for **Hand and Body Tracking** and enable it. On current menus, check **Settings → Hands & body**. Put the controllers down so the headset switches to hands. [Meta hand tracking instructions](https://www.meta.com/help/quest/290147772643252/)
2. Open the same HTTPS URL directly in Quest Browser. Set your preferred speeds, choose **Enter VR**, and accept the browser's prompt if shown.
3. While facing forward, hold one hand where the headset can see it. Small dots mark the tracked joints. If no dots appear, check that hand tracking is still active, move your hands into view, and retry. If the browser does not grant native hands, immersive viewing remains available.
4. Exit with the browser or headset's VR exit control. The flat page returns to the entrance. Choose **Start Camera** again if you want desktop webcam tracking.

## Gestures

| Hold thumb tip against | Action |
| --- | --- |
| Index fingertip | Walk forward in the horizontal heading you're looking toward |
| Ring fingertip | Turn left |
| Pinky fingertip | Turn right |

Release to stop the selected action. A contact presses at 27% of wrist-to-middle-knuckle distance and releases at 40%. A hand keeps its current contact until release. Simultaneous new contacts are resolved left turn, right turn, then forward. That same priority resolves competing hands and keyboard inputs within each input mode. A valid hand gesture takes priority over the keyboard. If a hand disappears, its gesture immediately clears on the next tracking result. A stalled desktop camera sample expires within 180 ms. Another still-tracked hand or a deliberately held desktop key can independently drive movement. If head tracking is lost, immersive locomotion pauses.

## Scale and navigation

The source geometry is stored in physical model meters under a dedicated group scaled by 70. One source meter represents 70 full-size meters. A 1 m full-size cube is 0.0142857 source meters across. At the default reference height, 1.60 m / 70 = 0.02285714 source meters. The root transform converts that reference back to 1.60 m in the rendering world.

The renderer and player rig use full-size meters. A 1.2 m/s walk moves 1.2 world units per second, equivalent to 0.01714 source meters per second. Floors, collision bounds and speed use the same world coordinates. The desktop camera starts 1.60 m above the floor. In VR, WebXR supplies unscaled head and eye transforms using `local-floor` where available, so the physical floor is world Y = 0. With `local` as a fallback, the rig gets one vertical offset so the first tracked eye pose sits at the configured reference height. Subsequent physical head motion and all stereo offsets stay at native scale. Virtual turns rotate around the user's current horizontal head position. Virtual forward movement slides along the demo's walls and obstacles. Physical headset motion stays independent of those collisions.

Edit `src/config.mjs` to set the scale denominator, reference eye height, spawn position, default speeds, or pinch thresholds. To add a GLB/glTF, put it under an `assets/` folder at the site root. From a module inside `src/`, call the exported `addModel(modelRoot, new URL('../assets/building.glb', import.meta.url).href)` with the model root returned by `buildScene()`. The asset should use physical 1:70 meters with its floor at Y = 0. For a full-size meter asset, call `asset.scale.multiplyScalar(1 / config.modelScale)` on the returned scene. Demo collision bounds are authored in `scene.mjs`. Add world-meter bounds there for any imported walls you want to block virtual walking.

## Verification checklist

- [ ] Open the published HTTPS site in Chrome or Edge. Verify keyboard travel, turning, and reset.
- [ ] Start the webcam, allow permission, and see the mirrored video with overlaid landmarks.
- [ ] Try all three gestures with each hand. Release each gesture, hide both hands, and confirm gesture-driven motion stops.
- [ ] Open the identical HTTPS URL in Quest Browser. Enter VR and verify the floor and eye level.
- [ ] Lift each hand and see joint markers. Try all three gestures, release the pinch, and then move your hands out of tracking view.
- [ ] Look up, down, and around and lean slightly. Verify natural head motion and horizontal-only virtual walking.
- [ ] Compare the 1 m cube, reference eye-height post, and 1 m grid. Confirm the desktop reference height and source conversion agree.
- [ ] Exit VR. Check that desktop navigation works again and the browser reports no critical console errors.

The included dependency-free tests run with `node --test tests/gestures.test.mjs`. These check the scale math and gesture state machine. The published URL and tests involving real webcam input or real Quest 3 hardware require verification on those devices.
