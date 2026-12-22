/**
 * FeedbackIntake stack: describes the AWS deployment of the feedback service.
 *
 * !! NOT DEPLOYABLE AS IS !!
 * The DynamoDB repository is NOT implemented. The API still uses its in-memory
 * repository, so a deployed Lambda would lose data between invocations, even
 * though the table below exists. This stack is described, not deployable;
 * it is only meant to be synthesised (`npx cdk synth`).
 * Also not implemented: reading the model API key from Secrets Manager at
 * runtime (the function only receives the secret's ARN and read permission).
 */
import * as path from 'path';
import {
  Stack, StackProps, Duration, RemovalPolicy, CfnOutput,
  aws_lambda as lambda,
  aws_lambda_nodejs as nodejs,
  aws_apigatewayv2 as apigw,
  aws_apigatewayv2_integrations as integrations,
  aws_dynamodb as dynamodb,
  aws_s3 as s3,
  aws_cloudfront as cloudfront,
  aws_cloudfront_origins as origins,
  aws_secretsmanager as secrets,
} from 'aws-cdk-lib';
import { Construct } from 'constructs';

const repoRoot = path.join(__dirname, '../..');

export class FeedbackStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // Feedback records. On-demand billing: no capacity to size for a spiky, low-volume API.
    const table = new dynamodb.Table(this, 'FeedbackTable', {
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN, // user data: survive a stack delete
    });

    // Reference to a secret that already exists; the key is never in code or the template.
    const modelKey = secrets.Secret.fromSecretNameV2(this, 'ModelApiKey', 'feedback/model-api-key');

    // The Nest API, bundled by esbuild from the lambda.ts entry.
    const fn = new nodejs.NodejsFunction(this, 'ApiFunction', {
      entry: path.join(repoRoot, 'apps/api/src/lambda.ts'),
      depsLockFilePath: path.join(repoRoot, 'package-lock.json'),
      projectRoot: repoRoot,
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_24_X,
      memorySize: 512,
      timeout: Duration.seconds(30), // LLM extraction call can be slow
      // Keep superseded versions (default is DESTROY, which deletes the previous
      // version on the next deploy and would make alias rollback impossible).
      currentVersionOptions: { removalPolicy: RemovalPolicy.RETAIN },
      environment: {
        TABLE_NAME: table.tableName,
        LLM_PROVIDER: 'gemini',
        MODEL_API_KEY_SECRET_ARN: modelKey.secretArn,
      },
      bundling: {
        minify: true,
        sourceMap: true,
        // Nest lazily requires these optional packages; the API uses none of them.
        externalModules: [
          '@aws-sdk/*', '@nestjs/websockets', '@nestjs/microservices',
          '@nestjs/platform-fastify', 'class-transformer', 'class-validator',
        ],
      },
    });
    table.grantReadWriteData(fn);
    modelKey.grantRead(fn);

    // Alias "live": the API routes to this, not to $LATEST. Each deploy publishes a
    // new immutable version and the alias points at it. ROLLBACK = repoint the alias
    // at the previous version (aws lambda update-alias --name live --function-version N);
    // no rebuild or redeploy of code is needed. Old versions are RETAINED (see
    // currentVersionOptions) so they stay available, but Lambda never prunes them:
    // clean up old versions periodically (code storage quota).
    const live = new lambda.Alias(this, 'LiveAlias', {
      aliasName: 'live',
      version: fn.currentVersion,
    });

    // Public HTTP API (cheaper and simpler than REST API) in front of the alias.
    const api = new apigw.HttpApi(this, 'HttpApi', {
      corsPreflight: {
        allowOrigins: ['*'],
        allowMethods: [apigw.CorsHttpMethod.GET, apigw.CorsHttpMethod.POST],
        allowHeaders: ['content-type'],
      },
    });
    const integration = new integrations.HttpLambdaIntegration('ApiIntegration', live);
    api.addRoutes({ path: '/feedback', methods: [apigw.HttpMethod.POST], integration });
    api.addRoutes({ path: '/feedback', methods: [apigw.HttpMethod.GET], integration });
    api.addRoutes({ path: '/feedback/{id}', methods: [apigw.HttpMethod.GET], integration });

    // Private bucket for the built dashboard (apps/web/dist); only CloudFront can read it.
    const siteBucket = new s3.Bucket(this, 'DashboardBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY, // static assets are rebuildable
      autoDeleteObjects: true,
    });

    // CDN + HTTPS for the dashboard. Uploading the build is a separate step (not described here).
    const cdn = new cloudfront.Distribution(this, 'DashboardCdn', {
      defaultRootObject: 'index.html',
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(siteBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      },
    });

    new CfnOutput(this, 'ApiUrl', { value: api.apiEndpoint });
    new CfnOutput(this, 'DashboardUrl', { value: `https://${cdn.distributionDomainName}` });
  }
}
