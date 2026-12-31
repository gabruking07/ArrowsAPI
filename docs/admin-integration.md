# Admin integration

The separate KenoraTech Admin portal calls the Arrows API for game data. The Arrows API stores game records in MongoDB and exposes supported operations through signed service endpoints. Store the service key and secret in the Admin backend environment, and configure the Admin origin in the API `CORS_ORIGINS` setting when browser requests require it.
