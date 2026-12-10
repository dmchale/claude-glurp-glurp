# GLURP! GLURP! for Claude Code

An easter egg for Claude Code. Type **dungeon crawler carl** (any case) in the prompt box and a GLURP! GLURP! sticker pops up behind the conversation, wobbles for a second, and zooms away.

![The GLURP! GLURP! sticker tilted over the conversation in the Claude desktop app's Code tab, showing through the message panels](docs/screenshot-desktop.png)

- The way it arrives is random: it grows from a point, zips in from off-screen, pops out of nowhere, or drops in with a bounce. The way it leaves is random too, and doesn't have to match.
- It plays once each time the phrase appears. Delete the phrase from the box to arm it again.
- `/glurp` plays it on demand.

## Before you install

- **The Claude desktop app's Code tab** (or the mobile app). The sticker is drawn on the app's backdrop, which the terminal doesn't have; in a terminal you get a "GLURP! GLURP!" toast instead.
- **It resets the session's theme.** When the sticker finishes, the mod clears the session theme to put the app's own look back. Claude Code has one theme at a time and the mod can't read it, so a theme another mod has set is cleared too. If you don't use themed mods, you won't notice.

## Install

At the prompt of a terminal session:

```
/plugin install glurp-glurp --marketplace dmchale/claude-glurp-glurp
```

Answer `y` to add the marketplace, then pick a scope. The user scope loads the mod in every session you start.

From a shell:

```
claude plugin install glurp-glurp --marketplace dmchale/claude-glurp-glurp
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `dmchale/claude-glurp-glurp`, then Add plugin.

## Updating

Claude Code keeps its own copy of the mod and doesn't fetch new versions of marketplaces you add yourself unless you ask:

```
claude plugin marketplace update claude-glurp-glurp
claude plugin update glurp-glurp@claude-glurp-glurp
```

then restart Claude Code.

## How it works

The mod is a Claude Code hooks module, `hooks/register.tsx`. It watches what you type into the prompt box (`prompt.edit`, and `prompt.change` for pasted or recalled text) for the phrase. It never reads or sends anything: the check happens in the mod, on your computer, and the text isn't stored.

To show the sticker it sets a backdrop scene (`$.theme.set`), draws the sticker as a single animated SVG in a `Backdrop` hook, and clears the theme when the animation is done. The sticker is plain vector shapes and text, with nothing downloaded. It starts after a short invisible lead-in so the backdrop has time to load, and every exit ends fully transparent.

Tests are in `tests/`; run them with `claude plugin test .`.

## Not affiliated

*Dungeon Crawler Carl* is a book series by Matt Dinniman. This is a fan-made nod to it, with the sticker redrawn from scratch as SVG. It isn't affiliated with or endorsed by the author or his publishers.

## Feedback

Issues are welcome; I'm not taking pull requests. See [CONTRIBUTING](CONTRIBUTING.md).

## License

MIT; see [LICENSE](LICENSE).
