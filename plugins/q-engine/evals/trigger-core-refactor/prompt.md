---
description: "swe-core fires on a refactor request"
tags: [trigger]
max_turns: 4
allowed_tools: [Skill, Read, Glob, Grep]
---

Refactor this JavaScript function so it is cleaner, then show me the result:

```js
function total(items){ let t=0; for(let i=0;i<items.length;i++){ if(items[i].price!=null){ t=t+items[i].price*items[i].qty } } return t }
```
