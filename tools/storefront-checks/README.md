# Storefront checks

Scripts used while building the storefront's basket, to check what its unit specs cannot: the server render,
hydration, how the pages look, and whether a spec bites. Run them from the repository root.

They need the repository's `node_modules`, Playwright's Chromium (`npx playwright install chromium`, once), and,
for `shotdiff.py`, Python 3 with Pillow (`pip install pillow`). Set `CHROMIUM_PATH` to use a Chromium installed
elsewhere.

| Script | What it does |
|---|---|
| `stub-api.mjs` | A fake storefront api on port 3000: Chez Acme Traiteur, live at a market held today, answering that the vendor can take payments, so the basket shows, and answering *Check out* with a stand-in payment page at `/stripe-checkout`, logging the request's body. `STUB_LATER_MARKET=1` adds a later market; `STUB_NO_EDITEUR=1` leaves out the vendor's legal identity, which *Commander* needs. Real CORS for `*.localhost` origins. |
| `ssr-check.mjs` | Builds the storefront's development configuration (`--build`) into `dist/baseline-ssr`, serves it on port 4000 against the stub, and checks that the server renders the menu, that its answer travels to the browser in the transfer cache, that the server asks Ordering nothing, and (`--browser`) that the browser hydrates with no error, asks Ordering once, and opens a dish's sheet. |
| `shots.mjs` | Screenshots the storefront and the carte, phone and desktop, from the same build and stub; `--sheet` adds the open dish sheet. |
| `shotdiff.py` | Compares two sets of those screenshots pixel for pixel. |
| `mutate.py` | Breaks the code in listed ways, one at a time, runs one spec or a glob of them, and reports which tests failed: how a new or moved test is shown to bite. `--warm` keeps one test process watching and reruns only the specs whose build a break changes: a few seconds a break rather than some 20 for a cold start. |

```sh
node tools/storefront-checks/ssr-check.mjs --build --browser

node tools/storefront-checks/shots.mjs /tmp/before --build --sheet
# change something, then
node tools/storefront-checks/shots.mjs /tmp/after --build --sheet
python3 tools/storefront-checks/shotdiff.py /tmp/before /tmp/after home-390 carte-390 sheet-390

python3 tools/storefront-checks/mutate.py apps/customer-frontend/src/app/storefront/storefront-page.spec.ts mutations.txt
python3 tools/storefront-checks/mutate.py 'apps/vendor-frontend/src/**/*.spec.ts' mutations.txt vendor-frontend --warm
```

A mutations file is a Python list of `(name, path from the repository root, old text, new text)`, each old text
found exactly once in its file:

```python
[
  ('the basket never shows', 'apps/customer-frontend/src/app/storefront/basket/basket-link.ts', '@if (dishCount()) {', '@if (false) {'),
]
```
