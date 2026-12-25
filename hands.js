// Hand points come from MediaPipe: 0 is the wrist, 9 the middle knuckle, and each fingertip is
// two after its middle joint. x and y run from 0 to 1 across the camera picture.

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));

// Open means at least three fingertips are further from the wrist than their middle joints.
export function isOpen(points) {
  return [8, 12, 16, 20].filter(tip => far(points[tip], points[0]) > far(points[tip - 2], points[0]) * 1.1).length >= 3;
}

// The camera picture is mirrored and cropped to fill the screen. This gives the same mapping for a point.
export function toScreen(point, video, screen) {
  const scale = Math.max(screen.width / video.width, screen.height / video.height);
  return {
    x: screen.width / 2 + (0.5 - point.x) * video.width * scale,
    y: screen.height / 2 + (point.y - 0.5) * video.height * scale,
  };
}

// Decides which hand is which. When both get the same label, the one further right on the
// mirrored screen is the right hand.
export function assignHands(labels, xs) {
  if (labels.length === 2 && labels[0] === labels[1]) {
    return xs[0] > xs[1] ? ['Right', 'Left'] : ['Left', 'Right'];
  }
  return labels;
}
