const joints = {
  wrist: 'wrist', palm: 'middle-finger-phalanx-proximal',
  thumb: 'thumb-tip', forward: 'index-finger-tip',
  left: 'ring-finger-tip', right: 'pinky-finger-tip',
};

export function readXRHands(frame, space) {
  const hands = [];
  for (const source of frame.session.inputSources) {
    if (!source.hand) continue;
    const points = {};
    for (const [key, name] of Object.entries(joints)) {
      const joint = source.hand.get(name);
      points[key] = joint && frame.getJointPose(joint, space)?.transform.position;
    }
    // Proximal joint is the middle knuckle, matching MediaPipe landmark 9.
    hands.push({id: source, wrist: points.wrist, palm: points.palm, thumb: points.thumb,
      tips: {forward: points.forward, left: points.left, right: points.right}});
  }
  return hands;
}
