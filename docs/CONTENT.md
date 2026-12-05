# Updating the content

All content lives in `src/data/`. You can edit these files directly on github.com (open the file → pencil icon → *Commit changes*). Netlify redeploys automatically.

JSON rules: every item is in `{ }`, items are separated by commas, text is in double quotes, and there is **no comma after the last item**. If the build fails after an edit, it's almost always a missing or extra comma.

## Add a scholarship — `src/data/scholarships.json`

```json
{
  "id": "unique-short-id",
  "name": "Name of the scholarship",
  "provider": "Who gives it",
  "type": "Government",
  "levels": ["Master", "PhD"],
  "funding": "Fully funded",
  "amount": "What the student gets",
  "deadline": "When to apply",
  "countries": "Who can apply",
  "description": "Two or three sentences.",
  "tips": "Your insider tip (optional)",
  "link": "https://official-page",
  "featured": false
}
```

- `type` must be one of: `Government`, `EU`, `University`, `Search tool` (these power the filter).
- `levels` can include `Bachelor`, `Master`, `PhD`.
- `featured: true` shows it on the home page (the first three featured ones are shown).
- `deadlineDate` (optional, `YYYY-MM-DD`): the last day to apply. The scholarship hides itself from the day after. Leave it out when there is no fixed date. For several deadlines, give the last one.

## Add a programme — `src/data/programs.json`

```json
{
  "id": "unique-short-id",
  "title": "Master in …",
  "universityId": "uga",
  "level": "Master",
  "field": "Computer science",
  "language": "English",
  "duration": "2 years",
  "route": "Direct application",
  "link": "https://programme-page"
}
```

- `universityId` must match an `id` in `universities.json` — that's how the programme shows its university and city.
- Reuse existing `field` names where possible so the filter stays tidy (e.g. `Computer science`, `Data science & AI`, `Cybersecurity`, `Engineering`, `Economics`, `Business & management`).
- `route`: `Études en France`, `Direct application`, `Erasmus Mundus application`, etc.

## Add a university — `src/data/universities.json`

```json
{
  "id": "short-id",
  "name": "Université …",
  "city": "City",
  "region": "Region",
  "type": "Public university",
  "strengths": ["Subject 1", "Subject 2"],
  "english": "Some Master's",
  "website": "https://…"
}
```

`type`: `Public university`, `Engineering school`, `Grande école` or `Business school`.

## Edit a guide — `src/data/guides.js`

Each guide has sections, and each section has blocks:

```js
{ p: 'A paragraph' }
{ list: ['bullet one', 'bullet two'] }
{ steps: ['numbered step one', 'step two'] }
{ note: 'A highlighted tip box' }
```

To add a new guide, add an entry to `GUIDES` in `guides.js` and to `GUIDE_NAV` in `src/lib/links.js` — it becomes `/guide/<slug>`.

## Yearly checklist (every September)

- [ ] Eiffel deadline and allowance for the new round
- [ ] Erasmus Mundus deadlines
- [ ] Tuition fees for non-EU students
- [ ] Visa validation and residence permit fees
- [ ] Remove programmes that have closed

## Links & videos — `src/data/resources.js`

- `RESOURCE_GROUPS`: each group has `title`, optional `intro` and `items` (`name`, `text`, `url`, optional `highlight: true`). Add a link by copying one item.
- `FEATURED_VIDEO`: the big video on the home and Resources pages. Change `id` to the part after `watch?v=` in the YouTube link.
- `VIDEOS`: smaller video cards. `topic` creates the filter buttons.

## Deadline banner — `src/lib/links.js` → `ALERTS`

```js
{ until: '2027-01-08', text: 'Eiffel nominations close soon — talk to your university now.', to: '/scholarships?q=eiffel', cta: 'Read more' }
```

The orange banner shows a countdown on the home page and disappears automatically after the `until` date.

## Institution directory — `src/data/forum-members.json`

The full Campus France Forum list (369 institutions, October 2026), shown at the bottom of the Universities page. Each entry: `name`, `city`, `category`. Replace the file when Campus France publishes a new list.

## Full programme catalogue — automatic

The "All programmes" tab on `/programs` shows the complete Campus France catalogue of programmes taught in English (~1,200, every field).

- `scripts/fetch-catalogue.mjs` downloads it and saves `public/catalogue.json`. It runs automatically before every build (`prebuild`), so **every Netlify deploy refreshes it** — nothing to edit by hand.
- To refresh without code changes: Netlify → Deploys → **Trigger deploy**.
- If Campus France is unreachable during a build, the old file is kept, and the page falls back to the live list via `/api/catalogue`.
- The "Erasmus Mundus" tab shows the official EACEA catalogue, saved in `public/erasmus-mundus.json`. The list is refreshed at every build, and new programmes get their details (summary, universities, countries, EU funding dates) from the official Erasmus+ project database. Subjects and lengths, and a full refresh of the details, come with `npm run sync-mundus-tags` (about 10 minutes): run it once a year, in autumn, then commit the file.
- The "SpotScholars picks" tab is your hand-curated `src/data/programs.json`, with notes and tips.

## Erasmus+ calls — automatic

`/erasmus` lists calls that a person can join. Nothing to edit by hand.

| Source | What | Read how |
| --- | --- | --- |
| SALTO European Training Calendar (official) | training courses, study visits | search form, by deadline (page links are closed to robots) |
| European Youth Portal (official) | European Solidarity Corps volunteering | public search API |
| Youth Works Hub | youth exchanges and training courses | public pages only (its API is closed to robots); facts + link |
| Telegram public channels | calls for one country | public previews; facts + link |

- **New** = published, or first seen by us, in the last 10 days. SALTO gives no published date, so its cards say "New since" the date of our previous list.
- `/api/erasmus` reads them again every 6 hours, even without visitors (`refresh` function). Closed calls disappear by themselves. The build also saves a copy, shown first and used if a source is down.
- Left out on purpose (`forPeople` in `netlify/functions/_erasmus.js`): online events and everything for organisations (partner search, project writing, staff meetings, mentors).
- Add a Telegram channel: one line in `CHANNELS` in `netlify/functions/_erasmus.js` (it must have a public preview at `t.me/s/<name>`), and in `MORE` in `src/lib/erasmus.js`.
- Only linked, never copied: erasmus-projects.com, erasmusprojects.org, erasmuser.com, finderasmus.eu (they do not allow it), Instagram and WhatsApp.
- No personal emails or phone numbers are shown.
- The footer of the Erasmus+ page lists platforms and organisations (`src/lib/erasmusOrgs.js`). Open a website before you add it, and once a year check that all links still work.
