export const early = {
  // Pine Bend: run the cut diagonally across the bend. Give the pine
  // shadow a softer edge in value where it crosses the right landing lane.
  10: { mow: .99, angle: -1.39, warmth: .66, lane: 6.6, cut: 1.17, shade: .59, bloom: .68, ink: .91 },

  // The Divide: sweep across both shelves. Let the staggered bunkers, not
  // the stripes or dense tree shade, separate the two routes from the air.
  11: { mow: .86, angle: .55, warmth: .19, lane: 8.0, cut: 1.28, shade: .61, bloom: .79, ink: .94 },

  // The Narrows: longer passes along the lake with a distinct intermediate
  // cut between sand and fairway. Keep the greens cooler than Pine Bend.
  12: { mow: 1.05, angle: -.69, warmth: -.40, lane: 5.3, cut: 1.14, shade: .60, bloom: .48, ink: .92 }
}
