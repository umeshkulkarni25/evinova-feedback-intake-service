# infra

AWS CDK (TypeScript) stack describing the AWS deployment: HTTP API -> Lambda (alias `live`) -> DynamoDB,
plus S3 + CloudFront for the dashboard. The whole stack is in `lib/feedback-stack.ts`.

## Not deployable as is

**The DynamoDB repository is not implemented.** The API still uses its in-memory repository, so this stack
is *described, not deployable as is*. The table and its permissions exist, and the function receives
`TABLE_NAME`, but no code uses them yet. The Lambda also only receives the Secrets Manager ARN
(`MODEL_API_KEY_SECRET_ARN`); fetching the key at runtime is not implemented either.

## Use

```
cd infra
npm install
npx cdk synth        # no AWS credentials needed
```

Do not run `cdk deploy` / `cdk bootstrap` until the repository is implemented.

## Rollback

The API routes to the Lambda alias `live`. Rolling back means repointing the alias to a previous version
(`aws lambda update-alias --function-name <fn> --name live --function-version <N>`).
Superseded versions are retained (`currentVersionOptions.removalPolicy: RETAIN`), so rollback targets stay available.
Lambda does not prune them, so old versions need periodic cleanup (code storage quota).

`infra/` is outside the npm workspaces and the API's jest `rootDir` (`apps/api/src`), so it is not part of the test run.
