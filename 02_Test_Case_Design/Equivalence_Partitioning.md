# Equivalence Partitioning

Equivalence partitioning identifies input classes expected to behave the same, then selects representative values. Each listed case ID links back to the supplied 120-case catalog.

## Room count (catalog cases B-03, B-05)

| Class | Representative inputs | Expected behavior |
|---|---|---|
| Below valid range | `-1`, `0` | Reject with validation error; no inventory mutation |
| Minimum valid | `1` | Accept when capacity and occupancy allow |
| Typical valid | `2` | Accept when capacity and occupancy allow |
| Maximum valid | `3` | Accept when capacity and occupancy allow |
| Above valid range | `4`, `20` | Reject with validation error |
| Invalid type | `"2"`, `1.5`, `null` | Reject JSON body without implicit coercion |

## Stay dates (S-03–S-07)

| Class | Representative | Expected behavior |
|---|---|---|
| Check-in before valid horizon | Today | Reject |
| Earliest valid check-in | Tomorrow | Accept if other fields are valid |
| Latest valid check-in | Today + 180 calendar days | Accept |
| Beyond valid horizon | Today + 181 days | Reject |
| Invalid order | Checkout before or equal to check-in | Reject |
| Invalid stay length | 0 nights or 15+ nights | Reject |
| Valid stay length | 1–14 nights | Accept if availability allows |
| Malformed calendar date | Impossible date such as non-leap February 29 | Reject without server trace |

## Authentication input (A-01–A-06)

| Class | Representative | Expected behavior |
|---|---|---|
| Valid new email | Unique normalized `example.test` address | Create one account |
| Duplicate email | Same normalized address with case variation | Reject duplicate; preserve first account |
| Invalid email | Empty, malformed or overlong | Field validation; no account/session created |
| Short password | Below configured minimum | Reject; no account created |
| Correct credentials | Existing synthetic user | Create rotated server session |
| Incorrect credentials | Wrong password | Generic unauthorized result; no new session |

## Occupancy (B-04, S-11)

Valid class: guest count from 1 through `rooms * maxGuests`. Invalid classes: zero/negative/fractional/string input and any guest count above the room-type capacity. Use both the exact cap and cap+1; use strict JSON number types.

These partitions are design oracles. Their execution status comes only from `03_Test_Execution/Execution_Log.csv`.
