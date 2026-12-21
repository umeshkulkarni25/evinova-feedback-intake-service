import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Container, Group, Stack, Table, Text, Textarea, Title } from '@mantine/core';
import { ErrorBody, FeedbackRecordList } from '@feedback/contract';
import type { FeedbackRecord } from '@feedback/contract';

const MAX_LENGTH = 2000;

function countBy(records: FeedbackRecord[], key: 'severity' | 'category' | 'sentiment') {
  const counts = new Map<string, number>();
  for (const r of records) counts.set(r[key], (counts.get(r[key]) ?? 0) + 1);
  return [...counts.entries()];
}

function Aggregate({ title, entries }: { title: string; entries: [string, number][] }) {
  return (
    <Stack gap={4}>
      <Text fw={600}>{title}</Text>
      <Group gap="xs">
        {entries.length === 0 ? <Text c="dimmed">none</Text> : null}
        {entries.map(([name, n]) => (
          <Badge key={name} variant="light" size="lg">
            {name}: {n}
          </Badge>
        ))}
      </Group>
    </Stack>
  );
}

export function App() {
  const [records, setRecords] = useState<FeedbackRecord[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/feedback');
      if (!res.ok) throw new Error(`status ${res.status}`);
      const list = FeedbackRecordList.parse(await res.json());
      setRecords([...list].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)));
      setLoadError(null);
    } catch (e) {
      console.error('Failed to load feedback', e);
      setLoadError("Couldn't load feedback. The server may be starting up or unavailable. Please try again.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const trimmed = text.trim();
  // The API trims before checking the length, so count the trimmed text here too.
  const tooLong = trimmed.length > MAX_LENGTH;
  const canSubmit = trimmed.length > 0 && !tooLong && !submitting;

  async function submit() {
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch('/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed }),
      });
      if (!res.ok) {
        const body = ErrorBody.safeParse(await res.json().catch(() => null));
        setSubmitError(body.success ? body.data.error.message : 'Something went wrong submitting your feedback. Please try again.');
        return;
      }
      setText('');
      await load();
    } catch (e) {
      console.error('Failed to submit feedback', e);
      setSubmitError("Couldn't reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Container size="xl" py="md">
      <Stack>
        <Title order={2}>Feedback ({records.length})</Title>

        <Stack gap="xs">
          <Textarea
            label="New feedback"
            value={text}
            onChange={(e) => setText(e.currentTarget.value)}
            description={`${trimmed.length} / ${MAX_LENGTH} characters`}
            error={tooLong ? `Too long: the limit is ${MAX_LENGTH} characters.` : undefined}
            minRows={3}
            autosize
          />
          {submitError ? <Alert color="red">{submitError}</Alert> : null}
          <Group>
            <Button onClick={() => void submit()} disabled={!canSubmit}>
              {submitting ? 'Submitting…' : 'Submit'}
            </Button>
          </Group>
        </Stack>

        {loadError ? <Alert color="red">{loadError}</Alert> : null}

        <Group align="flex-start" gap="xl">
          <Aggregate title="Severity" entries={countBy(records, 'severity')} />
          <Aggregate title="Category" entries={countBy(records, 'category')} />
          <Aggregate title="Sentiment" entries={countBy(records, 'sentiment')} />
        </Group>

        {records.length === 0 ? (
          <Text c="dimmed">No feedback yet.</Text>
        ) : (
          <Table striped>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Submitted</Table.Th>
                <Table.Th>Feedback</Table.Th>
                <Table.Th>Category</Table.Th>
                <Table.Th>Sentiment</Table.Th>
                <Table.Th>Severity</Table.Th>
                <Table.Th>Summary</Table.Th>
                <Table.Th>Suggested action</Table.Th>
                <Table.Th>Status</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {records.map((r) => (
                <Table.Tr key={r.id}>
                  <Table.Td>{r.submittedAt}</Table.Td>
                  <Table.Td style={{ width: 320, maxWidth: 320 }}>
                    {/* overflowWrap lets an unbroken string wrap, which lineClamp needs in order to clip it. */}
                    <Text size="sm" lineClamp={3} title={r.text} style={{ overflowWrap: 'anywhere' }}>
                      {r.text}
                    </Text>
                  </Table.Td>
                  <Table.Td>{r.category}</Table.Td>
                  <Table.Td>{r.sentiment}</Table.Td>
                  <Table.Td>{r.severity}</Table.Td>
                  <Table.Td>{r.summary}</Table.Td>
                  <Table.Td>{r.suggestedAction}</Table.Td>
                  <Table.Td>{r.status}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Stack>
    </Container>
  );
}
