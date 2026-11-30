export const config = Object.freeze({
  modelScale: 70,
  eyeHeight: 1.60,
  spawn: [0, 0, 8],
  walkSpeed: 1.2,
  turnSpeed: 40,
  press: 0.27,
  release: 0.40,
});
export const toModel = meters => meters / config.modelScale;
export const toWorld = modelUnits => modelUnits * config.modelScale;
