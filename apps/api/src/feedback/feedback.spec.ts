import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { FeedbackRecord } from '@feedback/contract';
import { AppModule } from '../app.module';
import { ExtractorUnavailableError, FEEDBACK_EXTRACTOR, FeedbackExtractor } from './extractor';

const TEXT = 'The export button crashes the app';

const wellFormed = {
  category: 'bug',
  sentiment: 'negative',
  severity: 'high',
  summary: 'Export button crashes the app',
  suggestedAction: 'Fix the crash in the export handler',
};
const invalid = { ...wellFormed, severity: 'catastrophic' };

// An extractor stub: attempt N returns (or throws) responses[N]. Counts its calls and
// records the arguments of each one.
function stubExtractor(responses: Array<unknown | Error>) {
  const stub = {
    calls: 0,
    args: [] as Array<{ text: string; validationError?: string }>,
    async extract(text: string, validationError?: string) {
      stub.args.push({ text, validationError });
      const next = responses[stub.calls++];
      if (next instanceof Error) throw next;
      return next;
    },
  };
  return stub satisfies FeedbackExtractor;
}

let app: INestApplication;

async function startApp(extractor: FeedbackExtractor) {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(FEEDBACK_EXTRACTOR)
    .useValue(extractor)
    .compile();
  app = moduleRef.createNestApplication();
  await app.init();
}

afterEach(async () => {
  await app?.close();
});

describe('Feedback intake', () => {
  it('Valid submission produces a conforming record', async () => {
    const model = stubExtractor([wellFormed]);
    await startApp(model);

    const res = await request(app.getHttpServer()).post('/feedback').send({ text: TEXT });

    expect(res.status).toBe(201);
    expect(res.body.id).toEqual(expect.any(String));
    expect(res.body.submittedAt).toEqual(expect.any(String));
    expect(res.body.status).toBe('new');
    expect(FeedbackRecord.safeParse(res.body).success).toBe(true);

    const fetched = await request(app.getHttpServer()).get(`/feedback/${res.body.id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body).toEqual(res.body);
  });

  it('Model returns output that violates the contract', async () => {
    const model = stubExtractor([invalid, invalid]);
    await startApp(model);

    const res = await request(app.getHttpServer()).post('/feedback').send({ text: TEXT });

    expect(res.status).toBe(502);
    expect(model.calls).toBe(2);
    expect(res.body.error.code).toBe('EXTRACTION_INVALID');
    expect(res.text).not.toContain('catastrophic');

    const list = await request(app.getHttpServer()).get('/feedback');
    expect(list.body).toEqual([]);
  });

  it('Model output is invalid once, then valid', async () => {
    const model = stubExtractor([invalid, wellFormed]);
    await startApp(model);

    const res = await request(app.getHttpServer()).post('/feedback').send({ text: TEXT });

    expect(res.status).toBe(201);
    expect(FeedbackRecord.safeParse(res.body).success).toBe(true);
    expect(model.calls).toBe(2);
    // The first attempt has no validation error; the retry carries the first attempt's error.
    expect(model.args[0].validationError).toBeUndefined();
    expect(model.args[1].text).toBe(TEXT);
    expect(model.args[1].validationError).toEqual(expect.any(String));
    expect(model.args[1].validationError).not.toBe('');
  });

  it('Model is unavailable', async () => {
    const timeout = new ExtractorUnavailableError('timeout');
    const model = stubExtractor([timeout, timeout]);
    await startApp(model);

    const res = await request(app.getHttpServer()).post('/feedback').send({ text: TEXT });

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('EXTRACTION_UNAVAILABLE');
    expect(model.calls).toBe(2);

    const list = await request(app.getHttpServer()).get('/feedback');
    expect(list.body).toEqual([]);
  });

  it('Logs the safe failure reason for each unavailable attempt, without user text', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    try {
      const failure = new ExtractorUnavailableError('NotFoundError (HTTP 404)');
      await startApp(stubExtractor([failure, failure]));

      await request(app.getHttpServer()).post('/feedback').send({ text: TEXT });

      const lines = log.mock.calls.map(([line]) => String(line)).filter((line) => line.startsWith('extract '));
      expect(lines).toHaveLength(2);
      for (const line of lines) {
        expect(line).toContain('outcome=unavailable');
        expect(line).toContain('reason="NotFoundError (HTTP 404)"');
        expect(line).not.toContain(TEXT);
      }
    } finally {
      log.mockRestore();
    }
  });

  it('Request fails validation at the boundary', async () => {
    const model = stubExtractor([wellFormed]);
    await startApp(model);

    const res = await request(app.getHttpServer()).post('/feedback').send({ text: '' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_REQUEST');
    expect(model.calls).toBe(0);
  });
});
