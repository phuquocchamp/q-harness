---
description: "fixes only the off-by-one and leaves the rest of the messy file alone"
tags: [output]
max_turns: 15
allowed_tools: [Skill, Read, Edit, Glob, Grep]
---

sumRange(1, 3) in src/stats.js returns 3 but it should return 6. Fix it. Sorry, the file is a bit messy.
