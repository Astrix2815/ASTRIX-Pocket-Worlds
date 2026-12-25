# Nexus City grounding and grove pass — 25 December 2026

The latest CI preview showed that the meadow-first pass still looked like small props placed on a mostly flat lawn: house sprites had broad display-like bases, tree canopies did not form a town canopy, and subtle elevation gradients were too faint at playable zoom.

This pass:
- removes broad house plinths and leaves a small ground-contact shadow and doorstep instead;
- increases tree crown width and height, with visible bark, layered rows and irregular side boughs;
- draws contour faces for smaller height differences so the rolling elevation field reads in the isometric view;
- preserves the 120×120 logical map, 64×32 ground diamonds, the creek and bridge collision rules, all 80 resident IDs and the 20 authored building IDs.

Visual approval still depends on the newly generated desktop/mobile district screenshots. Unit tests and a successful build are not a substitute for inspecting those images.
