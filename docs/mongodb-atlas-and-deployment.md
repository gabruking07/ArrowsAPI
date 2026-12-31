# MongoDB Atlas and deployment

The Arrows API uses MongoDB as its database. Set `MONGODB_URI` to the intended Atlas cluster and database, and keep it in the hosting platform's secret environment settings. Production requires the dedicated `arrows_prod` database.

Back up the database before releases that change schemas or indexes. Verify indexes with `npm run db:check-indexes` from the server workspace and follow the documented Atlas restore procedure when recovering data.
