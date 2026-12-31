# Rulings: DEP-1

1. Lead: merge without running `scripts/optimize-images.mjs` end to end. Why: the script is unchanged, is run by hand, and its sharp calls worked on one image. Cost if wrong: the first new photo comes out wrong and is seen before it is committed. Check then: the photo is the right way up and has no location data.
2. Lead: no brutal-test team. Why: the built site is the same apart from generated IDs.
