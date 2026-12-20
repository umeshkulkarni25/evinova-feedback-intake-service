# HARDENING

- **Redact or restrict raw-output logging.** The service logs the raw model output when it fails validation. That output can echo user text, which may be sensitive. Before production, add redaction or a log-level policy.
