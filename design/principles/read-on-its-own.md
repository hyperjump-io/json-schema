# Each definition reads on its own

Duplication is sometimes right. A definition that lists everything it
uses can be read, and changed, without looking anywhere else.

- Each built-in dialect imports every keyword and format definition it
  uses, and defines its own format names, though most are the same in
  every dialect. A shared list would hide what each uses (see
  [Built-in dialects](../components/built-in-dialects/README.md)).
- Output formats can share utility functions, not a base class. Each
  format's plugin has all its own hooks, so it reads on its own and
  changes without affecting the others (see
  [Output formats](../components/kernel/output-formats.md)).
