/**
 * Game-driven camera: eases toward a target view by 1 - exp(-k*dt), with trauma
 * shake (squared, decaying, biggest event wins) and a spring FOV zoom punch.
 * The HUD is DOM and never shakes.
 */
import * as THREE from 'three';

export function createCameraRig(camera) {
  const pos = new THREE.Vector3(), look = new THREE.Vector3();
  const tPos = new THREE.Vector3(), tLook = new THREE.Vector3();
  let baseFov = 50, tFov = 50, fov = 50, fovVel = 0, punch = 0;
  let trauma = 0, time = 0, ease = 5;
  const settings = { shake: 1, reducedMotion: false };
  // A view's fov is authored for 16:9 (base 50); narrower screens widen it in proportion.
  const fovFor = (view) => (view.fov ?? 50) * (baseFov / 50);

  return {
    settings,
    /** Jump straight to a view (no easing). */
    snap(view) {
      pos.set(view.pos.x, view.pos.y, view.pos.z);
      look.set(view.look.x, view.look.y, view.look.z);
      tPos.copy(pos); tLook.copy(look);
      fov = tFov = fovFor(view);
    },
    /** Ease to a view. `k` is the easing rate (higher = faster). */
    goTo(view, k = 5) {
      tPos.set(view.pos.x, view.pos.y, view.pos.z);
      tLook.set(view.look.x, view.look.y, view.look.z);
      tFov = fovFor(view);
      ease = k;
    },
    setBaseFov(f) { baseFov = f; },
    /** Add trauma (0..1); the biggest wins. */
    shake(amount) { trauma = Math.max(trauma, amount); },
    /** Quick FOV kick (negative = zoom in). */
    zoomPunch(deg) { if (!settings.reducedMotion) punch += deg; },
    update(dt) {
      time += dt;
      const a = 1 - Math.exp(-ease * dt);
      pos.lerp(tPos, a);
      look.lerp(tLook, a);
      // FOV: ease to target, plus a spring that returns the punch to zero with slight overshoot.
      fov += (tFov - fov) * a;
      fovVel += (-punch * 220 - fovVel * 20) * dt;
      punch += fovVel * dt;
      camera.fov = fov + punch;
      camera.position.copy(pos);
      const amt = trauma * trauma * settings.shake * (settings.reducedMotion ? 0.3 : 1);
      if (amt > 0.0001) {
        camera.position.x += amt * 0.12 * (Math.sin(time * 47.3) + Math.sin(time * 91.1) * 0.5);
        camera.position.y += amt * 0.09 * (Math.sin(time * 53.7 + 1.3) + Math.sin(time * 77.9) * 0.5);
      }
      camera.lookAt(look);
      if (amt > 0.0001) camera.rotateZ(amt * 0.03 * Math.sin(time * 61.0));
      trauma = Math.max(0, trauma - dt * 1.6);
      camera.updateProjectionMatrix();
    },
  };
}
