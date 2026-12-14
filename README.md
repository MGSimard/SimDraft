![image](https://github.com/user-attachments/assets/95da6b2e-e8b2-462f-9199-1124a37694e4)

# [SimDraft - League of Legends Draft Simulator](https://simdraft.pages.dev/)

https://simdraft.pages.dev/

## Features

- Accurate tournament style pick & ban stages
- Full champion dataset (Auto-updated every 12 hours)
- Filter champions by role & name
- Override mode (Click to swap)
- Keyboard navigation & accessibility
- Undo & Reset
- Import & Export draft as JSON
- Local assets from [CommunityDragon](https://communitydragon.org/) and self-produced

## Local development

Use pnpm 12.29.0. The project pins Node 26.15.0 and pnpm downloads it during installation.

- `pnpm install --frozen-lockfile` installs the locked dependencies.
- `pnpm dev` starts the development server on port 3000.
- `pnpm check` runs TypeScript, lint, formatting checks, tests, and the production build.

The scheduled workflows update JSON in `src/datasets` and icons in `public/assets/champions`.
They share a queue so each update starts from the latest branch state.

## Disclaimer

SimDraft is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

All Riot-owned IP & assets _(except manual SVG reproductions of PNGs)_ were procured through [CommunityDragon](https://communitydragon.org/) following Riot Games' "[Legal Jibber Jabber](https://www.riotgames.com/en/legal)".

---

## Contact

MGSimard  
X: [@MGSimard](https://x.com/MGSimard)  
GitHub: [@MGSimard](https://github.com/MGSimard)  
Mail: [mgsimard.dev@gmail.com](mailto:mgsimard.dev@gmail.com)

For more info, view my portfolio at [mgsimard.dev](https://mgsimard.dev).

---

## TASK LIST:

- [ ] Pre-emptively fix canonical URL by extracting it from app shell and moving to index route
