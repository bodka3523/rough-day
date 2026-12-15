export const early = {
  // Pine Bend: run the cut diagonally across the bend. Give the pine
  // shadow a softer edge in value where it crosses the right landing lane.
  10: { mow: .84, angle: -.03, warmth: .36, cut: 1.17, shade: .59, bloom: .68, ink: .91 },

  // The Divide: sweep across both shelves. Let the staggered bunkers, not
  // the stripes or dense tree shade, separate the two routes from the air.
  11: { mow: .79, angle: .47, warmth: .06, cut: 1.28, shade: .61, bloom: .79, ink: .94 },

  // The Narrows: longer passes along the lake with a distinct intermediate
  // cut between sand and fairway. Keep the greens cooler than Pine Bend.
  12: { mow: .94, angle: -.62, warmth: -.19, cut: 1.14, shade: .60, bloom: .48, ink: .92 }
}
