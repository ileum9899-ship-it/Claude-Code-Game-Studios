/**
 * Official-rule judgements. Pure functions; every threshold comes from tuning.field.
 *
 * Coordinate frame (metres): home plate back tip at the origin, +z toward the
 * pitcher, +y up. Fair territory is z >= |x|; the first-base line runs toward -x
 * (screen right from the umpire's view), the third-base line toward +x.
 */

/**
 * True when any part of the ball (centre within one radius) is inside the strike zone
 * at the given point.
 * @param {{x:number,y:number}} pos ball centre
 * @param {{bottom:number, top:number}} zone batter's zone heights
 * @param {object} field tuning.field
 */
export function ballTouchesZone(pos, zone, field) {
  const r = field.ballRadius;
  return Math.abs(pos.x) <= field.plateWidth / 2 + r && pos.y >= zone.bottom - r && pos.y <= zone.top + r;
}

/**
 * Strike if the ball touches the zone anywhere over the plate (front edge to back tip).
 * @param {(z:number)=>{x:number,y:number,z:number}} pathAtZ ball position as a function of z
 */
export function isStrike(pathAtZ, zone, field, samples = 9) {
  for (let i = 0; i < samples; i++) {
    const z = (field.plateDepth * i) / (samples - 1);
    if (ballTouchesZone(pathAtZ(z), zone, field)) return true;
  }
  return false;
}

/** Check swing: the batter offered if the bat rotated at least `thresholdDeg`. */
export function isSwing(maxBatAngleDeg, thresholdDeg) {
  return maxBatAngleDeg >= thresholdDeg;
}

/** Play at the plate: out only when a tag that connects lands before the runner touches. */
export function isOutAtHome({ tagTime, touchTime, tagConnects }) {
  return tagConnects && tagTime < touchTime;
}

/**
 * Signed perpendicular distance (m) from a ground point to the nearer foul line.
 * Positive = foul side, negative = fair side.
 */
export function foulLineDistance(x, z) {
  return (Math.abs(x) - z) / Math.SQRT2;
}

/** Fair if any part of the ball touches the (fair) chalk line or lands inside it. */
export function isFair(x, z, field) {
  return foulLineDistance(x, z) <= field.foulLineHalfWidth + field.ballRadius;
}

/** Home run if, where it passes the fence, the ball is on or touches the (fair) foul pole. */
export function isHomeRunNotFoul(x, z, field) {
  return foulLineDistance(x, z) <= field.foulPoleRadius + field.ballRadius;
}

/** Catcher's interference: the mitt reached the bat (gap at closest approach <= 0). */
export function isCatcherInterference(mittGap) {
  return mittGap <= 0;
}

/** Batter's interference: the batter's body entered the catcher's throwing lane. */
export function isBatterInterference(batterInnerX, field) {
  return Math.abs(batterInnerX) < field.throwLaneHalfWidth;
}
