# Owner configuration checklist

- [ ] Set the production `MONGODB_URI` to the dedicated `arrows_prod` database.
- [ ] Configure player token and encryption secrets in the hosting environment.
- [ ] Configure the Admin service keys and allowed browser origins.
- [ ] Confirm `/health/ready` reports a connected database after deployment.
- [ ] Verify player sign-in, saved progress, and purchase restoration on the deployed API.
- [ ] Confirm MongoDB backups and recovery procedures before release.
