# Para link service

## Preview link warnings

Run `pnpm dev:preview` from `bskylink/` after installing dependencies. The
preview binds to loopback and needs no database or Safelink credentials.

- [Blocked link](http://localhost:3000/_dev/link-warning)
- [Warning](http://localhost:3000/_dev/link-warning?type=warn)

Set `LINK_PORT` to change the port.

## AWS RDS IAM database authentication

By default the service connects with the credentials in
`LINK_DB_POSTGRES_URL` (and `LINK_DB_POSTGRES_MIGRATION_URL`, when set). Set
`LINK_DB_POSTGRES_AWS_IAM_AUTH=true` to authenticate to Amazon RDS with IAM
instead:

- Every new connection, for the service and for migrations, uses a freshly
  generated [IAM auth token](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html)
  as its password. Credentials come from the default AWS provider chain (for
  example `AWS_ROLE_ARN` and `AWS_WEB_IDENTITY_TOKEN_FILE`, or the instance
  role). The region is `AWS_REGION`, or else taken from an
  `*.rds.amazonaws.com` hostname.
- TLS is required, and the server certificate and hostname are verified
  against the bundled Amazon RDS CA bundle (`certs/rds-global-bundle.pem`).
- The URLs must name the RDS endpoint hostname and a user granted `rds_iam`,
  with no password, for example
  `postgres://bskylink@mydb.abc123.us-east-1.rds.amazonaws.com:5432/bskylink`.
  Startup fails if a URL has a password, an IP address host, or any query
  parameter other than `sslmode=verify-full`.
