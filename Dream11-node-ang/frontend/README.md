# Dream11 Genie frontend

This Angular application displays match squads, player statistics, scouting notes, and
the pitch report. It also provides a conversational cricket assistant.

## Run locally

1. Start MySQL and the Dream11 Genie Node.js API. The API should listen on
   `http://localhost:3000`.
2. From this folder, install dependencies once and start Angular:

   ```powershell
   npm install
   npm start
   ```

3. Open `http://localhost:4200`.

The Angular development server proxies `/api` requests to `http://localhost:3000`,
so the browser does not need a hard-coded API host and frontend port changes do not
cause local CORS errors. For a production deployment, serve the frontend and API
behind the same origin or configure an equivalent reverse proxy.

## Checks

```powershell
npm run build
npm test -- --watch=false --browsers=ChromeHeadless
```

The backend and its endpoint documentation are in `../backend`. Chat requires the
API key for the provider selected in the backend `.env` file. Demo-labelled
information is illustrative, not verified match data.
