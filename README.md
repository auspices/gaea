# Gaea

[![Netlify Status](https://api.netlify.com/api/v1/badges/986f3e08-bfc3-4598-865a-bf34ad459d6c/deploy-status)](https://app.netlify.com/sites/auspices-gaea-production/deploys)

Frontend to the Auspic.es GraphQL endpoint: [Atlas](https://github.com/auspices/atlas).

## Development

Gaea is a React 19 single-page app built with Vite and [Iris](https://github.com/auspices/iris). Use the Node version in `.nvmrc` and Yarn Classic.

```sh
nvm use
yarn install --frozen-lockfile
yarn start:local
```

Open http://localhost:3000. The local command expects Atlas at http://localhost:5001/graphql.

**`yarn dev` uses production Atlas by default.** To choose another endpoint, set `VITE_GRAPHQL_ENDPOINT` in `.env.local`. The build also accepts the older `REACT_APP_GRAPHQL_ENDPOINT` setting. Both values are public in the browser. `yarn start:prod` explicitly selects production.

## Bulk downloads

Select multiple items and choose **actions → download zip**. The browser fetches originals sequentially and assembles one ZIP before saving it. Text and link items become UTF-8 text files. Selected collections become folders containing their direct items. Deeper collections are saved as links to avoid cycles.

Production requests originals directly. If the browser cannot read a cached response from `static.atlas.auspic.es`, a Netlify Edge Function streams that public file from the same origin as Gaea. Vite serves the same route for local development and preview.

## Checks and builds

- `yarn test` runs ESLint and TypeScript.
- `yarn playwright install chromium` installs the test browser. Run `yarn test:browser` to build into `.test-build/` and exercise Gaea with mocked GraphQL responses and uploads. ZIP tests use the system `unzip` command.
- `yarn build` writes the production bundle to `build/`. Run `yarn preview` to serve it locally. Netlify uses `public/_redirects` for client-side routes.
- `yarn gql:codegen` refreshes the schema snapshot and generated types from Atlas using `codegen.yml`. The snapshot reflects the full API, including operations Gaea does not use.

## Meta

- **State**: production
- **Production**:
  - **URL**: https://www.auspic.es/
  - **URL**: https://gaea.auspic.es/
  - **URL**: https://auspices-gaea-production.netlify.com
- **Host**: https://app.netlify.com/sites/auspices-gaea-production/overview
- **Deploys**: Merged PRs to `auspices/gaea#master` are automatically deployed to production. [Manually trigger a deploy](https://app.netlify.com/sites/auspices-gaea-production/deploys)
