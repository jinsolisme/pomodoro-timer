# Reading Club Timer Rework

## Product Goal

Turn the current solo pomodoro timer into a facilitator-friendly timer for reading clubs.

The new product should help one person lead a small group through a structured session, not just run a single countdown.

## Why The Current App Does Not Fit Yet

The current app is optimized for one simple flow:

- drag the dial
- start one countdown immediately
- show a completion modal

That works for personal focus, but a reading club usually needs:

- multiple phases in one session
- visible phase labels for everyone in the room
- quick control by a host
- smooth transition between phases

## Primary User Scenario

Host opens the timer before the meeting and runs a short agenda such as:

1. Welcome
2. Silent reading
3. Note taking
4. Group discussion
5. Closing

The interface should make it obvious:

- what phase the group is in
- how much time is left
- what comes next

## Product Shift

From:

- personal focus timer
- one dial = one countdown
- optional personal goal input

To:

- session timer for a group
- one session = multiple timed phases
- clear agenda + current phase + next phase

## V1 Scope

### Core experience

- session title input
- editable list of phases
- phase name + duration in minutes
- current phase highlight
- large shared countdown display
- start, pause, next phase, reset session controls
- automatic move to the next phase when time ends

### Sensible defaults

Start with a built-in reading club template:

- Welcome: 5 min
- Reading: 25 min
- Notes: 5 min
- Discussion: 15 min
- Closing: 5 min

### Nice-to-have if cheap

- optional alarm mute toggle
- fullscreen mode
- simple progress indicator across all phases

## V2 Ideas

- save multiple meeting templates
- duplicate or reorder phases with drag and drop
- color coding by phase type
- participant count and host notes
- mobile remote control view
- session end summary

## Recommended UX Direction

### Layout

- top: session name and template selector
- center: current phase name + large countdown
- below: agenda rail showing previous, current, and upcoming phases
- bottom: host controls

### Interaction model

- remove the analog dial as the primary control
- replace it with phase-based editing
- keep interaction simple enough to use in front of a group with low cognitive load

## Technical Direction

### State model

Refactor from a single countdown hook to a session state model:

- `session`
- `phases`
- `currentPhaseIndex`
- `remainingSeconds`
- `status`: `idle | running | paused | complete`

### Suggested component split

- `SessionEditor`
- `SessionHeader`
- `PhaseTimeline`
- `SessionTimerDisplay`
- `SessionControls`

### Migration note

The existing `useTimer` hook can likely be reused for interval mechanics, but the app needs a higher-level session controller on top of it.

## Implementation Order

1. Replace goal-centric copy with session-centric copy and structure.
2. Add session data model with a fixed built-in phase template.
3. Build large phase display plus start/pause/next/reset controls.
4. Add agenda timeline and automatic phase transitions.
5. Clean up visuals for shared-screen readability.

## Open Decisions

- Should phase transitions auto-start, or wait for host confirmation?
- Is fullscreen essential for the first release?
- Should the host be able to edit durations during a live session?

## Recommended First Build

Build a focused V1 first:

- one built-in reading club template
- editable phase names and durations before start
- run/pause/next/reset during session
- big shared display for projector or laptop use

This keeps the rework meaningful without turning it into a full meeting platform too early.
