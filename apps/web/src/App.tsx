import { Title } from '@mantine/core';
import type { FeedbackRecord } from '@feedback/contract';

// Placeholder: the table and counts come in the dashboard step.
export function App() {
  const records: FeedbackRecord[] = [];
  return <Title order={2}>Feedback ({records.length})</Title>;
}
