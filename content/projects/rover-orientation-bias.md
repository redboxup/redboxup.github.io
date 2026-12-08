---
title: "Orientation bias in feed-forward 3D models"
date: 2026-11-30
blurb: "We show Feed-forward 3D reconstruction breaks when the camera is rotated. Along with this we propose a simple test-time fix"
# draft: true
# code: https://github.com/...
---

Feed-forward 3D reconstruction models take a few images and predict camera
poses and a point map in one pass, with no per-scene optimisation. They are
trained almost entirely on upright photographs, and it turns out they quietly
depend on that. Rotate the input — roll, pitch or yaw — and both the pose
estimates and the point maps degrade badly, even though the scene itself is
unchanged.

I measured this across the current state-of-the-art models with a controlled
rotation sweep: take a sequence, apply a known rotation, and compare the
prediction against the one from the upright input. The errors grow with the
angle rather than staying flat, which is what you would expect from a model
that has learned "up" as a prior instead of a property of the input.

The fix is ROVER, which estimates the orientation of the input at test time and
rectifies it before the reconstruction model sees it. It reads the variance of
DINOv2 patch embeddings, which carries enough signal about the dominant
orientation to recover the rotation without any supervision. Nothing downstream
is retrained; the reconstruction model's weights are untouched. It is a
preprocessing step, which is the point — it works for any model in this family.

I also built RotMV, a benchmark of real-world rotated multi-view sequences,
since the controlled sweep only tells you about synthetic rotations. On these,
rectification cuts pose error by up to 80% and point-map error by over 58%.
