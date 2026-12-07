# Comments

## Write comments only when necessary

- Write a comment only when the code cannot say it: the why, a non-obvious constraint, a
  workaround, a link to the issue.
- Keep it short (one or two lines). Never restate what the code does.

## Don't trust comments

The code is the truth. A comment is a claim that can be stale or wrong.

- Read the code to learn what it does. Never base a change, a fix, a review finding or an
  explanation on a comment alone.
- When a comment and the code disagree, the code wins. Fix or remove the comment if it is in
  your change. Otherwise report it, with file and line.
- When you change code, update or remove every comment that the change makes untrue.
