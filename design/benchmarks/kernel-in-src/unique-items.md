# Unique items

First recorded 2026-10-25.

After [Item loops](item-loops.md), v2 was slowest in `jsonschema-benchmark`
on Unreal Engine's `.uproject` schema (7.1 times corvus): `Plugins` is an
array of up to 121 objects with `uniqueItems`, and comparing every pair
through `InstanceOps` was 76% of the profile.

On that corpus alone (ms for each run):

| | ms |
| --- | --- |
| Before | 3.3 |
| A set of canonical JSON text for arrays and objects | 3.55 |
| Every pair, compared as plain values | 1.67 |
| And arrays of 8 or more compared only with the items that could be equal | 0.66 |
| ata-validator, corvus (`jsonschema-benchmark`) | 0.83, 0.47 |

- Rejected: canonical text for each item, with its names sorted. It cost
  more than the comparisons it saved.
- Bucketing by one property's value only compares objects that have the
  same value for it, as equal objects do. 8 was a little faster than 16 or
  32 as where the buckets start.

`ab.ts` FLAG, B/A against HEAD: unreal-engine-uproject 0.192, draft-04
0.849, ansible-meta 0.933, the rest 0.91–1.01.
