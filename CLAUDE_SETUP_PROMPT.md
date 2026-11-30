This folder (D:\IDDY\WEB APP) is the Kwale Dune Recovery Monitor: a Leaflet front end in /src, with static data in /public/data. Set up the Google Earth Engine engine that feeds it, end to end. Ask before any command that creates or changes cloud resources, and stop and tell me if a step needs a browser login.

Environment (Windows):
- Google Cloud project ID: kagemagee. I'm logged in to gcloud, Application Default Credentials (with Earth Engine scope, quota project kagemagee) and gh (account Kagema-ctrl).
- Use `python -m pip` for installs. The `earthengine` command is not on my PATH: find the installed earthengine.exe or call the CLI through Python.
- If this folder is not yet a git repository, create a private GitHub repository for it under Kagema-ctrl and push it.

Inputs already in the folder:
- engine/update_indices.py: the scheduled Earth Engine script (yearly Jan–Mar NDVI/SAVI composites from Landsat 5/7/8/9 C2 L2, zone stats, scene lists and inferred rehab years; exports PNG map tiles to Cloud Storage). It reads EE_PROJECT and TILE_BUCKET, and uses Application Default Credentials unless EE_SERVICE_ACCOUNT_KEY is set.
- engine/gee_editor.js: the Code Editor version of the same logic (reference only).
- data/gee_assets/: study_area.zip, water.zip, zones.zip (7 zones), tsf.zip (shapefiles, WGS84).
- public/data/: study_area, mining_lease, zones, water and tsf GeoJSON for the front end.

Steps:
1. Check that gcloud, gh and python 3.11+ work and that earthengine-api and google-auth are installed.
2. Google Cloud: enable the Earth Engine API. Create a bucket kwale-tiles-kagemagee (uniform bucket-level access, region europe-west1 or the closest available to Kenya). Grant allUsers Storage Object Viewer on it so the tiles are public.
3. Service account "kwale-engine": give it roles/earthengine.writer and roles/serviceusage.serviceUsageConsumer on the project, and roles/storage.objectAdmin on the bucket.
4. GitHub → Google auth with Workload Identity Federation (no JSON keys): create a pool and an OIDC provider restricted to this GitHub repo, and let the repo impersonate the service account. Fall back to a JSON key in a GitHub secret only if federation is impossible, and tell me if you do.
5. Assets: create the folder projects/kagemagee/assets/kwale. Copy the zips to gs://<bucket>/staging/, then upload kwale/study_area, kwale/water and kwale/zones as table assets. tsf is for display only, so don't upload it. Wait for the upload tasks and confirm the feature counts (zones should have 7).
6. Local test: set EE_PROJECT and TILE_BUCKET and run `python engine/update_indices.py incremental`. Check that public/data/stats.json, scenes.json and meta.json are written; every zone has rows; NDVI values fall roughly between -0.2 and 1; and the reference forests (gongoni_forest, buda_forest) are higher than the mined dunes in recent years. Wait for the two tile export tasks, then list the bucket and make meta.tiles.urlTemplate in the script match the real tile file names exactly (with or without .png).
7. Write .github/workflows/update-indices.yml: monthly cron "0 3 1 * *" plus manual dispatch with a mode input (incremental/full), google-github-actions/auth for federation, python -m pip install earthengine-api google-auth, run the script, and commit public/data/*.json if they changed. Make sure the GitHub Pages deploy workflow also runs on workflow_run of this workflow, because pushes made by GITHUB_TOKEN don't trigger it. Set the repo variables EE_PROJECT, TILE_BUCKET, WIF_PROVIDER and SERVICE_ACCOUNT with gh.
8. Push, trigger the workflow once with mode=full, follow it with gh run watch, then check that the tile exports finish.
9. Front end: replace the mock/API data service with a StaticIndexService that reads meta.json, stats.json and scenes.json. Build index tile layers from meta.tiles.urlTemplate (maxNativeZoom 14, minZoom 10, with a "tiles not available" notice on 404). Add south_dune_west (mined) to the zone registry, and mark all 7 zones available. Show tsf.geojson as a display-only layer. Use meta.rehabYearInferred as the Sen's slope start year and show "rehab ≈ YEAR (inferred)" in the zone list. Set the mining lease source to "Base Titanium operations map (2024), digitised by the author". Show "Last updated" from meta.generatedAt. Keep the mock service switchable in config.
10. Report back: a chart (PNG) of NDVI mean per zone over time from stats.json; the inferred rehabilitation year per mined zone; years flagged as low data quality (valid pixels < 70%); and anything that looks scientifically off. Update the README with the architecture, the setup done, how to re-run, and how to replace the zones.

Do not change the analysis method (cloud masking, Landsat harmonisation, the Jan–Mar season, the 30 m inward buffer) without asking me first.
