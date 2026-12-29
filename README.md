# Job tracker

A live website that tracks my job applications by role, domain, place and day.

**See it:** https://sahil4504.github.io/jobtracker/

It is a static page: HTML, CSS, JavaScript and [D3](https://d3js.org). There is no server, no build step and no visitor tracking. The page reads `data.json` and checks it again every minute, so an open page updates by itself soon after a change is published.

## What is public

Each application shows the company, role, group, domain, place and date. Interviews, offers and rejections appear only as totals. `tools/site_data.py` refuses to save any other field.

## Update the data

```sh
# add one application
python3 tools/add_application.py --company "Acme" --role "AI Engineer" \
  --family "AI engineer" --domain "Business software" --place "New York" --date 2026-12-30

# or rebuild everything from an export of the private tracker
python3 tools/build_data.py path/to/export
```

Commit and push `data.json`, and GitHub Pages publishes it.

## Run it yourself

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. To make it your own, replace `data.json` and the name and links in `index.html`.

## Licence

The code is under the MIT licence. D3 is under ISC, and the Chakra Petch and Hanken Grotesk fonts are under the SIL Open Font License; their licences are beside them.
