---
description: "swe-docs fires when a code change leaves docs stale"
tags: [trigger]
max_turns: 4
allowed_tools: [Skill, Read, Glob, Grep]
---

I renamed the CLI flag --out to --output and moved config from config.json to settings.json. Check that the README and docs still match the code.
