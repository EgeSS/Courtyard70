import {config} from './config.mjs';

const priority = ['left', 'right', 'forward'];
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export class Gestures {
  held = new Map();

  reset() {
    this.held.clear();
  }

  update(hands) {
    const next = new Map();
    let tracked = 0;
    for (const {id, wrist, palm, thumb, tips} of hands) {
      const points = [wrist, palm, thumb, ...priority.map(action => tips[action])];
      if (!points.every(p => p && [p.x, p.y, p.z].every(Number.isFinite))) continue;
      const size = distance(wrist, palm);
      if (size < 0.0001) continue;
      tracked++;
      const previous = this.held.get(id);
      const ratios = Object.fromEntries(priority.map(action => [action, distance(thumb, tips[action]) / size]));
      // Keep an active contact through the hysteresis band. Require a fresh
      // press threshold to select a new contact.
      const action = previous && ratios[previous] < config.release
        ? previous : priority.find(candidate => ratios[candidate] <= config.press);
      if (action) next.set(id, action);
    }
    this.held = next;
    const actions = [...next.values()];
    return {tracked, action: priority.find(action => actions.includes(action)) ?? null};
  }
}
