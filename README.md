# Arrows Logic Escape

The repository is organized as a client app, an API server, and shared contracts.

```text
client/    React/Vite app, Android project, client tests, and build output
server/    Express API, MongoDB models, server tests, and server package
secret/    Local client, server, and Android signing environment files
shared/    API contracts and code shared by the client and server
docs/      Product, API, operations, and deployment documentation
```

Use the root scripts to work across packages:

```powershell
npm run dev
npm run dev:server
npm run build
npm run android:debug
```

Install dependencies in `client` and `server` separately. Keep local environment values in `secret/frontend` and `secret/server`; deployment secrets belong in the hosting provider's secret settings.
