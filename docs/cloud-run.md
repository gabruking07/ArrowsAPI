# Cloud Run deployment

The Arrows API can run on Cloud Run with MongoDB as its database. Configure `MONGODB_URI` through Secret Manager and grant the service account access only to the secrets required by the API. Configure player token and encryption secrets, admin service keys, CORS origins, and optional email and billing settings.

The API requires HTTPS in production and verifies that production `MONGODB_URI` selects the `arrows_prod` database. Confirm `/health/ready` reports a connected database after deployment.
