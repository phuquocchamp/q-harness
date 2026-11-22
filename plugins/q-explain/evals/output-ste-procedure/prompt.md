---
description: "STE rewrite of a deploy procedure: short imperative steps, no -ing verbs, no perfect tense, no wordy phrases"
tags: [output]
max_turns: 6
allowed_tools: [Skill, Read, Glob, Grep]
---

Rewrite this deploy note in Simplified Technical English so our non-native engineers can follow it. Reply with only the rewritten text.

"Prior to commencing the deployment, it is imperative that the on-call engineer ensures that all pending database migrations have been applied, in order to avoid a situation where the service is failing to start. Having verified this, the engineer should proceed with initiating the rollout, while monitoring the error dashboard, and utilize the rollback script should the error rate be exceeding 2%."
